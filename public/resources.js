// Files never share an object key with editable content or version snapshots.
const ORIGINALS = 'kb-course-originals'
const originalTypes = {
 md:'text/markdown',zip:'application/zip',
 docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
}
function fileKey(name){
 const ext=name.split('.').pop().toLowerCase()
 const key=btoa(String.fromCharCode(...new TextEncoder().encode(name)))
 return key.replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')+'.'+ext
}
function fileLabel(key){
 try{return new TextDecoder().decode(Uint8Array.from(atob(key.split('.')[0].replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)))}
 catch{return key}
}
async function storeOriginal(id,file){
 const key=user.id+'/'+id+'/'+fileKey(file.name)
 const type=originalTypes[file.name.split('.').pop().toLowerCase()]
 const {error}=await db.storage.from(ORIGINALS).upload(key,file.slice(0,file.size,type),{contentType:type,upsert:false})
 if(error)throw error
}
async function openOriginals(id){
 const prefix=user.id+'/'+id,store=db.storage.from(ORIGINALS)
 showModal('<h2>导入原件</h2><div id="files-list">读取中…</div>')
 const list=$('#files-list')
 try{
  const {data,error}=await store.list(prefix)
  if(error)throw error
  if(!list.isConnected)return
  list.textContent=data.length?'':'没有保留原件。导入时可以选择保存。'
  for(const f of data){
   const name=fileLabel(f.name),key=prefix+'/'+f.name
   const item=document.createElement('section')
   item.innerHTML='<h3>'+esc(name)+'</h3><p class="small muted">'+
    esc((f.metadata?.size||0).toLocaleString())+' 字节 · '+esc(new Date(f.created_at).toLocaleString())+
    '</p><div class="actions"><button class="btn">下载原件</button><button class="btn soft danger-text">删除原件</button></div>'
   list.append(item)
   const [get,remove]=item.querySelectorAll('button')
   get.onclick=async()=>{
    get.disabled=true
    try{const {data,error}=await store.download(key);if(error)throw error;downloadBlob(data,name)}
    catch(e){toast('下载失败：'+e.message)}finally{get.disabled=false}
   }
   remove.onclick=async()=>{
    if(!confirm('永久删除原始文件「'+name+'」？仅删除本课副本，不影响课程正文及历史记录。'))return
    remove.disabled=true
    try{const {error}=await store.remove([key]);if(error)throw error;if(list.isConnected)await openOriginals(id)}
    catch(e){toast('删除失败：'+e.message)}finally{remove.disabled=false}
   }
  }
 }catch(e){list.textContent='读取失败：'+e.message}
}
const privateRef=/\/__kb\/images\/[a-f0-9-]{36}\.(?:png|jpeg|webp)/g
function imageKey(ref){return user.id+'/courses/'+ref.split('/').pop()}
async function privateData(ref){
 const {data,error}=await db.storage.from(BUCKET).download(imageKey(ref))
 if(error)throw Error('私有图片读取失败：'+error.message)
 return blobDataURL(data)
}
// No signed URL is persisted or exported. Download a fresh authenticated copy per read.
async function resolvePrivateImages(root){
 if(!root)return
 const pending=new Map()
 for(const img of root.querySelectorAll('img[data-private-src]')){
  const ref=img.dataset.privateSrc
  if(!pending.has(ref))pending.set(ref,privateData(ref))
  pending.get(ref).then(src=>{if(img.isConnected)img.src=src}).catch(()=>{
   img.alt='图片读取失败，点击重试'
   img.addEventListener('click',async e=>{
    e.stopImmediatePropagation();e.preventDefault()
    try{img.src=await privateData(ref)}catch(err){toast(err.message)}
   },{capture:true,once:true})
  })
 }
}
function privateMarkup(html){
 return html.replace(/(<img\b[^>]*?\s)src="(\/__kb\/images\/[a-f0-9-]{36}\.(?:png|jpeg|webp))"/gi,'$1data-private-src="$2"')
}
async function portableCourse(a){
 let json=JSON.stringify(a)
 const refs=[...new Set(json.match(privateRef)||[])]
 for(let i=0;i<refs.length;i+=4){
  const group=refs.slice(i,i+4),values=await Promise.all(group.map(privateData))
  group.forEach((ref,j)=>{json=json.replaceAll(ref,values[j])})
 }
 return JSON.parse(json)
}
async function externalizeImages(row,previous){
 const existing=JSON.stringify(previous||[])
 const blocks=structuredClone(row.content_blocks)
 const refs=new Map()
 for(const chapter of blocks)for(const section of chapter.sections||[]){
  let s=section.content||''
  for(const m of s.matchAll(/(?:!\[[^\]]*\]\(|<img\b[^>]*?\bsrc=["'])(data:image\/(png|jpeg|webp);base64,[\w+/=]+)/gi)){
   const [src,ext]=[m[1],m[2].toLowerCase()]
   if(existing.includes(src))continue
   if(!refs.has(src)){
    const binary=atob(src.split(',')[1])
    if(binary.length>10485760)throw Error('单张图片超过 10 MiB，请压缩后重试')
    const blob=new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))],{type:'image/'+ext})
    const ref='/__kb/images/'+crypto.randomUUID()+'.'+ext
    const {error}=await db.storage.from(BUCKET).upload(imageKey(ref),blob,{upsert:false,contentType:blob.type})
    if(error)throw Error('图片保存失败：'+error.message)
    refs.set(src,ref)
   }
   s=s.replaceAll(src,refs.get(src))
  }
  section.content=s
 }
 if(refs.size){row.content_blocks=blocks;row.body_md=serializeBlocks(blocks)}
}
async function commitImport(rows,ds){
 // Preassign IDs so a lost response can be distinguished from a rejected write.
 for(const row of rows)await externalizeImages(row)
 let problem
 try{const result=await db.from('kb_articles').insert(rows);problem=result.error}
 catch(e){problem=e}
 if(problem){
  const seen=[]
  for(const row of rows){
   const {data,error}=await db.from('kb_articles').select('id').eq('id',row.id).maybeSingle()
   if(error)throw Error('写入结果未知，请刷新后核对，勿重复提交。'+error.message)
   if(data)seen.push(row.title)
  }
  if(seen.length!==rows.length)throw Error('已写入 '+seen.length+'/'+rows.length+' 篇。'+seen.join('、')+'。请刷新核对。'+problem.message)
 }
 const failed=[]
 for(const [i,row] of rows.entries()){
  if(!ds[i].keep)continue
  try{await storeOriginal(row.id,ds[i].file)}
  catch(e){failed.push(row.title+'：'+e.message)}
 }
 return failed
}
