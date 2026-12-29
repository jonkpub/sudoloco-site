import {open,address,visit} from './qa/browser.mjs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

// Couch roam regression, mirroring tour.mjs but with normal (non-reduced) motion.
// Chain under test:
//   #laptop -> .bar [data-view=couch] -> viewport[data-mode=couch]
//   -> WASD stand up + walk -> drag orbit -> .bar [data-view=laptop] return.
// window.stageActor's frame array carries journey state: data[14] is eased couch
// progress (0 standing, 1 seated on the couch); data[11] is the goal (5 = sofa).

const here = dirname(fileURLToPath(import.meta.url))
const target = join(here, 'target')

const browser=await open()
try {
  const p = await browser.newPage({viewport: {width: 1360, height: 1050}})
  const errors = []
  p.on('pageerror', e => errors.push(e.message))
  p.setDefaultTimeout(90000)
  await p.goto(address)
  await p.waitForFunction(() => window.ready && document.querySelector('#load').hidden)
  await p.evaluate(() => {
    const actor = window.stageActor, shoot = window.shoot
    window.framesSeen = []
    window.shots = []
    window.stageActor = data => { framesSeen.push([...data]); return actor(data) }
    window.shoot = (...args) => { shots.push(args); shoot(...args) }
  })

  const mode = name => p.waitForFunction(name => document.querySelector('#viewport').dataset.mode === name, name)
  const snap = async name => { await p.locator('#viewport').screenshot({path: join(target, name + '.jpg'), quality: 90}) }

  // 1. Arrive at the laptop, seated (normal motion walk-in).
  await mode('laptop')
  await snap('roam-sit')

  // 2. Cross the room to the couch.
  await visit(p,'couch')
  await mode('couch')
  // Couch progress must ease 0 -> 1 while goal 5 (sofa) is selected.
  assert(await p.evaluate(() => framesSeen.some(f => f[14] > 0 && f[14] < 1)), 'couch progress should ease through intermediate values')
  assert(await p.evaluate(() => framesSeen.some(f => f[14] >= 0.999)), 'couch progress should settle at 1')
  assert(await p.evaluate(() => framesSeen.some(f => f[11] === 5)), 'goal should target the sofa')
  await snap('roam-couch')

  // 3. WASD: stand up from the couch and walk.
  const anchor = await p.evaluate(() => ({x: window.walker.root.position.x, z: window.walker.root.position.z}))
  await p.keyboard.down('d')
  await p.waitForFunction(() => framesSeen.some(f => f[14] < 0.5), null, {timeout: 15000})
  await p.waitForFunction(a => Math.hypot(window.walker.root.position.x - a.x, window.walker.root.position.z - a.z) > 1.2, anchor, {timeout: 15000})
  await p.keyboard.up('d')
  await p.waitForFunction(() => framesSeen.at(-1)[14] < 0.5)
  await snap('roam-stand')

  // 4. Drag to orbit the camera.
  const view = await p.locator('#viewport').boundingBox()
  const axis = await p.evaluate(() => shots.at(-1)[4])
  await p.mouse.move(view.x + 300, view.y + 220)
  await p.mouse.down()
  await p.mouse.move(view.x + 425, view.y + 246, {steps: 6})
  await p.mouse.up()
  await p.waitForFunction(a => Math.abs(shots.at(-1)[4] - a) > 0.2, axis)

  // 5. Return to the laptop.
  await visit(p,'laptop')
  await mode('laptop')

  assert.deepEqual(errors, [])
  console.log('Roam passed: sit -> couch -> stand -> walk -> orbit -> laptop.')
  console.log('Frames', await p.evaluate(() => framesSeen.length), '· couch peak', await p.evaluate(() => Math.max(...framesSeen.map(f => f[14] ?? 0))).then(v => v.toFixed(3)))

  // Small 3-up contact sheet of the sit / stand / couch frames.
  sheet(
    [join(target, 'roam-sit.jpg'), join(target, 'roam-stand.jpg'), join(target, 'roam-couch.jpg')],
    join(target, 'roam-sheet.jpg'))
  console.log('Contact sheet written to target/roam-sheet.jpg')
} finally {
  await browser.close()
}

function sheet(files, out) {
  const font = ['/System/Library/Fonts/Helvetica.ttc', '/System/Library/Fonts/Supplemental/Arial.ttf', '/System/Library/Fonts/Geneva.ttf'].find(existsSync)
  const labels = ['sit', 'stand', 'couch']
  const args = ['montage', ...files,
    '-tile', files.length + 'x1', '-thumbnail', '320x', '-geometry', '+8+8',
    '-background', '#101010', '-fill', '#e8e8e8']
  if (font) args.push('-font', font)
  for (const label of labels) args.push('-label', label)
  args.push(out)
  execFileSync('magick', args, {stdio: 'inherit'})
}
