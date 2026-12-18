async function checkedZip(file){
 await requireParser('JSZip')
 const zip=await JSZip.loadAsync(file)
 const entries=Object.values(zip.files)
 if(entries.length>2000||entries.reduce((sum,e)=>sum+(e._data?.uncompressedSize||0),0)>120*1024*1024)
  throw Error('压缩包解压后超过 120 MiB 或文件数超过 2000')
 return zip
}
// Flatten common Office Math expressions to editable Unicode before Mammoth skips them.
function officeFormula(n){
 if(!n)return ''
 const part=k=>officeFormula([...n.children].find(x=>x.localName===k))
 switch(n.localName){
 case 't':return n.textContent
 case 'f':return '('+part('num')+')/('+part('den')+')'
 case 'sSup':return part('e')+'^('+part('sup')+')'
 case 'sSub':return part('e')+'_('+part('sub')+')'
 case 'sSubSup':return part('e')+'_('+part('sub')+')^('+part('sup')+')'
 case 'rad':return (part('deg')?'root['+part('deg')+']':'√')+'('+part('e')+')'
 case 'd':return '('+part('e')+')'
 default:return [...n.children].map(officeFormula).join('')
 }
}
async function prepareWord(file){
 const z=await checkedZip(file),xml=new DOMParser()
 const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
 const read=async name=>xml.parseFromString(await z.file(name).async('string'),'application/xml')
 if(!z.file('word/document.xml'))throw Error('未找到 Word 正文')
 const doc=await read('word/document.xml'),styles=[]
 if(doc.querySelector('parsererror'))throw Error('Word 正文 XML 损坏')
 if(z.file('word/styles.xml')){
  const sheet=await read('word/styles.xml')
  const attr=(n,k)=>n.getElementsByTagNameNS(w,k)[0]?.getAttributeNS(w,'val')
  const index=new Map([...sheet.getElementsByTagNameNS(w,'style')].map(s=>[s.getAttributeNS(w,'styleId'),s]))
  for(const node of index.values()){
   const name=attr(node,'name')
   if(!name||/['\r\n]/.test(name)||node.getAttributeNS(w,'type')!=='paragraph')continue
   let cur=node
   for(let depth=0;cur&&depth<10;depth++){
    const lev=attr(cur,'outlineLvl')
    const number=lev==null?Number(attr(cur,'name')?.match(/(?:heading|标题)\s*([1-6])$/i)?.[1]):Number(lev)+1
    if(number>=1&&number<=6){styles.push("p[style-name='"+name+"'] => h"+number+':fresh');break}
    cur=index.get(attr(cur,'basedOn'))
   }
  }
 }
 const equations=[...doc.getElementsByTagNameNS('*','oMath')]
 for(const eq of equations){
  const r=doc.createElementNS(w,'w:r'),t=doc.createElementNS(w,'w:t')
  t.textContent=officeFormula(eq)||eq.textContent
  r.append(t);eq.replaceWith(r)
 }
 for(const p of [...doc.getElementsByTagNameNS('*','oMathPara')])p.replaceWith(...p.childNodes)
 if(equations.length)z.file('word/document.xml',new XMLSerializer().serializeToString(doc))
 return {buffer:equations.length?await z.generateAsync({type:'arraybuffer'}):await file.arrayBuffer(),styles}
}
function tableGrid(table){
 const grid=[]
 for(const [y,row] of [...table.rows].entries()){
  const line=grid[y]??=[];let x=0
  for(const cell of row.cells){
   while(line[x])x++
   const span=Math.min(cell.colSpan,100)
   const height=Math.min(cell.rowSpan||table.rows.length-y,table.rows.length-y)
   for(let j=0;j<height;j++){
    const dest=grid[y+j]??=[]
    dest[x]={cell,span,merge:j?'continue':height>1?'restart':''}
    for(let k=1;k<span;k++)dest[x+k]=true
   }
   x+=span
  }
 }
 return grid
}
// Find whitespace between lines. Keep a heading with its following line.
function pageSlices(root,height){
 const top=root.getBoundingClientRect().top,protectedRanges=[]
 function protect(rect,extra=0){
  if(rect.height&&rect.height+extra<height)
   protectedRanges.push([Math.floor(rect.top-top)-1,Math.ceil(rect.bottom-top)+extra])
 }
 for(const el of root.querySelectorAll('img,tr,h1,h2,h3,h4,h5,h6')){
  const heading=/^H\d$/.test(el.tagName)
  protect(el.getBoundingClientRect(),heading?52:0)
 }
 const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),range=document.createRange()
 while(walk.nextNode()){
  range.selectNodeContents(walk.currentNode)
  for(const rect of range.getClientRects())protect(rect)
 }
 const pages=[]
 for(let y=0;y<root.scrollHeight;){
  let end=Math.min(y+height,root.scrollHeight)
  if(end<root.scrollHeight){
   let last
   do{
    last=end
    for(const [a,b] of protectedRanges)if(a<end&&b>end&&a>y+8)end=a
   }while(last!==end)
  }
  pages.push([y,end-y]);y=end
 }
 return pages
}
async function directPDF(a,status){
 await Promise.all([requireParser('PDFLib'),requireParser('html2canvas')])
 const doc=await PDFLib.PDFDocument.create(),root=courseExportHTML(a)
 doc.setTitle(a.title)
 root.className='pdf-course'
 for(const img of root.querySelectorAll('img')){
  const png=await imageAsPNG(img.getAttribute('src'))
  img.src=await blobDataURL(png.blob)
 }
 document.body.append(root)
 try{
  await Promise.all([...root.querySelectorAll('img')].map(i=>i.decode()))
  await document.fonts.ready
  const slices=pageSlices(root,1000)
  for(const [i,[y,h]] of slices.entries()){
   status.textContent='生成 PDF · '+(i+1)+' / '+slices.length
   const canvas=await html2canvas(root,{width:720,height:h,y,scale:1.8,backgroundColor:'#fff',logging:false,
    ignoreElements:e=>e.id==='root'||e.id==='modal-root'||e.id==='login'})
   const bytes=await (await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.96))).arrayBuffer()
   const page=doc.addPage([595.28,841.89]),img=await doc.embedJpg(bytes)
   page.drawImage(img,{x:36,y:805-h*523/720,width:523,height:h*523/720})
   page.drawText((i+1)+' / '+slices.length,{x:270,y:18,size:9})
   canvas.width=canvas.height=0
  }
  downloadBlob(new Blob([await doc.save()],{type:'application/pdf'}),exportName(a.title)+'.pdf')
 }finally{root.remove()}
}
