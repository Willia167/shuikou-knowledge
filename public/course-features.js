// Personal course workspace. Only IDs and scroll positions are stored in sessionStorage.
let courseTabs=[], tabStoreKey='', tabScrollSaveAt=0;
function courseIcon(name){
 const d={share:'<path d="M12 16V3m-5 5 5-5 5 5M5 12v8h14v-8"/>',trash:'<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',plus:'<path d="M12 5v14M5 12h14"/>',close:'<path d="m7 7 10 10M17 7 7 17"/>',back:'<path d="m14 6-6 6 6 6"/>'};
 return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(d[name]||'')+'</svg>';
}
function ratingStars(a){
 const value=Number(a.rating)||0;
 return '<div class="rating-stars" data-rating-group="'+esc(a.id)+'" data-rating-current="'+value+'" role="group" aria-label="课程评分，'+(value?value+'星':'未评分')+'">'+
 [1,2,3,4,5].map(n=>'<button type="button" class="rating-star'+(n<=value?' filled':'')+'" data-rating-value="'+n+'" data-id="'+esc(a.id)+'" aria-label="评为'+n+'星" aria-pressed="'+(n===value)+'" title="'+n+'星'+(n===value?'（再点清除）':'')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.7 2.8 5.9 6.5.9-4.7 4.6 1.1 6.5-5.7-3.1-5.7 3.1 1.1-6.5-4.7-4.6 6.5-.9z"/></svg></button>').join('')+'</div>';
}
const ratingBusy=new Set();
async function setCourseRating(id,n){
 if(ratingBusy.has(id))return;
 const a=S.articles.find(x=>x.id===id);if(!a||a.deleted_at)return;
 const value=Number(a.rating)===n?null:n;
 ratingBusy.add(id);
 try{
  const {data,error}=await db.from('kb_articles').update({rating:value}).eq('id',id).eq('updated_at',a.updated_at).is('deleted_at',null).select('rating,updated_at').maybeSingle();
  if(error)throw error;
  if(!data)throw Error('课程已在其他页面修改，请刷新后重试');
  Object.assign(a,data);
  if(S.activeArticle?.id===id)Object.assign(S.activeArticle,data);
  $$('[data-rating-group]').filter(g=>g.dataset.ratingGroup===id).forEach(g=>{
   g.outerHTML=ratingStars(a);
  });
  bindRatings();
  toast(value?'已评为 '+value+' 星':'已清除评分');
 }catch(e){toast('评分失败：'+e.message)}finally{ratingBusy.delete(id)}
}
function bindRatings(){
 $$('[data-rating-group]').forEach(g=>{
  const buttons=[...g.querySelectorAll('[data-rating-value]')];
  const paint=n=>buttons.forEach(b=>b.classList.toggle('preview',Number(b.dataset.ratingValue)<=n));
  g.onpointerleave=()=>{g.classList.remove('previewing');paint(0)};
  buttons.forEach(b=>{
   b.onpointerenter=e=>{if(e.pointerType!=='touch'){g.classList.add('previewing');paint(+b.dataset.ratingValue)}};
   b.onclick=e=>{e.stopPropagation();setCourseRating(b.dataset.id,+b.dataset.ratingValue)};
  });
 });
}
function persistCourseTabs(){
 try{if(tabStoreKey)sessionStorage.setItem(tabStoreKey,JSON.stringify(courseTabs))}catch{}
}
function restoreCourseTabs(){
 tabStoreKey='kb-tabs-v1:'+user.id;
 try{const a=JSON.parse(sessionStorage.getItem(tabStoreKey)||'[]');courseTabs=Array.isArray(a)?a.filter(t=>t&&typeof t.id==='string'&&S.articles.some(x=>x.id===t.id&&!x.deleted_at&&x.status!=='archived')).slice(0,30).map(t=>({id:t.id,scroll:Math.max(0,Number(t.scroll)||0)})):[]}catch{courseTabs=[]}
 persistCourseTabs();
}
function trackCourseTab(a){
 if(!a?.id||a.deleted_at||a.status==='archived')return;
 if(!courseTabs.some(t=>t.id===a.id)){if(courseTabs.length>=30){const old=courseTabs.shift();toast('标签已达30个，已关闭最早打开的标签')}courseTabs.push({id:a.id,scroll:0});persistCourseTabs()}
}
function savedCourseScroll(id){return courseTabs.find(t=>t.id===id)?.scroll||0}
function saveCourseScroll(id,scroll){
 const t=courseTabs.find(x=>x.id===id);if(!t)return;
 t.scroll=Math.max(0,scroll||0);
 // Avoid frequent synchronous storage writes; pagehide flushes the latest position.
 if(Date.now()-tabScrollSaveAt>750){tabScrollSaveAt=Date.now();persistCourseTabs()}
}
window.addEventListener('pagehide',persistCourseTabs);
function forgetCourseTab(id){courseTabs=courseTabs.filter(t=>t.id!==id);persistCourseTabs()}
async function switchCourseTab(id){
 if(saving)return;
 if(S.view==='article'&&S.activeArticle?.id===id)return;
 if(dirty&&!confirm('还有未保存的修改，确定离开？'))return;
 dirty=false;
 await openArticle(id);
}
async function closeCourseTab(id){
 if(saving)return;
 const current=(S.view==='article'&&S.activeArticle?.id===id)||(S.view==='editor'&&S.editing?.id===id);
 if(current&&dirty&&!confirm('还有未保存的修改，确定关闭标签？'))return;
 const i=courseTabs.findIndex(t=>t.id===id);if(i<0)return;
 if(current)dirty=false;
 forgetCourseTab(id);
 if(current){
  const next=courseTabs[Math.min(i,courseTabs.length-1)];
  if(next)await openArticle(next.id);
  else await go('library');
 }else{const y=window.scrollY;renderApp();window.scrollTo(0,y)}
}
function renderLearningDock(){
 const root=$('#learning-dock');if(!root)return;
 const a=S.view==='article'?S.activeArticle:null;
 const current=S.view==='article'?a?.id:S.view==='editor'?S.editing?.id:null;
 const tabs=courseTabs.map(t=>{const item=S.articles.find(a=>a.id===t.id)||(S.activeArticle?.id===t.id?S.activeArticle:null);if(!item)return '';
  return '<div class="course-tab'+(current===t.id?' selected':'')+'"><button class="tab-select" data-course-tab="'+esc(t.id)+'" aria-current="'+(current===t.id?'page':'false')+'" title="'+esc(item.title)+'">'+esc(item.title)+'</button><button class="tab-close" data-close-tab="'+esc(t.id)+'" aria-label="关闭 '+esc(item.title)+'">'+courseIcon('close')+'</button></div>'}).join('');
 let bar=tabs?'<div class="course-tabline"><div class="course-tabs" aria-label="已打开的课程">'+tabs+'</div><button class="tabs-add" data-view="library" title="打开另一门课程" aria-label="打开另一门课程">'+courseIcon('plus')+'</button></div>':'';
 if(a&&!a.deleted_at){
  const id=esc(a.id);
  bar+='<div class="reader-tools" aria-label="阅读工具栏"><button class="tool-back" data-back title="返回" aria-label="返回">'+courseIcon('back')+'</button><div class="reader-tool-scroll">'+
   '<button class="btn soft" data-action="edit" data-id="'+id+'">编辑</button>'+
   '<button class="btn soft" data-action="bookmark" data-id="'+id+'">'+(S.bookmarks.some(b=>b.article_id===a.id)?'取消收藏':'收藏')+'</button>'+
   '<button class="btn soft" data-annotation-list>本课标注</button>'+
   '<button class="btn soft" data-action="versions" data-id="'+id+'">历史版本</button>'+
   '<button class="btn soft" data-action="share" data-id="'+id+'">分享</button>'+
   (a.source_type==='导入课程'?'<button class="btn soft" id="course-files">原件</button>':'')+
   (a.status==='draft'?'<button class="btn" data-action="publish" data-id="'+id+'">发布</button>':'')+
   (a.status!=='archived'?'<button class="btn soft danger-text" data-action="archive" data-id="'+id+'">归档</button>':'')+
   '<button class="btn soft vh-danger" data-action="trash" data-id="'+id+'">删除</button>'+
   '</div></div>';
 }
 root.hidden=!bar;root.innerHTML=bar;
 const selected=root.querySelector('.course-tab.selected');
 if(selected){const list=root.querySelector('.course-tabs');if(selected.offsetLeft<list.scrollLeft||selected.offsetLeft+selected.offsetWidth>list.scrollLeft+list.clientWidth)list.scrollLeft=Math.max(0,selected.offsetLeft-list.clientWidth/2)}
}
function bindDockControls(){
 $$('[data-course-tab]').forEach(b=>b.onclick=()=>switchCourseTab(b.dataset.courseTab));
 $$('[data-close-tab]').forEach(b=>b.onclick=()=>closeCourseTab(b.dataset.closeTab));
 $$('.tabs-add').forEach(b=>b.onclick=()=>go('library'));
}
function trashPanel(){
 const list=S.articles.filter(a=>a.deleted_at);
 return '<div class="head trash-head"><div><h2>回收站</h2><p>已删除课程可恢复，正文、标注和历史版本均保留。</p></div></div><div class="panel">'+(list.map(a=>'<div class="row"><div><b>'+esc(a.title)+'</b><div class="small muted">'+esc(new Date(a.deleted_at).toLocaleDateString())+' 删除</div></div><button class="btn soft" data-action="untrash" data-id="'+esc(a.id)+'">恢复课程</button></div>').join('')||'<div class="empty">回收站为空。</div>')+'</div>';
}
const trashBusy=new Set();
async function moveToTrash(id,restore=false){
 const a=S.articles.find(x=>x.id===id);
 if(!a||trashBusy.has(id)||restore!==Boolean(a.deleted_at))return;
 if(!restore&&!confirm('删除「'+a.title+'」？课程将移入回收站，可从归档页面恢复。标注、图片和历史版本均保留。'))return;
 trashBusy.add(id);
 try{
  const p=restore?{deleted_at:null,deleted_from_status:null,status:a.deleted_from_status||'draft'}:{deleted_at:new Date().toISOString(),deleted_from_status:a.status,status:'archived'};
  const {data,error}=await db.from('kb_articles').update(p).eq('id',id).eq('updated_at',a.updated_at).select('id,status,deleted_at,deleted_from_status,updated_at').maybeSingle();
  if(error)throw error;if(!data)throw Error('课程已在其他页面修改，请刷新后重试');
  Object.assign(a,data);
  if(S.activeArticle?.id===id)Object.assign(S.activeArticle,data);
  if(!restore)forgetCourseTab(id);
  if(S.view==='article'&&S.activeArticle?.id===id)await go('library');
  else{const y=window.scrollY;renderApp();window.scrollTo(0,y)}
  toast(restore?'课程已恢复':'已移入回收站');
 }catch(e){toast('操作失败：'+e.message)}finally{trashBusy.delete(id)}
}
function wireCourseFeatures(){
 bindRatings();bindDockControls();
 if($("#course-files"))$("#course-files").onclick=()=>openOriginals(S.activeArticle.id);
 $$('[data-open-course]').forEach(b=>b.onclick=e=>{e.stopPropagation();openArticle(b.dataset.openCourse)});
 $$('[data-action="share"]').forEach(b=>b.onclick=e=>{e.stopPropagation();openExport(b.dataset.id)});
 $$('[data-action="trash"]').forEach(b=>b.onclick=e=>{e.stopPropagation();moveToTrash(b.dataset.id)});
 $$('[data-action="untrash"]').forEach(b=>b.onclick=()=>moveToTrash(b.dataset.id,true));
}
