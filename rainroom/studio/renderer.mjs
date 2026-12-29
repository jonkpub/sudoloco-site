// studio/renderer.mjs
// Source transform for the imported inputs/district/main.js scene.
//
//   import {optimize} from './renderer.mjs'
//   const source = optimize(text(join(district, 'main.js')))
//
// optimize(source) takes main.js source text and returns a transformed copy.
// It never writes to labs/. The transform only injects:
//   * the import of the Blood static batching pass
//     in studio/web/render-static.js (by absolute path, so esbuild resolves it
//     regardless of the resolveDir used for the city module graph),
//   * one optimizeScene(...) call after lights and door controls are built.
//
// Every anchor build.mjs patches is kept byte-for-byte intact:
//   - 'Promise.all([loaded'                         studioReady wrapper
//   - 'const demo=typing()'                         rowan + connect(renderer,scene,camera,T) hook
//   - 'viewDoor();demo.arrival?.(t);'               stripped by build
//   - 'document.body.appendChild(renderer.domElement)'  viewport mount
//   - 'demo.run(t);rain(t);drive(t);district.run(t);'   per-frame update order
// The call also leaves the per-frame update order unchanged, and the merged
// static meshes stay under their original top-level groups so the aperture
// culling and any portal.js visibility toggle hide them the same way.

import {fileURLToPath} from 'node:url'
import {dirname,resolve} from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const STATIC_PASS = resolve(here, 'web/render-static.js')
const MARK = '/* studio:render-static */'

// Exact names that are animated, picked, re-lit, occluded or visibility-driven.
// Anything in district.moving / district.lights, the rowan actor, cars
// (userData.dynamic) and the merged hierarchy are handled at runtime by
// optimizeScene; this list covers the remaining per-frame actors.
const PROTECT = [
  // apartment interior and devices: re-lit, shadow-casting, screens re-textured
  'Notebook', 'Phone', 'Desk chair', 'Diptych • Ebb and Flow', 'Inset sink',
  'Orb mobile', 'Linear pendant', 'Monographs', 'Water • running', 'Landing reader',
  'Window • virtual interior', 'Reflected MacBook', 'Display hinge',
  // door and landing: hinge rotation and landing visibility driven by stageActor
  'Entry hinge', 'Landing', 'Card reader', 'Peephole',
  // weather and neon billboard: transforms and material colour set per frame
  'Rain', 'Swift', 'NEON Pink', 'NEON Pink bloom',
  // display screens: raycast picking targets and live canvas textures
  'Screen_Mac', 'Screen_Phone', 'Screen_Status', 'Screen_Card',
  'Screen_Glow', 'Screen_Glint', 'Mac_Display', 'Phone_Display',
  // district root (also flagged userData.dynamic), kept for clarity
  'Night district'
]

// Lines the build adapter depends on; optimize() must never disturb them.
const ANCHORS = [
  'Promise.all([loaded',
  'const demo=typing()',
  'viewDoor();demo.arrival?.(t);',
  'document.body.appendChild(renderer.domElement)',
  'demo.run(t);rain(t);drive(t);district.run(t);'
]

export function optimize(source){
  if(typeof source !== 'string') throw new TypeError('optimize(source): source must be a string')
  if(source.includes(MARK)) return source

  // 1. Add imports immediately after the last existing import statement.
  const lastImport = source.lastIndexOf('\nimport ')
  if(lastImport < 0) throw new Error('optimize: main.js source has no import statements')
  const importEnd = source.indexOf('\n', lastImport + 1)
  if(importEnd < 0) throw new Error('optimize: could not locate the end of the import block')
  const imports = `\nimport {optimizeScene} from ${JSON.stringify(STATIC_PASS)}`
  let out = source.slice(0, importEnd) + imports + source.slice(importEnd)

  // Yield between independent construction passes so the splash, keyboard
  // and guest can progress while the city is being assembled. Preserve the
  // source ordering: the districts share a deterministic random sequence.
  const init='apartment();city();const drive=street(),rain=weather(),district=tokyo()'
  if(!out.includes(init))throw Error('optimize: district initialization changed')
  out=out.replace(init,`const stage=window.studioProgress
apartment()
await stage(.73)
city()
await stage(.78)
const drive=street(),rain=weather()
await stage(.81)
const district=await tokyo(stage)
await stage(.92)`)
  for(const [part,progress] of [['const demo=typing()',.95],['const viewDoor=doorControls',.98]]){
    if(!out.includes(part))throw Error('optimize: initialization changed at '+part)
    out=out.replace(part,`await stage(${progress})\n${part}`)
  }

  // 2. Run the pass once the scene, lights, controls and display hook exist,
  //    just before the camera aspect is finalised for the first pose.
  const anchor = 'camera.aspect=4/3'
  if(!out.includes(anchor)) throw new Error('optimize: camera setup anchor not found')
  const call =
    `${MARK}\n` +
    `window.renderOpt=optimizeScene(T,scene,{\n` +
    `  moving:district.moving,\n` +
    `  pulsing:district.lights,\n` +
    `  protect:[laptop,phone,lid,reflections.laptop],\n` +
    `  names:${JSON.stringify(PROTECT)}\n` +
    `})\n` +
    anchor
  out = out.replace(anchor, () => call)

  // 3. Contract check: the build adapter's patches must still match.
  for(const needed of ANCHORS){
    if(!out.includes(needed)) throw new Error('optimize: transformed scene lost anchor: ' + needed)
  }
  return out
}
