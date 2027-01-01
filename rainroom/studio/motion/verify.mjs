#!/usr/bin/env node
// Verify the sampled Rain Room studio camera moves and their BloodGrip reports.
// Usage: node verify.mjs [moves.json] [reports.txt]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const movesPath = path.resolve(process.argv[2] ?? path.join(here, 'moves.json'))
const reportsPath = path.resolve(process.argv[3] ?? path.join(here, 'reports.txt'))

const FPS = 30
const DURATION_S = 1.5
const SAMPLES = 46
const LID = -1.69
const START = [1.87, 0.83, 3.58, -0.21, 0.91, -1.69, 47]
const TARGETS = {
  laptop: [0.008, 0.275, 2.12, -0.13, 0.0, -1.69, 44],
  phone: [0.162982, 0.549704, 2.332068, -0.455796, -0.19, -1.69, 41.5],
  room: [2.98, 1.35, 4.84, -0.256, 0.798, -1.69, 47],
}
const TOLERANCE = {
  start: { pos: 0.04, pitch: 0.02, yaw: 0.02, fov: 0.005, lid: 1e-6 },
  end: { pos: 0.06, pitch: 0.02, yaw: 0.03, fov: 0.005, lid: 1e-6 },
  // Per-frame smoothness bounds. A 30 fps hand-held move peaks near 3.3 m/s and
  // 4 deg/frame; these bounds reject pops, not the operator's hand.
  stepM: 0.15,
  stepRad: 0.1,
  bendM: 0.03,
  bendRad: 0.03,
  bendFov: 0.05,
  maxReportedRollDeg: 5.0,
}

const errors = []
const fail = (message) => errors.push(message)
const finite = (x) => typeof x === 'number' && Number.isFinite(x)
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const len3 = (v) => Math.hypot(v[0], v[1], v[2])
const poseAngle = (a, b) => Math.hypot(a[3] - b[3], a[4] - b[4])
const fx = (x, n = 4) => Number(x).toFixed(n)

const raw = fs.readFileSync(movesPath, 'utf8')
let moves
try {
  moves = JSON.parse(raw)
} catch (error) {
  console.error(`verify: ${movesPath} is not valid JSON: ${error.message}`)
  process.exit(1)
}
if (!raw.endsWith('\n')) fail('moves.json must end with a newline')

if (moves === null || typeof moves !== 'object' || Array.isArray(moves)) {
  fail('moves.json must be a JSON object')
} else {
  const keys = Object.keys(moves)
  if (keys.join(',') !== 'laptop,phone,room') fail(`top-level keys must be laptop, phone, room; got ${keys.join(', ')}`)
}

const summary = []
for (const name of ['laptop', 'phone', 'room']) {
  const track = moves?.[name]
  const target = TARGETS[name]
  if (!Array.isArray(track)) {
    fail(`${name}: missing or not an array`)
    continue
  }
  if (track.length !== SAMPLES) {
    fail(`${name}: expected ${SAMPLES} samples for ${DURATION_S}s at ${FPS} fps including both ends, got ${track.length}`)
    continue
  }
  let ok = true
  track.forEach((sample, i) => {
    const where = `${name}[${i}]`
    if (!Array.isArray(sample) || sample.length !== 7) {
      fail(`${where}: expected [x, y, z, pitch, yaw, lid, fov]`)
      ok = false
      return
    }
    if (!sample.every(finite)) {
      fail(`${where}: non-finite number`)
      ok = false
      return
    }
    if (Math.abs(sample[5] - LID) > 1e-6) fail(`${where}: lid ${sample[5]} is not ${LID}`)
    if (Math.abs(sample[3]) > Math.PI / 2 + 1e-9) fail(`${where}: pitch ${sample[3]} outside +-90 degrees`)
    if (sample[6] < target[6] - 1e-3 || sample[6] > START[6] + 1e-3) fail(`${where}: fov ${sample[6]} outside the move's range`)
  })
  if (!ok) continue

  // Endpoint poses: the move starts at Rowan and arrives at its target framing.
  const first = track[0]
  const last = track[track.length - 1]
  const startPos = len3(sub3(first, START))
  const startPitch = Math.abs(first[3] - START[3])
  const startYaw = Math.abs(first[4] - START[4])
  if (startPos > TOLERANCE.start.pos) fail(`${name}: start position differs from Rowan by ${fx(startPos * 1000, 1)} mm`)
  if (startPitch > TOLERANCE.start.pitch) fail(`${name}: start pitch differs from Rowan by ${fx(startPitch, 4)} rad`)
  if (startYaw > TOLERANCE.start.yaw) fail(`${name}: start yaw differs from Rowan by ${fx(startYaw, 4)} rad`)
  if (Math.abs(first[6] - START[6]) > TOLERANCE.start.fov) fail(`${name}: start fov ${first[6]} is not ${START[6]}`)

  const endPos = len3(sub3(last, target))
  const endPitch = Math.abs(last[3] - target[3])
  const endYaw = Math.abs(last[4] - target[4])
  if (endPos > TOLERANCE.end.pos) fail(`${name}: end position differs from target by ${fx(endPos * 1000, 1)} mm`)
  if (endPitch > TOLERANCE.end.pitch) fail(`${name}: end pitch differs from target by ${fx(endPitch, 4)} rad`)
  if (endYaw > TOLERANCE.end.yaw) fail(`${name}: end yaw differs from target by ${fx(endYaw, 4)} rad`)
  if (Math.abs(last[6] - target[6]) > TOLERANCE.end.fov) fail(`${name}: end fov ${last[6]} is not ${target[6]}`)

  // FOV is the BloodGrip zoom: Rowan's 47 degrees eases to the closeup lens (or stays put for Room).
  for (let i = 1; i < track.length; i++) {
    if (track[i][6] > track[i - 1][6] + 1e-6) fail(`${name}[${i}]: fov rises from ${track[i - 1][6]} to ${track[i][6]}`)
    if (i >= 2) {
      const bendFov = Math.abs(track[i][6] - 2 * track[i - 1][6] + track[i - 2][6])
      if (bendFov > TOLERANCE.bendFov) fail(`${name}[${i}]: fov bends ${fx(bendFov, 4)} deg in one frame`)
    }
  }
  if (name === 'room') {
    if (track.some((s) => Math.abs(s[6] - START[6]) > 1e-6)) fail('room: fov must stay at 47 degrees')
  }

  // Per-frame motion stays continuous: no cuts, teleports or flipped orientation.
  let maxStepM = 0
  let maxStepRad = 0
  let maxBendM = 0
  let maxBendRad = 0
  for (let i = 1; i < track.length; i++) {
    const stepM = len3(sub3(track[i], track[i - 1]))
    const stepRad = poseAngle(track[i], track[i - 1])
    maxStepM = Math.max(maxStepM, stepM)
    maxStepRad = Math.max(maxStepRad, stepRad)
    if (stepM > TOLERANCE.stepM) fail(`${name}[${i}]: position jumps ${fx(stepM * 1000, 1)} mm in one frame`)
    if (stepRad > TOLERANCE.stepRad) fail(`${name}[${i}]: orientation jumps ${fx(stepRad, 4)} rad in one frame`)
    if (i >= 2) {
      const bend = [0, 1, 2].map((j) => track[i][j] - 2 * track[i - 1][j] + track[i - 2][j])
      const bendM = len3(bend)
      const bendRad = Math.hypot(
        track[i][3] - 2 * track[i - 1][3] + track[i - 2][3],
        track[i][4] - 2 * track[i - 1][4] + track[i - 2][4],
      )
      maxBendM = Math.max(maxBendM, bendM)
      maxBendRad = Math.max(maxBendRad, bendRad)
      if (bendM > TOLERANCE.bendM) fail(`${name}[${i}]: position bends ${fx(bendM * 1000, 1)} mm in one frame`)
      if (bendRad > TOLERANCE.bendRad) fail(`${name}[${i}]: orientation bends ${fx(bendRad, 4)} rad in one frame`)
    }
  }
  summary.push({ name, startPos, startAngle: Math.hypot(startPitch, startYaw), endPos, endAngle: Math.hypot(endPitch, endYaw), fov0: first[6], fov1: last[6], maxStepM, maxStepRad, maxBendM, maxBendRad })
}

// BloodGrip reports: every support must be able to make its move, with no FAULT.
// The only LOOK we accept is move.ends, because each website move deliberately starts
// at rest on Rowan and settles at rest on its framing inside the 1.5 s window.
const reportSummary = []
if (!fs.existsSync(reportsPath)) {
  fail(`missing BloodGrip report ${reportsPath}`)
} else {
  const lines = fs.readFileSync(reportsPath, 'utf8').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const faults = lines.filter((line) => line.startsWith('FAULT'))
  if (faults.length) fail(`BloodGrip reported ${faults.length} FAULT(s):\n  ${faults.join('\n  ')}`)
  const looks = lines.filter((line) => line.startsWith('LOOK'))
  const unexpected = looks.filter((line) => !/\bmove\.ends\b/.test(line))
  if (unexpected.length) fail(`BloodGrip reported unexpected LOOK(s):\n  ${unexpected.join('\n  ')}`)
  if (looks.length !== 3) fail(`expected 3 LOOK move.ends (one per move), got ${looks.length}`)
  const headers = lines.filter((line) => /^shoulder 0\.00 to 1\.50 s at 30 fps\./.test(line))
  if (headers.length !== 3) fail(`expected 3 BloodGrip shoulder reports at 30 fps, got ${headers.length}`)
  for (const header of headers) if (!header.includes('The support can make this move.')) fail(`BloodGrip did not clear: ${header}`)
  const audits = new Map()
  for (const line of lines) {
    const match = /^(laptop|phone|room): shoulder ease=0\.50 samples=46 @ 30 fps, 1\.5 s \| fov ([\d.]+) -> ([\d.]+) \(target ([\d.]+)\) \| start error ([\d.]+) mm ([\d.]+) deg \| end error ([\d.]+) mm ([\d.]+) deg \| max \|roll\| ([\d.]+) deg$/.exec(line)
    if (!match) continue
    const [, name, f0, f1, targetFov, startMm, startDeg, endMm, endDeg, roll] = match
    audits.set(name, { f0: +f0, f1: +f1, targetFov: +targetFov, startMm: +startMm, startDeg: +startDeg, endMm: +endMm, endDeg: +endDeg, roll: +roll })
  }
  if (audits.size !== 3) fail(`expected 3 audited moves (laptop, phone, room), got ${audits.size}`)
  for (const [name, audit] of audits) {
    const target = TARGETS[name]
    if (Math.abs(audit.f0 - START[6]) > 0.002) fail(`${name}: reported start fov ${audit.f0}`)
    if (Math.abs(audit.f1 - target[6]) > 0.002) fail(`${name}: reported end fov ${audit.f1}, target ${target[6]}`)
    if (Math.abs(audit.targetFov - target[6]) > 0.002) fail(`${name}: reported target fov ${audit.targetFov}`)
    if (audit.startMm > TOLERANCE.start.pos * 1000 || audit.startDeg > 1.5) fail(`${name}: reported start error too large`)
    if (audit.endMm > TOLERANCE.end.pos * 1000 || audit.endDeg > 2.0) fail(`${name}: reported end error too large`)
    if (audit.roll > TOLERANCE.maxReportedRollDeg) fail(`${name}: BloodGrip roll ${audit.roll} deg exceeds ${TOLERANCE.maxReportedRollDeg} deg`)
    reportSummary.push({ name, ...audit })
  }
}

if (errors.length) {
  console.error(`verify: FAILED (${errors.length})`)
  for (const error of errors) console.error(`  - ${error}`)
  process.exit(1)
}

console.log('moves.json verified')
for (const s of summary) {
  const audit = reportSummary.find((a) => a.name === s.name)
  console.log(
    `  ${s.name.padEnd(6)} ${SAMPLES} samples @ ${FPS} fps (0..${DURATION_S.toFixed(3)} s)  ` +
      `start err ${fx(s.startPos * 1000, 1)} mm / ${fx(s.startAngle * 180 / Math.PI, 2)} deg  ` +
      `end err ${fx(s.endPos * 1000, 1)} mm / ${fx(s.endAngle * 180 / Math.PI, 2)} deg  ` +
      `fov ${fx(s.fov0, 1)} -> ${fx(s.fov1, 1)}  ` +
      `max step ${fx(s.maxStepM, 3)} m / ${fx(s.maxStepRad * 180 / Math.PI, 2)} deg  ` +
      `roll dropped <= ${fx(audit.roll, 2)} deg`,
  )
}
console.log('reports.txt verified: 3 shoulder takes, 0 FAULT, 3 LOOK move.ends (intentional rest-to-rest website transitions)')
