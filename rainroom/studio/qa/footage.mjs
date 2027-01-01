// The browser supplies frames and input. Bloodshot checks the actual decoded
// film, including the handoff from the walking camera to the two devices.
import {open,origin,address,mode,session,glass,restingPhone,studio} from './browser.mjs'
import {mkdirSync,mkdtempSync,writeFileSync,accessSync,constants} from 'node:fs'
import {resolve} from 'node:path'
import {execFileSync,spawn,spawnSync} from 'node:child_process'
import {pipeline} from 'node:stream/promises'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const scanner=process.env.BLOODSHOT_QA
assert(scanner,'Set BLOODSHOT_QA to the pinned Bloodshot check-frames executable')
accessSync(scanner,constants.X_OK)
assert.equal(spawnSync('ffmpeg',['-version']).status,0,'FFmpeg is required')
assert.equal(spawnSync('ffprobe',['-version']).status,0,'ffprobe is required')
assert(['127.0.0.1','localhost','[::1]'].includes(new URL(origin).hostname),'Record a local build only')
const out=resolve(studio,'target',process.env.TAKE||'footage')
mkdirSync(out,{recursive:true})
const fps=60

// FFmpeg 8 can inherit unspecified primaries and transfer from the JPEGs
// even with output flags. Tag the converted frames and check the bitstream.
function checkColor(movie,format){
  const fields='codec_type,pix_fmt,color_range,color_space,color_primaries,color_transfer'
  const {streams}=JSON.parse(execFileSync('ffprobe',[
    '-v','error','-show_entries','stream='+fields,'-of','json',movie
  ],{encoding:'utf8'}))
  assert.equal(streams.length,1)
  const [video]=streams
  assert.deepEqual([video.codec_type,video.pix_fmt,video.color_range],['video',format,'tv'])
  assert.deepEqual([video.color_space,video.color_primaries,video.color_transfer],
    ['bt709','bt709','bt709'],'Incomplete BT.709 color metadata')
}

// JPEG callbacks can arrive out of order. Resample by the original
// compositor timestamps; never step the simulation with the capture clock.
async function check(frames,name,width,height,minSeconds){
  assert(frames.length>1,'No compositor sequence')
  frames.sort((a,b)=>a.time-b.time)
  const duration=frames.at(-1).time-frames[0].time
  const count=Math.round(fps*duration)+1
  assert(duration>minSeconds&&duration<90&&frames.length>duration*20,'Incomplete recording')
  function* sequence(){
    let i=0
    for(let f=0;f<count;f++){
      const t=frames[0].time+f/fps
      while(i+1<frames.length&&frames[i+1].time-t<t-frames[i].time)i++
      yield frames[i].jpg
    }
  }
  const base=resolve(mkdtempSync(resolve(out,name+'-')),'room')
  const movie=base+'.mp4'
  // Odd phone dimensions cannot be represented by libx264's 4:2:0 mode.
  // Keep their actual bounds: padding would shift Bloodshot's sample grid.
  const format=width%2||height%2?'yuv444p':'yuv420p'
  const encoder=spawn('ffmpeg',['-v','error','-xerror','-f','image2pipe','-framerate',String(fps),
    '-c:v','mjpeg','-i','pipe:0','-an','-vf',
    'scale=flags=accurate_rnd+full_chroma_int:in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,'+
    `format=${format},setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709`,
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-c:v','libx264','-threads','4','-preset','fast','-crf','14','-movflags','+faststart',movie],
    {stdio:['pipe','ignore','inherit']})
  const [[code]]=await Promise.all([once(encoder,'close'),pipeline(sequence(),encoder.stdin)])
  assert.equal(code,0,'Video encoding failed')
  checkColor(movie,format)
  const result=spawnSync(scanner,['--video',movie,'--fps',String(fps),'--max-flashes','2',
    '--strict-small-patch','--flash-map',base+'.png','--json'],{encoding:'utf8',maxBuffer:4*1024**2})
  if(result.error)throw result.error
  writeFileSync(base+'.json',result.stdout)
  const {picture}=JSON.parse(result.stdout)
  const {peak_general_flashes_per_s:general,peak_red_flashes_per_s:red}=picture
  console.log(movie,frames.length,'captured,',count,'decoded, peak general/red:',general,red)
  assert.equal(picture.frames,count)
  assert.deepEqual([picture.width,picture.height],[width,height])
  assert.equal(result.status,0,`See ${base}.json`)
  assert.equal(picture.flash_warnings+picture.flash_violations,0)
  assert(Math.max(general,red)<=3)
}

async function shoot(p,width,height,night,route){
  p.setDefaultTimeout(65000)
  const c=await p.context().newCDPSession(p)
  const frames=[],errors=[]
  p.on('pageerror',e=>errors.push('Page: '+e.name))
  p.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID|shader error|program not valid|INVALID_OPERATION/i.test(m.text()))errors.push('Renderer error')
  })
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status())})
  p.on('request',r=>{
    const url=new URL(r.url())
    if(/^https?:$/.test(url.protocol)&&url.origin!==new URL(origin).origin)errors.push('External request')
  })
  const pending=new Set()
  const receive=({data,metadata,sessionId})=>{
    const ack=c.send('Page.screencastFrameAck',{sessionId}).catch(e=>errors.push('Frame acknowledgement: '+e.name))
    pending.add(ack)
    ack.then(()=>pending.delete(ack))
    const {timestamp:time,deviceWidth,deviceHeight}=metadata
    if(deviceWidth!==width||deviceHeight!==height||!Number.isFinite(time))errors.push('Invalid compositor frame')
    else frames.push({time,jpg:Buffer.from(data,'base64')})
  }
  c.on('Page.screencastFrame',receive)
  const watch=route==='window',swipe=route==='finger'
  if(night)await p.addInitScript(()=>sessionStorage.setItem('guide-ink','dark'))
  await p.goto(address+(watch?'#window':swipe?'#phone':''),{waitUntil:'domcontentloaded'})
  await p.waitForSelector('#load[hidden]',{state:'attached'})
  if(watch)await mode(p,'window')
  if(swipe){
    await session(p,9)
    await mode(p,'phone')
  }
  await c.send('Page.startScreencast',{format:'jpeg',quality:95,maxWidth:width,maxHeight:height,everyNthFrame:1})
  const hold=ms=>p.evaluate(dt=>new Promise(done=>{
    const start=performance.now()
    function frame(t){if(t-start>=dt)done();else requestAnimationFrame(frame)}
    requestAnimationFrame(frame)
  }),ms)
  assert.deepEqual(await p.evaluate(()=>Object.values(roomLights.state)),Array(4).fill(night?0:1))
  if(watch){
    // Include the entire 18 s figure cycle plus a second on both sides
    // of its seam. Look for the fast fingers against the dark skyline.
    await hold(21000)
    await mode(p,'window')
  }else if(swipe){
    // The left index crosses the keyboard, with the watch in the foreground.
    await hold(1250)
    await unlock(p,.46,hold,true)
    await hold(1200)
  }else await journey(p,night,hold)
  await c.send('Page.stopScreencast')
  // A final JPEG can still be in flight when Chromium stops the cast.
  // Finish acknowledgements for the recorded frames before closing CDP.
  c.off('Page.screencastFrame',receive)
  await Promise.all(pending)
  await c.detach()
  await p.close()
  assert.deepEqual(errors,[])
  const suffix=watch||swipe?'-'+route:''
  await check(frames,`${width}-${night?'dark':'light'}${suffix}`,width,height,swipe?2.4:20)
}

async function journey(p,night,hold){
  await session(p,9)
  await mode(p,'laptop')
  await hold(740)
  await p.keyboard.press('Shift+Escape')
  await mode(p,'Rowan')
  await hold(850)
  const xy=await restingPhone(p)
  assert(xy,'Resting phone out of view')
  await p.touchscreen.tap(...xy)
  await mode(p,'phone')
  await hold(750)
  // Pick opposite sides of the thumb/index boundary on the two passes.
  await unlock(p,night ? .46 : .52,hold)
  await hold(980)
  await p.keyboard.press('Shift+Escape')
  await mode(p,'Rowan')
  await hold(1100)
}

async function unlock(p,u,hold,swipe=false){
  const wrist=()=>p.evaluate(()=>{
    const left=walker.root.parent.getObjectByName('Rowan seated').getObjectByName('WristMount')
    return left.matrix.elements.slice(12,15)
  })
  const atRest=swipe?await wrist():null
  const a=await glass(p,'phone',u,.86),b=await glass(p,'phone',u,.33)
  await p.mouse.move(...a)
  await p.mouse.down()
  for(let i=1;i<=18;i++){
    const t=i/18,v=t*t*(3-2*t)
    await p.mouse.move(a[0]+v*(b[0]-a[0]),a[1]+v*(b[1]-a[1]))
    await hold(20)
  }
  if(swipe){
    const reach=await wrist()
    assert(Math.hypot(...reach.map((v,i)=>v-atRest[i]))>.08,'The left wrist did not leave the keyboard')
  }
  await p.mouse.up()
  await p.waitForSelector('#viewport[data-page="1"]')
}

const route=process.argv[2]||'journey'
const views={
  journey:[[390,844],[1360,960]],
  landscape:[[844,390],[1280,720]],
  finger:[[812,375],[844,390],[960,432],[1280,720],[1360,960]],
  window:[[390,844],[1360,960]]
}
assert(Object.hasOwn(views,route),'Choose journey, landscape, finger or window')
const browser=await open(),failures=[]
try{
  for(const [width,height] of views[route]){
    const lighting=route==='window'?[true]:[false,true]
    for(const night of lighting){
      const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'no-preference'})
      try{await shoot(p,width,height,night,route)}
      catch(error){failures.push(error)}
      finally{if(!p.isClosed())await p.close()}
    }
  }
}finally{await browser.close()}
if(failures.length)throw new AggregateError(failures,'Rain Room footage failed')
