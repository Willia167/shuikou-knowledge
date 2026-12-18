function visits(){
  try {
    const list=JSON.parse(localStorage.getItem('sekl.visits.'+user.id))
    if(Array.isArray(list))return list.filter(x=>typeof x?.id==='string'&&Number.isFinite(x.time)&&x.time>0&&x.time<=Date.now())
  }catch{}
  return []
}
function recordVisit(id){
  try {
    const list=[{id,time:Date.now()},...visits().filter(x=>x.id!==id)]
    localStorage.setItem('sekl.visits.'+user.id,JSON.stringify(list.slice(0,12)))
  }catch{}
}
function home(){
  const courses=S.articles.filter(a=>!a.deleted_at&&a.status==='published')
  const rows=visits().map(v=>({...v,course:courses.find(a=>a.id===v.id)})).filter(v=>v.course).slice(0,4)
  return `<div class="overview">
    <div class="sekl-small">ShuikouEkl</div>
    <svg class="mountain" aria-hidden="true" viewBox="0 0 112 46"><path d="M3 30L26 12L35 19L54 3L86 30M64 11L74 6L107 30M8 34Q20 30 41 34T84 34L102 32M24 39Q40 38 52 40T89 39M40 44H62"/></svg>
    <div class="hello">周${'日一二三四五六'[new Date().getDay()]}快乐 🎉<span>今天想学些什么？</span></div>
    <form id="find-course" role="search">${navIcon('search')}<input type="search" aria-label="搜索课程" placeholder="搜索课程、设备或检修工艺" autocomplete="off"><kbd>Ctrl K</kbd><button aria-label="搜索">${navIcon('arrow')}</button></form>
    <div class="recent-head"><h2>最近学习</h2><button data-view="library">全部课程 ${navIcon('arrow')}</button></div>
    ${rows.map(({course,time})=>`<button class="visit" data-read="${esc(course.id)}">${navIcon('file')}<span>${esc(course.title)}</span><time>${Date.now()-time<60000?'刚刚':new Date(time).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'})}</time></button>`).join('')||'<button class="visit" data-view="library">'+navIcon('library')+'从全部课程开始</button>'}
    <h1>穷理于物，践知于行。</h1>
  </div>`
}
function bindOverview(){
  const fold=$('#fold')
  fold.onclick=()=>fold.setAttribute('aria-expanded',String(!$('.app').classList.toggle('folded')))
  const layout=$('#layout-switch')
  if(layout)layout.onclick=()=>layout.setAttribute('aria-pressed',String($('.more-grid').classList.toggle('as-list')))
  const form=$('#find-course')
  if(!form)return
  $$('.overview [data-view="library"]').forEach(b=>b.onclick=()=>{
    if(saving||dirty)return
    S.search=''
    S.category='all'
    S.status='published'
    go('library')
  })
  form.onsubmit=e=>{
    e.preventDefault()
    if(saving||dirty)return
    S.search=form.querySelector('input').value.trim()
    S.status=S.category='all'
    go('library')
  }
  $$('.visit[data-read]').forEach(b=>b.onclick=()=>openArticle(b.dataset.read))
}
document.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='k'||document.querySelector('dialog[open]'))return
  const field=$('#find-course input')||$('#search')
  if(field){e.preventDefault();field.focus();field.select()}
})

function tileIcon(key){
  const drawings={
    assets:'<rect x="11" y="3" width="17" height="24" rx="4" fill="#efb558" transform="rotate(15 19 15)"/><g transform="rotate(-6 13 19)"><path fill="#ffe47b" d="M2 10Q2 6 6 6H15L24 15V26Q24 30 20 30H6Q2 30 2 26Z"/><path fill="#fff8cf" d="M15 6V12Q15 15 18 15H24Z"/></g>',
    sections:'<path fill="#4da9f4" d="M2 10Q2 5 7 5H12L16 8H25Q30 8 30 13V21H2Z"/><rect x="2" y="13" width="28" height="16" rx="5" fill="#86cef4"/>',
    versions:'<circle cx="16" cy="16" r="14.5" fill="#804ed1"/><path d="M16 8V17L12 21" fill="none" stroke="white" stroke-linecap="round" stroke-width="2.6"/>',
    annotations:'<rect x="9" y="2" width="20" height="24" rx="5" fill="#439de2" transform="rotate(7 19 14)"/><g transform="rotate(-8 13 18)"><rect x="2" y="8" width="22" height="22" rx="5" fill="#82d1ed"/><path d="M8 15H18M8 20H14" stroke="white" stroke-width="2.4" stroke-linecap="round"/></g>',
    archives:'<rect x="4" y="9" width="24" height="19" rx="5" fill="#83d3c0"/><rect x="2" y="4" width="28" height="8" rx="3" fill="#43ae9b"/><rect x="11" y="15" width="10" height="3" rx="1.5" fill="white"/>'
  }
  return '<svg aria-hidden="true" viewBox="0 0 32 32">'+drawings[key]+'</svg>'
}
function more(){
  const links=[['assets','资料空间'],['sections','目录'],['annotations','标注'],['versions','版本'],['archives','归档']]
  return '<div class="more-page"><div class="more-bar"><button id="layout-switch" aria-label="切换列表布局" aria-pressed="false">'+navIcon('lines')+'</button><details><summary aria-label="账户设置">'+navIcon('gear')+'</summary><button id="mobile-logout">'+navIcon('logout')+'退出登录</button></details></div><div class="more-grid">'+links.map(([key,title])=>'<button data-view="'+key+'">'+title+tileIcon(key)+'</button>').join('')+'</div><form id="find-course" role="search">'+navIcon('search')+'<input type="search" aria-label="搜索课程" placeholder="搜索" enterkeyhint="search"></form></div>'
}
