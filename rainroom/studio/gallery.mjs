// Build opaque, mipmapped prints and letterpress spreads once, outside the
// browser. Only the original pair and the book cover are in the opening shot.
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const svgToPng=(source,png,w,h)=>execFileSync('rsvg-convert',['--width',String(w),'--height',String(h),'--background-color','#fffaf0','--output',png,source])
const webp=(png,out,quality=94)=>execFileSync('cwebp',['-quiet','-q',String(quality),'-m','5','-sharp_yuv',png,'-o',out])
export function gallery(){
 execFileSync('blood',['run','prints.main'],{cwd:'prints',stdio:'inherit'})
 mkdirSync('dist/art',{recursive:true})
 const {plates}=JSON.parse(readFileSync('prints/target/manifest.json','utf8'))
 if(plates.length!==6||plates[0].file!=='left.svg'||plates[1].file!=='right.svg'||new Set(plates.map(p=>p.file)).size!==6)throw Error('Expected six plates in reading order')
 const catalog=[]
 for(const {file,title,plate} of plates){
   if(!/^[a-z]+\.svg$/.test(file)||!/^[A-Za-z0-9 .,':-]+$/.test(title)||!/^I*V?I*$/.test(plate))throw Error('Unexpected print metadata')
   const side=file.slice(0,-4),source=`prints/target/${file}`,png=`target/${side}.png`
   const svg=readFileSync(source,'utf8')
   if(!svg.includes('<svg')||!svg.includes('viewBox="0 0 880 1200"')||/<script\b|<foreignObject\b|\bhref\s*=\s*["'](?!#)/i.test(svg))throw Error(`Unexpected print content: ${side}`)
   svgToPng(source,png,1100,1500)
   const src=`art/${side}.webp`
   webp(png,'dist/'+src)
   catalog.push({title,plate,src})
 }
 writeFileSync('target/catalog.json',JSON.stringify(catalog))
 const layout=readFileSync('target/edition.svg','utf8')
 for(let i=0;i<plates.length;i+=2){
   let spread=layout
   for(let side=0;side<2;side++){
     const {file,title,plate}=plates[i+side],letter=side?'B':'A'
     const ink=readFileSync(`target/${file.slice(0,-4)}.png`).toString('base64')
     spread=spread.replace(`@NUM_${letter}@`,plate).replace(`@NAME_${letter}@`,title)
       .replace(`@ART_${letter}@`,'data:image/png;base64,'+ink)
   }
   const name=`spread-${1+i/2}`,png=`target/${name}.png`
   if(/@(NUM|NAME|ART)_/.test(spread))throw Error('Incomplete page layout')
   execFileSync('rsvg-convert',['--width','1920','--height','1248','--output',png],{input:spread})
   webp(png,`dist/art/${name}.webp`,89)
 }
}

export function galleryImages(source){
 const token='images=[front,back]'
 if(!source.includes(token))throw Error('Missing apartment texture list')
 return source.replace(token,`images=[front,back,'./art/left.webp','./art/right.webp']`)
}

export function hangPrints(source){
 const from=source.indexOf('    panel(art,x,0,.034,1.797,2.424,paint(880,1200')
 const to=source.indexOf('  // A restrained paper palm',from)
 if(from<0||to<0)throw Error('Missing apartment print frames')
 return `import {images} from './kit.js'\n`+source.slice(0,from)+`
    const texture=new T.Texture(images[j+2])
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=8
    texture.needsUpdate=true
    const mat=new T.MeshBasicMaterial({map:texture})
    const stock=panel(art,x,0,.035,1.7754,2.421,mat,'Screenprint')
    stock.userData.print=true
    stock.userData.edition=j?1:-1
    const surround=flat(art,x,0,.0325,1.793,2.434,.002,0x806952,'Bevel')
    surround.userData.edition=stock.userData.edition
  }
`+source.slice(to)
}
