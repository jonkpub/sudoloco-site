// City motion adapter (Blood 0.0.25 wasm32 <-> browser host).
//
// Two responsibilities:
//   1. makeCityMotion(exports) builds the window.cityMotion API over the
//      city.wasm exports, using one blood_alloc'd state and batched results.
//   2. citySource(source, filename) connects the shared viewer and district
//      modules to Blood's motion tables and material colours during the
//      studio build. Each adapter checks its source anchors.

const FLEET_CARS = 24;
const FLEET_STRIDE = 6;
const LIGHTS_COUNT = 8;
const DROPS_COUNT = 42;

const FLEET_LEN = FLEET_CARS * FLEET_STRIDE; // 144 f64
const LIGHTS_AT = FLEET_LEN; // 144
const DROPS_AT = LIGHTS_AT + LIGHTS_COUNT; // 152
const STATE_LEN = DROPS_AT + DROPS_COUNT * 2; // 236 f64

// Wrap the raw city.wasm exports (memory + blood_alloc + city_* exports).
export function makeCityMotion(exports) {
  const state = exports.blood_alloc(exports.city_state_size(), 8) >>> 0;
  exports.city_init(state);
  const len = exports.city_state_len();
  const projectionSize=exports.projection_len()
  if(projectionSize!==238)throw Error('Mismatched bar animation ABI')
  const projection=exports.blood_alloc(projectionSize*8,8)>>>0
  const glass=exports.blood_alloc(DROPS_COUNT*16*4,8)>>>0
  const effects={row:new Float64Array(exports.memory.buffer,projection,projectionSize),text:false,glitch:false}
  let matrices=new Float32Array(exports.memory.buffer,glass,DROPS_COUNT*16)
  let sampleT=NaN
  let view = new Float64Array(exports.memory.buffer, state, len);
  let fleet = view.subarray(0, FLEET_LEN);
  const sync = () => {
    // Re-arm if another caller grew the linear memory and detached the view.
    if (view.buffer !== exports.memory.buffer) {
      view = new Float64Array(exports.memory.buffer, state, len);
      fleet = view.subarray(0, FLEET_LEN);
      effects.row=new Float64Array(exports.memory.buffer,projection,projectionSize)
      matrices=new Float32Array(exports.memory.buffer,glass,DROPS_COUNT*16)
    }
  };
  let capacity=0,pixels,scratch;
  // Sky and portrait use the same strip as the first reflection. Rebuild
  // the views after a possible WASM memory growth before publishing them.
  function reserve(bytes=0) {
    const n=Math.max(440*280*4,bytes)
    if(n<=capacity)return
    pixels=exports.blood_alloc(n,8)>>>0
    scratch=exports.blood_alloc(n*4,8)>>>0
    if(!pixels||!scratch)throw Error('City texture buffer unavailable')
    capacity=n
    sync()
  }
  let fleetT = NaN;
  let lightsT = NaN;
  let dropsT = NaN;
  return {
    pane(t,attribute){
      sync()
      if(t!==dropsT){exports.city_drops(state,t);dropsT=t}
      if(!exports.city_pane(state,glass,DROPS_COUNT*16))throw Error('Missing glass transforms')
      attribute.array.set(matrices)
      attribute.needsUpdate=true
    },
    projection(t){
      sync()
      if(t!==sampleT){
        if(!exports.project(projection,projectionSize,t))throw Error('Invalid projection data')
        sampleT=t
        effects.glitch=!!effects.row[1]
        effects.text=!!effects.row[2]
      }
      return effects
    },
    grain(image,seed){
      reserve()
      if(image.data.length%4)throw Error('Incomplete sky texel')
      const buf=new Uint8Array(exports.memory.buffer,pixels,capacity)
      for(let at=0;at<image.data.length;at+=capacity){
        const part=image.data.subarray(at,at+capacity)
        buf.set(part)
        seed=exports.sky_grain(pixels,part.length/4,seed)>>>0
        part.set(buf.subarray(0,part.length))
      }
      return seed
    },
    plate(image,mask,x,y,w,layer){
      reserve()
      const n=image.data.length,stride=w*4
      if(mask.length!==n||w<1||stride>capacity||n%stride)throw Error('Malformed projection image')
      const rows=Math.floor(capacity/stride)
      const range=rows*stride
      const buf=new Uint8Array(exports.memory.buffer,pixels,range)
      const base=new Uint8Array(exports.memory.buffer,scratch,range)
      for(let at=0;at<n;at+=range,y+=rows){
        const part=image.data.subarray(at,at+range)
        buf.set(part)
        base.set(mask.subarray(at,at+range))
        if(!exports.beacon_plate(pixels,part.length/4,scratch,part.length/4,w,x,y,layer))
          throw Error('Malformed projection layer')
        part.set(buf.subarray(0,part.length))
      }
    },
    glazing(image,w,h,r){
      const n=image.data.length
      reserve(n)
      const buf=new Uint8Array(exports.memory.buffer,pixels,n)
      buf.set(image.data)
      if(!exports.glazing(pixels,n,scratch,capacity,w,h,r))throw Error('Invalid reflection layer')
      image.data.set(buf)
    },
    // Batched vehicles: 24 cars x [x, z, yaw, brake, scale, active].
    // One wasm call per frame; repeated reads at the same t are cached.
    fleet(t) {
      sync();
      if (t !== fleetT) {
        exports.city_fleet(state, t);
        fleetT = t;
      }
      return fleet;
    },
    arcade: exports.arcade_light,
    // Tokyo neon flicker (one wasm call computes all seven + spill).
    flicker(t, i) {
      sync();
      if (t !== lightsT) {
        exports.city_lights(state, t);
        lightsT = t;
      }
      return view[LIGHTS_AT + i];
    },
    spill(t) {
      sync();
      if (t !== lightsT) {
        exports.city_lights(state, t);
        lightsT = t;
      }
      return view[LIGHTS_AT + 7];
    },
    // Tokyo glass drops: returns [y, x] for drop i (one wasm call per frame).
    drop(t, i) {
      sync();
      if (t !== dropsT) {
        exports.city_drops(state, t);
        dropsT = t;
      }
      const at = DROPS_AT + i * 2;
      return [view[at], view[at + 1]];
    },
  };
}

// ---------------------------------------------------------------------------
// Source transforms. Each replaces an exact block from the district and shared viewer
// sources with an equivalent that reads the precomputed wasm batch. A missing
// anchor throws so build.mjs fails loudly if the upstream source drifts.

function mustReplace(source, find, replacement, label) {
  if (!source.includes(find)) {
    throw new Error(
      "citySource: " + label + " transform anchor not found; update studio/city/adapter.mjs"
    );
  }
  return source.replace(find, () => replacement);
}

const STREET_FLEET = [
  "return t=>{",
  " splash(t)",
  " t+=1.24",
  " for(const [car,brake,d,i] of fleet){",
  "  const state=motor(t,d,i)",
  "  car.visible=!!state",
  "  car.scale.setScalar(state?state[4]:.0001)",
  "  if(!state)continue",
  "  const [x,z,yaw,stop]=state",
  "  car.position.set(x,0,z);car.rotation.y=yaw",
  "  brake.scale.setScalar(.001+stop)",
  " }",
].join("\n");

const STREET_FLEET_REPLACEMENT = [
  "return t=>{",
  " splash(t)",
  " const F=window.cityMotion.fleet(t+1.24)",
  " for(let k=0;k<fleet.length;k++){",
  "  const car=fleet[k][0],brake=fleet[k][1]",
  "  const active=F[k*6+5]!==0",
  "  car.visible=active",
  "  car.scale.setScalar(active?F[k*6+4]:.0001)",
  "  if(!active)continue",
  "  car.position.set(F[k*6],0,F[k*6+1]);car.rotation.y=F[k*6+2]",
  "  brake.scale.setScalar(.001+F[k*6+3])",
  " }",
].join("\n");

const TOKYO_FLICKER = [
  "const flicker=(t,i)=>{",
  "  const u=t%5.63",
  "  if((u>2.08&&u<2.16)||(u>2.25&&u<2.38))return .012",
  "  const phase=(t+[.59,3.14,1.39,2.73,0,4.35,.25][i])%4.91",
  "  const noise=Math.sin(Math.floor(t*24)*76.53+37.6*i)*398.5",
  "  const v=noise-Math.floor(noise)",
  "  if(phase<.63)return v<.62?.019:.34+.6*v",
  "  if(phase<.95||i===4&&phase>3.86)return .032",
  "  return (.86+.09*v)*(i===4?.71:1)",
  " }",
  " const spill=t=>Array.from({length:7},(_,i)=>flicker(t,i)).reduce((a,b)=>a+b)/7",
].join("\n");

const TOKYO_FLICKER_REPLACEMENT = [
  "const flicker=(t,i)=>window.cityMotion.flicker(t,i)",
  " const spill=t=>window.cityMotion.spill(t)",
].join("\n");

function transformStreet(source) {
  let out=mustReplace(source, STREET_FLEET, STREET_FLEET_REPLACEMENT, "street.js");
  // The original block fused the whole district into one bounding box.
  // Keep far and near street furniture independently visible through the sill.
  out=mustReplace(out,'const parts=[];root.updateMatrixWorld(true)','const cells=new Map();root.updateMatrixWorld(true)','street cells');
  out=mustReplace(out,"g.setAttribute('color',new T.BufferAttribute(color,3));parts.push(g)",`g.setAttribute('color',new T.BufferAttribute(color,3))
  const p=o.matrixWorld.elements
  const cell=[Math.floor(p[12]/9),Math.floor((p[13]+12)/3),Math.floor((p[14]+2)/8)].join(':')
  if(!cells.has(cell))cells.set(cell,[])
  cells.get(cell).push(g)`,'street placement');
  out=mustReplace(out,'if(parts.length)add(root,new T.Mesh(mergeGeometries(parts)', 'for(const parts of cells.values()){\n if(parts.length)add(root,new T.Mesh(mergeGeometries(parts)','street batches');
  return mustReplace(out,'parts.forEach(g=>g.dispose())','parts.forEach(g=>g.dispose())\n }','street dispose');
}

function cut(source,start,end,value){
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length)
  if(a<0||b<0)throw Error('Update city adapter near '+start)
  return source.slice(0,a)+value+source.slice(b)
}

// Keep the original cut lettering, bottle, bands and projector geometry.
// Replace the closure for each particle with one WASM-controlled live group.
function projectionSource(source){
  let s=cut(source,' const timing=t=>{',' const glass=group(', '')
  s=cut(s,' live(glass,',' const liquor=group(', '')
  return cut(s,' live(liquor,',' return timing',` for(let i=0;i<15;i++)cyl(rig,0,0,0,1,1,i%4?gold:0xffedb8,'Pour '+i)
 for(let j=0;j<10;j++)ball(glass,0,0,0,.02,.02,.02,gold,'Splash '+j)
 `).replace('return timing','')
}
function tequilaSource(source){
  return `import {bindProjection} from 'studio:projection'\n`+
    cut(source,' const timing=projection(',' const variants=new Map()',` projection(rig,body,words,live,circle,cap)
 for(let k=0;k<11;k++)flat(rig,0,.4,.69,1,.018,.009,k%2?aqua:rose,'RGB tear '+k)
 for(let k=0;k<3;k++)circle(rig,0,.72,.009,k===0?rose:aqua,'Agave laser '+k)
 const timing=bindProjection(T,rig,body,words,cap,seg,beam,aura,live)
`)
}
function transformTokyo(source) {
  let out = mustReplace(source, TOKYO_FLICKER, TOKYO_FLICKER_REPLACEMENT, "tokyo.js flicker");
  out = cut(out,' for(let i=0;i<42;i++){',' let tags=0',` const pane=new T.InstancedMesh(new T.PlaneGeometry(),drop,42)
 pane.instanceMatrix.setUsage(T.DynamicDrawUsage)
 pane.frustumCulled=false
 pane.name='Glass drops'
 sky.add(pane)
 live(pane,t=>window.cityMotion.pane(t,pane.instanceMatrix))
`)
  out = mustReplace(out,'export function tokyo(){','export async function tokyo(stage){','district initialization')
  for(const [step,fraction] of [['giant(sky,live,pulse)',.84],['pedestrians(road,live,pulse)',.87],['arcade(road,pulse,halo)',.90]]){
    out = mustReplace(out,step,`${step};await stage(${fraction})`,'district stage')
  }
  // Group the live closures by animated envelope once. An off-camera alley
  // should skip the whole pose, including arm IK and the shopping bag.
  out = mustReplace(out, 'steps.push(fn)', 'steps.push([o,fn])','district motion')
  out = mustReplace(out, 'steps.push(t=>o.material.color.setScalar(fn(t)))',
    'steps.push([o,t=>o.material.color.setScalar(fn(t))])','district light')
  out = mustReplace(out, 'return {moving,lights,run:t=>steps.forEach(fn=>fn(t))}',`let tasks
 return {moving,lights,run(t){
   if(!tasks){
     tasks=steps.map(([o,fn])=>{
       while(o&&!o.userData.exteriorGate)o=o.parent
       return [o,fn]
     })
   }
   for(let i=0;i<tasks.length;i++){
     const task=tasks[i]
     if(!task[0]||task[0].visible)task[1](t)
   }
 }}`, 'district schedule')
  return out;
}

export function skyKit(source) {
  return mustReplace(source,'let seed=555',`let seed=555
export function skyGrain(image){seed=window.cityMotion.grain(image,seed)}`,'sky seed')
}

function skylineSource(source){
  const s=cut(source,'for(let i=0;i<data.data.length;i+=4){let n=rnd()', 'q.putImageData(data,0,0)', 'skyGrain(data);')
  return "import {skyGrain} from './kit.js'\n"+s
}

export function citySource(source, filename) {
  const name = String(filename);
  const optics = "import optics from 'studio:optics' with {type:'json'}\n";
  if (name.endsWith("arcade.js")) {
    return cut(source,"  const current=t=>{","  pulse(face,current);",
      "  const current=t=>window.cityMotion.arcade(t,id)\n");
  }
  if (name.endsWith("entry.js")) {
    return optics + mustReplace(source,
      "strip(at+j*.083,.77,.035,.037,3.99,.036,trim)",
      "strip(at+j*.083,.77,.035,.037,3.99,.036,optics.slats)", "lantern slats");
  }
  if (name.endsWith("railway.js")) {
    return optics + mustReplace(source, "const tex=carriage(k)",
      "const tex=carriage(k)\n  tex.color.setHex(optics.carriage)", "carriage glass");
  }
  if (name.endsWith("city.js")) return skylineSource(source);
  if (name.endsWith("projection.js")) return projectionSource(source);
  if (name.endsWith("tequila.js")) return tequilaSource(source);
  if (name.endsWith("street.js")) return transformStreet(source);
  if (name.endsWith("tokyo.js")) return transformTokyo(source);
  return source;
}

export const CITY_LAYOUT = {
  FLEET_CARS,
  FLEET_STRIDE,
  LIGHTS_COUNT,
  DROPS_COUNT,
  LIGHTS_AT,
  DROPS_AT,
  STATE_LEN,
};
