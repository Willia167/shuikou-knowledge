// Build only the glyphs used by this course from the browser's local fonts.
// Type 3 lets a PDF carry its own glyphs and ToUnicode mappings without uploading
// course text or downloading an entire CJK font. Units are 1/1000 em.
function courseFonts(doc) {
 const {PDFName,PDFOperator}=PDFLib, ctx=doc.context
 const canvas=document.createElement('canvas')
 canvas.width=192;canvas.height=160
 const c=canvas.getContext('2d',{willReadFrequently:true})
 const sets=new Map(), groups=[]
 const hex=(x,n)=>x.toString(16).padStart(n,'0')
 function glyph(ch,style){
  const face=style.fontStyle+' '+style.fontWeight+' 112px '+style.fontFamily
  if(!sets.has(face))sets.set(face,new Map())
  const cache=sets.get(face)
  if(cache.has(ch))return cache.get(ch)
  let group=groups.at(-1)
  if(!group||group.chars.length===240){
   group={name:'KB'+groups.length,ref:ctx.nextRef(),chars:[]}
   groups.push(group)
  }
  c.clearRect(0,0,192,160);c.font=face
  const w=Math.round(c.measureText(ch).width*1000/112)
  c.fillText(ch,24,120)
  const {data}=c.getImageData(0,0,192,160)
  const mask=new Uint8Array(24*160)
  for(let i=0;i<mask.length*8;i++)if(data[4*i+3]>98)mask[i>>3]|=128>>(i&7)
  const code=group.chars.length+1
  const head=new TextEncoder().encode(w+' 0 -215 -358 1501 1072 d1\nq\n1714.286 0 0 1428.571 -214.286 -357.143 cm\nBI /W 192 /H 160 /IM true /BPC 1 /D [1 0] ID\n')
  const stream=new Uint8Array(head.length+mask.length+6)
  stream.set(head);stream.set(mask,head.length);stream.set(new TextEncoder().encode('\nEI\nQ\n'),head.length+mask.length)
  const entry={group,code,w,ch,ref:ctx.register(ctx.flateStream(stream))}
  group.chars.push(entry);cache.set(ch,entry)
  return entry
 }
 function text(page,str,style,x,y,width,size,hidden=false){
  const chars=Array.from(str,ch=>glyph(ch,style))
  const advance=chars.reduce((v,g)=>v+g.w,0)*size/1000
  if(!advance||width<=0)return
  const rgb=(style.color.match(/\d+/g)||['0','0','0']).slice(0,3).map(n=>(+n/255).toFixed(3))
  let ops='q '+rgb.join(' ')+' rg BT '+(hidden?'3':'0')+' Tr '+(width/advance*100).toFixed(3)+' Tz '+x.toFixed(3)+' '+y.toFixed(3)+' Td '
  for(let i=0;i<chars.length;){
   const g=chars[i].group
   page.node.setFontDictionary(PDFName.of(g.name),g.ref)
   let bytes=''
   while(i<chars.length&&chars[i].group===g)bytes+=hex(chars[i++].code,2)
   ops+='/'+g.name+' '+size.toFixed(3)+' Tf <'+bytes+'> Tj '
  }
  page.pushOperators(PDFOperator.of(ops+'ET Q',[]))
 }
 function finish(){
  for(const g of groups){
   const chars=g.chars, names=chars.map(x=>'g'+x.code)
   const map=['/CIDInit /ProcSet findresource begin','12 dict begin','begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /'+g.name+'Map def','/CMapType 2 def','1 begincodespacerange','<01> <F0>','endcodespacerange']
   for(let i=0;i<chars.length;i+=100){
    const batch=chars.slice(i,i+100)
    map.push(batch.length+' beginbfchar',...batch.map(({code,ch})=>'<'+hex(code,2)+'> <'+ch.split('').map(x=>hex(x.charCodeAt(0),4)).join('')+'>'),'endbfchar')
   }
   map.push('endcmap','CMapName currentdict /CMap defineresource pop','end end')
   ctx.assign(g.ref,ctx.obj({Type:'Font',Subtype:'Type3',Name:g.name,FontBBox:[-215,-358,1501,1072],
    FontMatrix:[.001,0,0,.001,0,0],FirstChar:1,LastChar:chars.length,Widths:chars.map(x=>x.w),
    Encoding:{Type:'Encoding',Differences:[1,...names]},Resources:{},
    CharProcs:Object.fromEntries(chars.map((x,i)=>[names[i],x.ref])),
    ToUnicode:ctx.register(ctx.flateStream(map.join('\n')))}))
  }
 }
 return {text,finish}
}

// Split at the actual browser line breaks, never in a surrogate pair.
function textLines(node){
 const range=new Range(),text=node.data
 range.selectNodeContents(node)
 const rects=[...range.getClientRects()].filter(r=>r.width>0)
 const lines=[]
 let start=0
 for(const [i,r] of rects.entries()){
  let end=text.length
  if(i<rects.length-1){
   let lo=start,hi=end
   while(lo<hi){
    const m=(lo+hi)>>1
    range.setStart(node,m);range.setEnd(node,m+1)
    const box=range.getBoundingClientRect()
    if(box.top<r.bottom-1)lo=m+1
    else hi=m
   }
   end=lo
  }
  if(end>start)lines.push({str:text.slice(start,end),r})
  start=end
 }
 return lines
}
// MathML layout belongs to the browser. Rasterize only each equation and
// pair it with its searchable linear form, not a duplicate of the whole page.
async function mathPicture(doc,math){
 const rect=math.getBoundingClientRect(),font=getComputedStyle(math)
 const w=Math.ceil(rect.width)+4,h=Math.ceil(rect.height)+6
 const clone=math.cloneNode(true)
 clone.setAttribute('xmlns','http://www.w3.org/1998/Math/MathML')
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;color:#172b32;font-size:'+font.fontSize+'">'+new XMLSerializer().serializeToString(clone)+'</div></foreignObject></svg>'
 const image=new Image()
 image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
 await image.decode()
 const canvas=document.createElement('canvas')
 canvas.width=w*3;canvas.height=h*3
 const c=canvas.getContext('2d')
 c.drawImage(image,0,0,canvas.width,canvas.height)
 const blob=await new Promise(r=>canvas.toBlob(r))
 return {image:await doc.embedPng(await blob.arrayBuffer()),w,h}
}
async function directPDF(a,status){
 await requireParser('PDFLib')
 const doc=await PDFLib.PDFDocument.create(),root=courseExportHTML(a)
 doc.setTitle(a.title)
 root.className='pdf-course'
 const fonts=courseFonts(doc), images=new Map(), scale=523/720
 for(const li of root.querySelectorAll('li')){
  const list=li.parentElement
  li.style.listStyle='none'
  li.prepend(document.createTextNode(list.tagName==='OL'?((list.start||1)+[...list.children].indexOf(li))+'. ':'• '))
 }
 const imageNodes=[...root.querySelectorAll('img')]
 const queue=[...new Set(imageNodes.map(el=>el.getAttribute('src')))]
 async function prepare(){
  while(queue.length){
   const src=queue.shift()
   const {blob}=await imageAsPNG(src)
   const url=URL.createObjectURL(blob)
   images.set(src,{url})
  }
 }
 try{
  await Promise.all(Array.from({length:Math.min(queue.length,4)},prepare))
  for(const el of imageNodes){
   const entry=images.get(el.getAttribute('src'))
   el.src=entry.url;el.pdfEntry=entry
  }
  document.body.append(root)
  await Promise.all(imageNodes.map(el=>el.decode()))
  await document.fonts.ready
  const bounds=root.getBoundingClientRect(),slices=pageSlices(root,1000)
  const pages=slices.map(()=>doc.addPage([595.28,841.89]))
  function locationOf(rect){
   const top=rect.top-bounds.top,center=top+rect.height/2
   let lo=0,hi=slices.length-1
   while(lo<hi){const m=(lo+hi+1)>>1;if(slices[m][0]<=center)lo=m;else hi=m-1}
   return {page:pages[lo],x:36+(rect.left-bounds.left)*scale,y:805-(top-slices[lo][0])*scale,width:rect.width*scale,height:rect.height*scale}
  }
  for(const el of root.querySelectorAll('td,th,.core')){
   const rect=el.getBoundingClientRect()
   for(const [i,[y,h]] of slices.entries()){
    const top=Math.max(0,rect.top-bounds.top-y),bottom=Math.min(h,rect.bottom-bounds.top-y)
    if(bottom<=top)continue
    pages[i].drawRectangle({x:36+(rect.left-bounds.left)*scale,y:805-bottom*scale,width:rect.width*scale,height:(bottom-top)*scale,
     color:el.tagName==='TD'?PDFLib.rgb(1,1,1):PDFLib.rgb(.91,.96,.94),borderWidth:.55,borderColor:PDFLib.rgb(.68,.77,.73)})
   }
  }
  for(const el of imageNodes){
   const {page,x,y,width,height}=locationOf(el.getBoundingClientRect())
   if(!el.pdfEntry.image){
    const c=document.createElement('canvas')
    c.width=el.naturalWidth;c.height=el.naturalHeight
    const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(el,0,0)
    const jpg=await new Promise(r=>c.toBlob(r,'image/jpeg',.95))
    el.pdfEntry.image=await doc.embedJpg(await jpg.arrayBuffer())
   }
   page.drawImage(el.pdfEntry.image,{x,y:y-height,width,height})
  }
  for(const math of root.querySelectorAll('math')){
   const {page,x,y,width,height}=locationOf(math.getBoundingClientRect())
   const label=math.getAttribute('aria-label')||math.textContent,style=getComputedStyle(math)
   let hidden=false
   try{
    const picture=await mathPicture(doc,math)
    page.drawImage(picture.image,{x:x-scale*2,y:y-(picture.h-3)*scale,width:picture.w*scale,height:picture.h*scale})
    hidden=true
   }catch{ /* Restrictive browsers still receive the linear equation. */ }
   const size=Math.min(height,parseFloat(style.fontSize)*scale)
   fonts.text(page,label,style,x,y-height/2-size*.34,width,size,hidden)
  }
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  let count=0
  while(walker.nextNode()){
   const n=walker.currentNode
   if(!n.data.trim()||n.parentElement.closest("math"))continue
   const style=getComputedStyle(n.parentElement),size=parseFloat(style.fontSize)*scale
   for(const {str,r} of textLines(n)){
    const {page,x,y,width,height}=locationOf(r)
    const line=style.whiteSpace.startsWith('pre')?str.replace(/[\r\n]/g,''):str.replace(/[ \t\r\n]+/g,' ')
    if(line)fonts.text(page,line,style,x,y-height/2-size*.34,width,size)
   }
   if(++count%120===0){status.textContent='正在排版 '+pages.length+' 页…';await new Promise(r=>setTimeout(r,0))}
  }
  for(const [i,page] of pages.entries())page.drawText((i+1)+' / '+pages.length,{x:275,y:18,size:9})
  fonts.finish()
  downloadBlob(new Blob([await doc.save()],{type:'application/pdf'}),exportName(a.title)+'.pdf')
 }finally{root.remove();for(const {url} of images.values())URL.revokeObjectURL(url)}
}
