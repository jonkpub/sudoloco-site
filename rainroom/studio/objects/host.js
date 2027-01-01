import {bindEdition} from './album.js'
// Studio objects host: Three.js glue around objects/target/objects.wasm.
//
// objects(scene, T, M) -> { pick(raycaster), tick(dt) }
//
//   scene   the Three.js scene after the apartment has been assembled
//   T       the Three.js namespace (constructors/constants)
//   M       the compiled objects.wasm exports (blood_alloc + objects_*)
//
// pick(raycaster) -> null | { distance, label, activate }
//   Intersects the interactable apartment meshes (sink tap, orb mobile,
//   diptych, monographs, kitchen pendant) and returns the nearest hit, its
//   hint label, and a no-argument activate() the caller runs on click.
//
// tick(dt) -> borrowed Float64Array of prop state
//   Advances the Blood state by dt seconds and applies the eased results to
//   the meshes: the running water stream, the mobile spin/sway/bob, the art
//   glow, the hinged book cover, and the kitchen halo.
//
// All motion math lives in objects/src/objects.blood (objects/target/objects.wasm);
// this file only feeds dt in and copies the scalar outputs onto Three objects.

const OUT_COUNT = 46

// ---------------------------------------------------------------------------
// Interaction labels (dynamic where a target is on/off).

const LABELS = {
  sink: on => on ? 'Turn off the tap' : 'Turn on the tap',
  mobile: () => 'Give the mobile a spin',
  art: on => on ? 'Step back from the art' : 'Look closer at the art',
  book: on => on ? 'Close the book' : 'Open the book',
  kitchen: on => on ? 'Switch the kitchen light off' : 'Switch the kitchen light on',
}

// Translucent, non-shadow-casting materials. Water uses normal blending;
// glow/ splash/halo/droplets use additive blending.
function waterMaterial(T, color, opacity) {
  return new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide })
}
function glowMaterial(T, color, opacity) {
  return new T.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
  })
}

// ---------------------------------------------------------------------------
// Builders. Each returns the references tick() needs, or null when the named
// apartment mesh is absent. New meshes are children of the apartment pieces
// (or the scene root for the kitchen halo) and are never added to the pick list.

function buildWater(T, basin, mixer) {
  // The aerator is the flattest cylinder under the tap; its basin-local
  // position is the outlet. Fall straight down to just above the drain.
  let aerator = null, best = Infinity
  mixer.traverse(m => {
    if (m.isMesh && m.geometry && m.geometry.type === 'CylinderGeometry') {
      const h = m.scale.y
      if (h < best) { best = h; aerator = m }
    }
  })
  const outlet = new T.Vector3()
  if (aerator) outlet.copy(aerator.position).add(mixer.position)
  else outlet.set(0, 0.385, 0)
  const fall = Math.max(0.5, outlet.y + 0.37)

  const group = new T.Group()
  group.name = 'Water • running'
  group.position.set(outlet.x, outlet.y, outlet.z)
  group.visible = false

  const stream = new T.Mesh(
    new T.CylinderGeometry(0.028, 0.02, fall, 14, 1, true),
    waterMaterial(T, 0xa8cbe8, 0),
  )
  stream.position.y = -fall / 2

  const core = new T.Mesh(
    new T.CylinderGeometry(0.013, 0.009, fall, 8, 1, true),
    waterMaterial(T, 0xe8f4ff, 0),
  )
  core.position.y = -fall / 2

  const droplets = []
  for (let i = 0; i < 3; i++) {
    const mesh = new T.Mesh(new T.SphereGeometry(0.0065, 8, 6), glowMaterial(T, 0xeaf6ff, 0))
    droplets.push({ mesh, offset: i / 3 })
    group.add(mesh)
  }

  const splash = new T.Mesh(
    new T.CylinderGeometry(0.05, 0.075, 0.008, 20),
    glowMaterial(T, 0xcfe6ff, 0),
  )
  splash.position.y = -fall - 0.01

  group.add(stream, core, splash)
  basin.add(group)
  return { group, stream, core, splash, droplets, fall }
}

function buildMobileRig(T, mobile) {
  const children = mobile.children.slice()
  const spheres = children.filter(m => m.isMesh && m.geometry && m.geometry.type === 'SphereGeometry')
  const bobs = []
  for (const orb of spheres) {
    const x = orb.position.x, y = orb.position.y, z = orb.position.z
    const r = orb.scale.y
    const wrap = new T.Group()
    wrap.name = 'Orb swing'
    wrap.position.set(x, y, z)
    const parts = children.filter(m =>
      m !== orb && m.isMesh &&
      Math.abs(m.position.x - x) < 0.01 && Math.abs(m.position.z - z) < 0.01 &&
      m.position.y >= y - 0.02 && m.position.y <= y + r + 0.06,
    )
    for (const m of parts) {
      mobile.remove(m)
      m.position.y -= y
      m.position.x = 0
      m.position.z = 0
      wrap.add(m)
    }
    mobile.remove(orb)
    orb.position.set(0, 0, 0)
    wrap.add(orb)
    mobile.add(wrap)
    bobs.push({ wrap, baseY: y })
  }
  return bobs
}

function buildKitchenHalo(T, scene, pendant) {
  const pos = new T.Vector3()
  pendant.getWorldPosition(pos)
  const halo = new T.Mesh(new T.SphereGeometry(1, 16, 12), glowMaterial(T, 0xffe2a8, 0))
  halo.name = 'Kitchen halo'
  halo.position.copy(pos)
  // The boom passes at 1.76 m beneath the 1.95 m pendant when the
  // kitchen is lit. Leave 7 cm below this glow for the moving lens.
  halo.scale.set(2.1, 0.12, 0.18)
  halo.renderOrder = 1
  scene.getObjectByName('Apartment').add(halo)
  return halo
}

function collectPick(entry, pickMeshes, pickMap, object) {
  object.traverse(m => {
    if (m.isMesh) { pickMeshes.push(m); pickMap.set(m, entry) }
  })
}

// ---------------------------------------------------------------------------

export function objects(scene, T, M) {
  if (!M || typeof M.objects_step !== 'function') throw Error('objects: objects.wasm exports are missing (pass M)')
  for (const name of ['blood_alloc', 'objects_state_size', 'objects_init', 'objects_step', 'objects_read_out',
    'objects_tap_sink', 'objects_nudge_mobile', 'objects_tap_art', 'objects_hang', 'objects_gallery', 'objects_view_print', 'objects_tap_book', 'objects_set_kitchen']) {
    if (typeof M[name] !== 'function') throw Error('objects: missing wasm export ' + name)
  }

  const S = M.blood_alloc(M.objects_state_size(), 8) >>> 0
  M.objects_init(S)
  const outPtr = M.blood_alloc(OUT_COUNT * 8, 8) >>> 0
  const outView = new Float64Array(M.memory.buffer, outPtr, OUT_COUNT)

  // Locate the apartment pieces we interact with.
  const basin = scene.getObjectByName('Inset sink')
  const mixer = scene.getObjectByName('Mixer')
  const mobile = scene.getObjectByName('Orb mobile')
  const art = scene.getObjectByName('Diptych • Ebb and Flow')
  const books = scene.getObjectByName('Monographs')
  const pendant = scene.getObjectByName('Linear pendant')

  // Collect pick meshes first, before any new meshes are added to the scene.
  const pickMeshes = []
  const pickMap = new Map()
  const entry = {
    sink: { kind: 'sink', activate: () => { M.objects_tap_sink(S) } },
    mobile: { kind: 'mobile', activate: () => { M.objects_nudge_mobile(S) } },
    art: { kind: 'art', activate: () => { M.objects_tap_art(S) } },
    book: { kind: 'book', activate: () => { M.objects_tap_book(S) } },
    kitchen: {
      kind: 'kitchen',
      activate: () => {
        const cur = window.roomLights?.state?.Kitchen>0.01 ? 1 : 0
        const next = cur ? 0 : 1
        M.objects_set_kitchen(S, next)
        window.roomLights?.set({ Kitchen: next === 1 })
      },
    },
  }
  if (basin) collectPick(entry.sink, pickMeshes, pickMap, basin)
  if (mobile) collectPick(entry.mobile, pickMeshes, pickMap, mobile)
  if (art) collectPick(entry.art, pickMeshes, pickMap, art)
  if (pendant) collectPick(entry.kitchen, pickMeshes, pickMap, pendant)

  // Build the animation rigs (adds meshes after the pick list is fixed).
  scene.updateMatrixWorld(true)
  const water = basin && mixer ? buildWater(T, basin, mixer) : null
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const mobileBobs = mobile ? buildMobileRig(T, mobile) : null
  const kitchenHalo = pendant ? buildKitchenHalo(T, scene, pendant) : null

  const album=bindEdition(T,M,S,art,books)
  if(books)collectPick(entry.book,pickMeshes,pickMap,books)

  // Mirrored on/off state so labels read the current target.
  const state = { sink: false, art: false, book: false, kitchen: false }

  function applyWater(o) {
    const f = o[1], p = o[2]
    const visible = f > 0.004
    water.group.visible = visible
    if (!visible) return
    water.stream.material.opacity = 0.34 * f
    water.core.material.opacity = 0.5 * f
    water.splash.material.opacity = o[14]
    water.splash.scale.setScalar(o[15])
    const shimmer = o[16]
    water.stream.scale.x = 1 + shimmer
    water.stream.scale.z = 1 - shimmer
    water.core.scale.x = 1 + shimmer * 1.5
    water.core.scale.z = 1 - shimmer * 1.5
    for (let i=0;i<water.droplets.length;i++) {
      const {mesh}=water.droplets[i],k=17+i*4
      mesh.position.set(o[k],water.fall*o[k+1],o[k+2])
      mesh.material.opacity=o[k+3]
    }
  }

  function applyMobile(o) {
    const angle = o[3], sway = o[5]
    mobile.rotation.y = angle
    mobile.rotation.x = o[29]
    mobile.rotation.z = o[30]
    for (let i = 0; i < mobileBobs.length && i < 2; i++) {
      const bob = (i === 0 ? o[6] : o[7]) - 0.5
      mobileBobs[i].wrap.position.y = mobileBobs[i].baseY + 0.045 * bob * 2
    }
  }

  function applyKitchen(o) {
    kitchenHalo.material.opacity = o[31]
  }

  function tick(dt) {
    const lights=window.roomLights?.state
    M.objects_set_kitchen(S,lights?.Kitchen>0.01?1:0)
    M.objects_gallery(S,lights?.Gallery||0)
    M.objects_reduce(S,reduced.matches)
    M.objects_step(S, Number.isFinite(dt) && dt > 0 ? dt : 0)
    M.objects_read_out(S, outPtr, OUT_COUNT)
    const o = outView
    if (water) applyWater(o)
    if (mobile && mobileBobs) applyMobile(o)
    album.apply(o)
    if (kitchenHalo) applyKitchen(o)
    state.sink = o[0] > 0.5
    state.art = o[12] > 0.5
    state.book = o[13] > 0.5
    state.kitchen = o[11] > 0.5
    return o
  }

  function pick(raycaster) {
    const hits = raycaster.intersectObjects(pickMeshes, false)
    for (const hit of hits) {
      const e = pickMap.get(hit.object)
      if (!e) continue
      const edition=e.kind==='art'?(hit.object.userData.edition||Math.sign(hit.point.z-art.position.z)):e.kind==='book'?hit.object.userData.page||0:0
      const paper=e.kind==='book'&&state.book&&edition
      const label=paper?(edition<0?'Previous spread':'Next spread'):LABELS[e.kind](state[e.kind])
      return { id:e.kind,edition,distance:hit.distance,label,activate:e.activate }
    }
    return null
  }

  // Prime once so the first frame already reflects the initial (off) state.
  tick(0)

  function use(id,side=0,repeat=true){
    if(id==='art'&&side)M.objects_view_print(S,side,repeat)
    else if(id==='book'&&state.book&&(side||!repeat)){
      if(repeat)M.objects_browse(S,9,side)
    }else entry[id]?.activate()
  }
  function browse(id,direction){M.objects_browse(S,id==='art'?8:9,direction)}
  function hang(poster){
    if(!M.objects_hang(S,poster))return false
    album.prepare('art')
    window.invalidateScene()
    return true
  }
  return {pick,tick,use,browse,hang,prepare:album.prepare,title:album.title,label:id=>LABELS[id]?.(state[id])}
}
