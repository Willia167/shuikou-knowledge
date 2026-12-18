async function checkedZip(file){
 await requireParser('JSZip')
 const zip=await JSZip.loadAsync(file)
 const entries=Object.values(zip.files)
 if(entries.length>2000||entries.reduce((sum,e)=>sum+(e._data?.uncompressedSize||0),0)>120*1024*1024)
  throw Error('压缩包解压后超过 120 MiB 或文件数超过 2000')
 return zip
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
 const layout=wordLayout(doc,w)
 if(layout.markers.size)z.file('word/document.xml',new XMLSerializer().serializeToString(doc))
 return {buffer:layout.markers.size?await z.generateAsync({type:'arraybuffer'}):await file.arrayBuffer(),styles,layout}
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
 for(const el of root.querySelectorAll('math,img,tr,h1,h2,h3,h4,h5,h6')){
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
