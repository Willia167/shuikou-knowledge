function versions(){
 return '<div class="head vh-head"><div><h1>历史版本</h1></div>'+
 '<div class="vh-toggle"><button data-bin="0" aria-pressed="true">全部课程</button><button data-bin="1" aria-pressed="false">已删除</button></div></div>'+
 '<div class="vh-filter"><input type="search" id="vh-query" placeholder="搜索课程名称" aria-label="搜索课程名称"><span id="vh-total" role="status"></span></div>'+
 '<div id="vlist">正在读取版本目录…</div>'
}

function versionTime(date){
 return new Date(date).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
}

function versionCard(a,rows,bin){
 const state=a.deleted_at?'回收站':({draft:'草稿',published:'已发布',archived:'已归档'})[a.status]
 const current=a.id===S.versionArticle
 const latest=rows.at(-1)
 return '<section class="vh-card'+(current?' vh-focus':'')+'" data-course="'+a.id+'">'+
 '<div class="vh-title"><span class="vh-symbol">'+navIcon('versions')+'</span><div><h2>'+esc(a.title)+'</h2>'+
 '<div class="vh-meta">'+state+' · '+rows.length+' 个版本'+(latest?' · 最近保存于 '+versionTime(latest.changed_at):'')+'</div></div></div>'+
 '<div class="vh-list">'+(rows.map(v=>'<button data-vprev="'+v.id+'" title="'+versionTime(v.changed_at)+'">版本 '+v.version_number+'</button>').join('')||'<span class="muted small">暂无历史版本</span>')+'</div>'+
 (rows.length?'<div class="vh-actions">'+(bin?'<button data-op="undo">全部还原</button>':'')+
 '<button class="vh-danger" data-op="'+(bin?'purge':'remove')+'">'+courseIcon('trash')+(bin?'永久删除全部':'删除全部版本')+'</button></div>':'')+'</section>'
}

async function loadVersions(){
 const list=$('#vlist'),search=$('#vh-query'),total=$('#vh-total')
 if(!list)return
 let bin=false,busy=false,sequence=0
 S.versions=[]
 function render(){
  if(menu.matches(":popover-open"))menu.hidePopover()
  const rows=S.versions.filter(v=>Boolean(v.removed_at)===bin)
  const groups=new Map()
  for(const v of rows){
   if(!groups.has(v.entity_id))groups.set(v.entity_id,[])
   groups.get(v.entity_id).push(v)
  }
  const q=search.value.trim().toLowerCase()
  const courses=S.articles.filter(a=>(!bin||groups.has(a.id))&&a.title.toLowerCase().includes(q))
   .sort((a,b)=>Number(b.id===S.versionArticle)-Number(a.id===S.versionArticle))
  const count=courses.reduce((sum,a)=>sum+(groups.get(a.id)?.length||0),0)
  total.textContent=courses.length+' 门课程 · '+count+' 个版本'
  list.innerHTML=courses.map(a=>versionCard(a,groups.get(a.id)||[],bin)).join('')||
    '<div class="empty">'+(q?'未找到匹配的课程':bin?'没有已删除的版本':'暂无课程')+'</div>'
 }
 async function refresh(){
  const rows=[]
  for(let i=0;;i+=500){
   const {data,error}=await db.from('kb_content_versions').select('id,entity_id,version_number,changed_at,removed_at')
    .eq('entity_type','article').order('id').range(i,i+499)
   if(error)throw error
   if(!list.isConnected)return
   rows.push(...data)
   if(data.length<500)break
  }
  S.versions=rows.sort((a,b)=>a.version_number-b.version_number)
  render()
 }
 async function change(a,targets,operation){
  if(busy||!targets.length)return
  const purge=operation==='purge',undo=operation==='undo'
  const label=targets.length===1?'版本 '+targets[0].version_number:'所选的 '+targets.length+' 个版本'
  const verb=purge?'永久删除':undo?'还原':'移至已删除'
  if(!confirm('「'+a.title+'」'+label+'，确认'+verb+'？\n'+(purge?'此操作无法撤销。':undo?'仅还原历史记录，不替换当前正文。':'可在“已删除”中还原。')+'\n当前课程和图片将保留。'))return
  if(purge&&targets.length>1&&!confirm('最后确认：永久删除「'+a.title+'」的 '+targets.length+' 个已删除版本？'))return
  busy=true
  try{
   const {data,error}=await db.rpc('kb_manage_history',{course:a.id,ids:targets.map(v=>v.id),operation})
   if(error)throw error
   if(Number(data)!==targets.length)throw Error('版本已变化，请刷新核对')
   if(!list.isConnected)return
   $('#modal-root').innerHTML=''
   const selected=new Set(targets.map(v=>v.id))
   if(purge)S.versions=S.versions.filter(v=>!selected.has(v.id))
   else for(const v of targets)v.removed_at=undo?null:new Date().toISOString()
   render();toast('已'+verb+' · '+targets.length+' 个版本')
  }catch(e){toast('请刷新核对版本状态：'+e.message)}
  finally{busy=false}
 }
 async function preview(a,v){
  const ticket=++sequence
  showModal('<p role="status">正在读取版本 '+v.version_number+'…</p>')
  const panel=$('#mb')
  let snap
  try{snap=await fetchSnapshot(v.id,a.id)}catch(e){toast('读取失败：'+e.message)}
  if(!panel.isConnected||!list.isConnected||ticket!==sequence)return
  if(!snap){panel.querySelector('p').textContent='读取失败，请关闭后重试';return}
  const disabled=bin||a.deleted_at
  showModal('<div class="vh-meta">版本 '+v.version_number+' · '+versionTime(v.changed_at)+'</div><h2>'+esc(snap.title)+'</h2>'+
   '<div class="vh-buttons">'+(!disabled?'<button class="btn" data-vrestore>恢复此版本</button>':'')+
   (bin?'<button class="btn soft" data-op="undo">还原版本</button>':'')+
   '<button class="btn soft vh-danger" data-op="'+(bin?'purge':'remove')+'">'+(bin?'永久删除':'删除此版本')+'</button></div>'+
   core(snap)+'<div class="markdown">'+(snap.content_blocks?.length?structured(snap):md(snap.body_md))+'</div>')
  const dialog=$('#mb .modal')
  dialog.classList.add('vh-preview')
  const close=document.createElement('button')
  close.className='vh-close';close.setAttribute('aria-label','关闭版本预览');close.innerHTML=courseIcon('close')
  close.onclick=()=>$('#mc').click();dialog.prepend(close);close.focus({preventScroll:true})
  dialog.onkeydown=e=>{if(e.key==='Escape')close.click()}
  dialog.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>change(a,[v],b.dataset.op))
  const restore=dialog.querySelector('[data-vrestore]')
  if(restore)restore.onclick=async()=>{
   if(busy)return
   busy=true;dialog.inert=true
   try{await restoreVersion(v.id,a.id,dialog)}
   catch(e){toast('恢复失败：'+e.message)}
   finally{dialog.inert=false;busy=false}
  }
 }
 search.oninput=render
 $$('.vh-toggle button').forEach(b=>b.onclick=()=>{
  if(busy)return
  bin=b.dataset.bin==='1'
  $$('.vh-toggle button').forEach(x=>x.setAttribute('aria-pressed',String(b===x)))
  render()
 })
 const menu=document.createElement('div')
 menu.className='version-menu'
 menu.setAttribute('popover','auto')
 list.after(menu)
 function options(button,x,y){
  const row=S.versions.find(v=>v.id===button.dataset.vprev)
  const course=S.articles.find(a=>a.id===row?.entity_id)
  if(!course||busy||!button.isConnected)return
  menu.innerHTML='<strong>版本 '+row.version_number+'</strong><time>'+versionTime(row.changed_at)+'</time><button>'+courseIcon('trash')+(bin?'永久删除':'删除')+'</button>'
  const action=menu.querySelector('button')
  action.onclick=()=>{
   menu.hidePopover()
   change(course,[row],bin?'purge':'remove')
  }
  menu.showPopover()
  const r=button.getBoundingClientRect()
  menu.style.left=Math.max(8,Math.min(x||r.left,innerWidth-menu.offsetWidth-10))+'px'
  menu.style.top=Math.max(8,Math.min(y||r.bottom,innerHeight-menu.offsetHeight-10))+'px'
  action.focus({preventScroll:true})
 }
 list.oncontextmenu=e=>{
  const b=e.target.closest('[data-vprev]')
  if(!b)return
  e.preventDefault()
  clearTimeout(hold)
  options(b,e.clientX,e.clientY)
 }
 let hold,held
 list.onpointerdown=e=>{
  clearTimeout(hold)
  held=null
  const b=e.target.closest('[data-vprev]')
  if(b&&e.pointerType==='touch')hold=setTimeout(()=>{
    held=b
    options(b,e.clientX,e.clientY)
  },520)
 }
 list.onpointerup=list.onpointercancel=list.onpointerleave=()=>clearTimeout(hold)
 list.onclick=e=>{
  if(held&&e.target.closest("[data-vprev]")===held){held=null;return}
  const card=e.target.closest('[data-course]'),b=e.target.closest('button')
  if(!card||!b||busy)return
  const a=S.articles.find(x=>x.id===card.dataset.course)
  const rows=S.versions.filter(v=>v.entity_id===a.id&&Boolean(v.removed_at)===bin)
  if(b.dataset.vprev)preview(a,rows.find(v=>v.id===b.dataset.vprev))
  else if(b.dataset.op)change(a,rows,b.dataset.op)
 }
 try{await refresh()}catch(e){list.textContent='无法读取版本目录：'+e.message}
}
