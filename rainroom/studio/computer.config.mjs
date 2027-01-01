import {defineConfig} from 'vite'
import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
 base:'/computer/',worker:{format:'es'},build:{license:{fileName:'licenses.json'}},
 define:{__KW_BUILD__:JSON.stringify({linux:'7.3.8+',kernel:'v0.3.0-261211-8c60aa6',commit:'294f21348e98458a950cb2638f836e27114c7e22',date:'2026-12-14'}),__KW_WISP__:'[]'},
 plugins:[react(),tailwind(),{name:'studio-guest',enforce:'pre',
 transformIndexHtml(html){
   // The embedded module waits for the Alpine disk before creating KW.ui.
   // On a slow link the standalone eight-second watchdog can mark that
   // download as a fatal script error. The host owns the frame deadline
   // and still checks Unkernel's actual load and feature errors.
   const check='if (!KW.ui) KW.report("watchdog",'
   if(!html.includes(check))throw Error('Check Unkernel startup watchdog')
   html=html.replace(check,'if (window === top && !KW.ui) KW.report("watchdog",')
   return html.replace('<head>',`<head>
 <meta http-equiv="Content-Security-Policy" content="default-src 'self' data: blob:; connect-src 'self' blob: data:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'">
 <script>
 // Settings in this disposable VM last only for the life of its frame.
 const prefs=new Map([['kw.pins','["terminal","group:linux","group:tools","docs","system","settings"]'],['kw.theme','light'],['kw.termtheme','dark'],['kw.termglass','off'],['kw.desktop','{"wallpaper":{"kind":"default"}}']])
 Object.defineProperty(window,'localStorage',{value:{
   getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,String(v)),removeItem:k=>prefs.delete(k),clear:()=>prefs.clear(),key:n=>[...prefs.keys()][n]??null,get length(){return prefs.size}
 }})
 </script><link rel="stylesheet" href="/desktop.css">`)},
 transform(code,id){
   // The parent focuses the iframe when the laptop actually takes over.
   // Suppress WTerm's boot-time focus while it is behind the apartment:
   // sandboxed frames cannot take focus from another document here.
   if(id.endsWith('/@wterm/dom/dist/input.js')){
     const anchor='    focus() {'
     if(!code.includes(anchor))throw Error('Check WTerm focus method')
     return code.replace(anchor,anchor+'\n        if (!document.hasFocus()) return;')
   }
   // Use WTerm's own DOM renderer. The drawable shadow tree can then mirror
   // terminal damage directly, including GPU-free fallback browsers.
   if(id.endsWith('/src/wterms.ts')){
     if(!code.includes('renderer: "webgl"'))throw Error('Check Unkernel terminal renderer')
     return code.replace('renderer: "webgl"','renderer: "dom"')
   }
   if(id.endsWith('/src/components/Window.tsx'))return code.replace(
     '{closable && <TitleButton label="Close" danger',
     '{!closable && win.id === "terminal-1" && <TitleButton label="Hide Console" danger onClick={() => wm.minimize(win.id)}><CloseIcon size={14} /></TitleButton>}{closable && <TitleButton label="Close" danger')
   if(id.endsWith('/src/components/TopBar.tsx'))return code.replace('</BootSlot>',`</BootSlot>
     {win?.id.startsWith('terminal-') && <BarMenu id="bar-file" menuId="menu-file" label="File" items={()=>appItems(win)().filter(i=>i && /^(New |Close Tab)/.test(i.label))}>File</BarMenu>}
     <BarMenu id="bar-view" menuId="menu-view" label="View" items={()=>[{label:'Desktop Settings…',run:()=>toggleSection('desktop')},{label:'System Monitor…',run:()=>toggleSection('status')},{label:'Kernel Log',run:()=>toggleSection('log')}]}>View</BarMenu>
     {win && <BarMenu id="bar-window" menuId="menu-window" label="Window" items={()=>appItems(win)().filter(i=>i && !/^(New |Close Tab)/.test(i.label))}>Window</BarMenu>}
     <BarMenu id="bar-help" menuId="menu-help" label="Help" items={()=>[{label:'Keyboard Shortcuts',run:()=>toggleSection('keys')},{label:'About Unkernel',run:()=>toggleSection('about')}]}>Help</BarMenu>`)
     .replace('</button>\n\t\t\t</div>\n\t\t\t{ccOn','</button><DesktopClock/>\n\t\t\t</div>\n\t\t\t{ccOn')+`
     function DesktopClock(){
       const [time,setTime]=useState(()=>new Date())
       useEffect(()=>{const timer=setInterval(()=>setTime(new Date()),15000);return ()=>clearInterval(timer)},[])
       return <time className="desktop-clock">{time.toLocaleString('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</time>
     }`
   if(id.endsWith('/src/sw.ts'))return code.replace('typeof navigator !== "undefined" && "serviceWorker" in navigator && isSecureContext;', 'false;')
 },
 resolveId(id){if(id==='virtual:unkernel-kernel')return '\0'+id},
 load(id){if(id==='\0virtual:unkernel-kernel')return `const response=await fetch('/guest/alpine.erofs');const disk=await response.blob();if(!response.ok||disk.size!==4046848)throw Error('Incomplete Alpine disk');export const kernelUrl=new URL('/guest/unkernel.wasm.gz',location.href),kernelSmpUrl=null,glUrl=null,vkShaderUrl=null,distros=[{name:'alpine',url:URL.createObjectURL(disk),size:4046848}]`}
 }]
})
