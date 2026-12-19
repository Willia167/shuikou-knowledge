// Navigation state contains only route metadata, no course content.
const navPaths={
 lines:'<path d="M3 7h18M3 17h11" stroke-width="2.25"/>',
 gear:'<path d="M10 2h4l1.8 3 3.6.1 2 3.6-1.7 3.3 1.7 3.3-2 3.6-3.6.1-1.8 3h-4l-1.8-3-3.6-.1-2-3.6L4.3 12 2.6 8.7l2-3.6L8.2 5Z" stroke-linejoin="round" stroke-width="2.1"/><circle cx="12" cy="12" r="3.4" stroke-width="2.1"/>',
 more:'<circle cx="6.5" cy="6.5" r="3.2"/><circle cx="17.5" cy="6.5" r="3.2"/><circle cx="6.5" cy="17.5" r="3.2"/><circle cx="17.5" cy="17.5" r="3.2"/>',
 folder:'<path fill="#ecaa39" stroke="none" d="M2 6Q2 3 5 3H10L13 6H20Q22 6 22 9V18H2Z"/><rect x="1" y="8" width="21" height="13" rx="3" fill="#ffda69" stroke="none"/>',
 fold:'<rect x="2.75" y="4" width="18.5" height="16" rx="4"/><path d="M9 4v16"/>',
 search:'<circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
 file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Zm0 0v5h5M9 12h6m-6 4h4"/>',
 home:'<path d="M3.5 10Q3.5 9 5 8L10 4Q12 2.4 14 4L19 8Q20.5 9 20.5 10V18Q20.5 21 17.5 21H15V15Q15 14 14 14H10Q9 14 9 15V21H6.5Q3.5 21 3.5 18Z"/>',
 library:'<path d="M3 4.5Q7 3 12 6Q17 3 21 4.5V19Q17 17.5 12 20Q7 17.5 3 19ZM12 6V20"/>',
 sections:'<path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/>',
 archives:'<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v12h14V8M10 12h4"/>',
 versions:'<path d="M3 5v5h5M3.5 10a8.7 8.7 0 1 1 1 6M12 7.5V12l3 2"/>',
 annotations:'<path d="M4 20h16M5 15l-1 4 4-1L20 6l-3-3z"/>',
 assets:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m3 18 6-6 4 4 3-5 5 7"/>',
 logout:'<path d="M10 4H4v16h6M10 12h11m-4-4 4 4-4 4"/>'
};
function navIcon(v){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(navPaths[v]||'')+'</svg>'}
let route=null, reverting=false;
function getRoute(){
 return {kb:true,view:S.view,id:S.view==='editor'?S.editing?.id:S.view==='article'?S.activeArticle?.id:S.view==='versions'?S.versionArticle:S.view==='annotations'?S.annotationFilter:null,
 search:S.search,category:S.category,status:S.status,scroll:window.scrollY};
}
function rememberRoute(){
 if(!route||route.image)return;
 route={...route,scroll:window.scrollY};
 if(route.view==='article') saveCourseScroll(route.id,route.scroll);
 if(route.view==='library')Object.assign(route,{search:S.search,category:S.category,status:S.status});
 history.replaceState(route,'');
}
function commitRoute(replace=false){
 const next=getRoute();
 const same=route&&route.view===next.view&&route.id===next.id&&!route.image;
 replace=replace||same;
 route={...next,scroll:0,index:route?(replace?route.index:route.index+1):0};
 history[replace?'replaceState':'pushState'](route,'');
}
function initRoutes(){
 history.scrollRestoration='manual';
 route={...getRoute(),index:0};
 history.replaceState(route,'');
}
function returnPage(){
 if(route?.index>0)history.back();
 else go(S.view==='editor'&&S.editing?'article':'library');
}
window.addEventListener('popstate',async e=>{
 if(!route||!e.state?.kb)return;
 const target=e.state,previous=route;
 if(reverting){reverting=false;return}
 if(saving||(dirty&&!confirm('还有未保存的修改，确定离开？'))){
  const delta=previous.index-target.index;
  if(delta){reverting=true;history.go(delta)}
  return;
 }
 dirty=false;
 route=target;
 if(viewer){dismissViewer();if(target.view===S.view&&target.id===S.activeArticle?.id&&!target.image){window.scrollTo(0,target.scroll||0);return}}
 Object.assign(S,{search:target.search||'',category:target.category||'all',status:target.status||'published'});
 const opts={restore:true,scroll:target.scroll};
 if(target.view==='article'&&target.id){
  if(S.view==='article'&&S.activeArticle?.id===target.id){window.scrollTo(0,target.scroll||0)}
  else await openArticle(target.id,null,opts);
  if(target.image!=null&&S.activeArticle?.id===target.id)showViewer(target.image,false);
 }else if(target.view==='editor'){
  if(target.id){await openArticle(target.id,null,opts);if(route!==target)return;S.editing=S.activeArticle;editorBlocks=blocks(S.editing)}
  else{S.editing=null;editorBlocks=[]}
  await go('editor',null,opts);
 }else{
  if(target.view==='versions')S.versionArticle=target.id;
  await go(target.view,target.id,opts);

 }
});
function prepareReading(){
 const root=$('#read-markdown');if(!root)return;ctLesson(root);
 // Hide exact duplicate summaries while retaining DOM text for saved annotation offsets.
 const norm=t=>String(t||'').replace(/\s+/g,'').trim();
 const summary=norm(S.activeArticle?.core_summary);
 if(summary){
  const heading=[...root.children].find(el=>/^H[1-6]$/.test(el.tagName)&&/^(?:本课)?核心概括$/.test(cleanNum(el.textContent.trim())));
  if(heading){
   let n=heading.nextElementSibling,items=[];
   while(n&&!/^H[1-6]$/.test(n.tagName)){items.push(n);n=n.nextElementSibling}
   if(norm(items.map(n=>n.textContent).join(''))===summary){heading.hidden=true;items.forEach(n=>n.hidden=true)}
  }
 }
 [...root.querySelectorAll('img')].forEach((img,i)=>{
  img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label',img.alt||'查看图片 '+(i+1));
  img.onclick=e=>{e.preventDefault();e.stopPropagation();showViewer(i)};
  img.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showViewer(i)}};
 });
}
let viewer=null;
function dismissViewer(){
 if(!viewer)return;
 const v=viewer;viewer=null;
 v.box.remove();$('#root').inert=false;
 document.body.style.overflow=v.overflow;
 v.focus?.focus({preventScroll:true});
}
function showViewer(index,push=true){
 const imgs=[...$$('#read-markdown img')];if(!imgs[index])return;
 if(viewer)dismissViewer();
 if(push){rememberRoute();route={...route,index:route.index+1,image:index};history.pushState(route,'')}
 hideSelectionTools();getSelection()?.removeAllRanges();
 const box=document.createElement('div');box.className='viewer';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','课程图片');
 box.innerHTML='<header><span class="viewer-count"></span><button data-img="close" aria-label="关闭图片">×</button></header><div class="viewer-stage"><img draggable="false" alt=""></div><footer><button data-img="prev" aria-label="上一张">‹</button><button data-img="minus" aria-label="缩小">−</button><button data-img="reset" aria-label="适应屏幕">100%</button><button data-img="plus" aria-label="放大">＋</button><button data-img="next" aria-label="下一张">›</button></footer>';
 document.body.append(box);const stage=box.querySelector('.viewer-stage'),im=stage.querySelector('img');
 viewer={box,overflow:document.body.style.overflow,focus:document.activeElement,close:()=>history.back(),switchImage:dir=>setImage(index+dir)};
 document.body.style.overflow='hidden';$('#root').inert=true;
 let scale=1,x=0,y=0,baseW=0,baseH=0;
 const pointers=new Map();
 function paint(){
  const maxX=Math.max(0,(baseW*scale-stage.clientWidth)/2),maxY=Math.max(0,(baseH*scale-stage.clientHeight)/2);
  x=Math.max(-maxX,Math.min(maxX,x));y=Math.max(-maxY,Math.min(maxY,y));
  im.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
  box.querySelector('[data-img=reset]').textContent=Math.round(scale*100)+'%';
 }
 function fit(){if(!im.naturalWidth)return;const f=Math.min(1,stage.clientWidth/im.naturalWidth,stage.clientHeight/im.naturalHeight);baseW=im.naturalWidth*f;baseH=im.naturalHeight*f;im.style.width=baseW+'px';im.style.height=baseH+'px';paint()}
 function zoom(n,cx=stage.clientWidth/2,cy=stage.clientHeight/2){n=Math.min(10,Math.max(1,n));const r=n/scale;x=cx-stage.clientWidth/2-(cx-stage.clientWidth/2-x)*r;y=cy-stage.clientHeight/2-(cy-stage.clientHeight/2-y)*r;scale=n;paint()}
 function setImage(i){
  if(i<0||i>=imgs.length)return;
  index=i;scale=1;x=y=0;
  route={...route,image:index};history.replaceState(route,'');
  im.src=imgs[index].currentSrc||imgs[index].src;im.alt=imgs[index].alt||'课程图片';
  box.querySelector('.viewer-count').textContent=(index+1)+' / '+imgs.length;
  box.querySelector('[data-img=prev]').disabled=index===0;box.querySelector('[data-img=next]').disabled=index===imgs.length-1;
  fit();
 }
 im.onload=fit;setImage(index);
 const ro=new ResizeObserver(fit);ro.observe(stage);
 const oldRemove=box.remove.bind(box);box.remove=()=>{ro.disconnect();oldRemove()};
 box.querySelector('[data-img=close]').onclick=()=>history.back();
 box.querySelector('[data-img=prev]').onclick=()=>setImage(index-1);
 box.querySelector('[data-img=next]').onclick=()=>setImage(index+1);
 box.querySelector('[data-img=plus]').onclick=()=>zoom(scale*1.4);
 box.querySelector('[data-img=minus]').onclick=()=>zoom(scale/1.4);
 box.querySelector('[data-img=reset]').onclick=()=>{scale=1;x=y=0;paint()};
 stage.addEventListener('wheel',e=>{e.preventDefault();const r=stage.getBoundingClientRect();zoom(scale*Math.exp(-e.deltaY*.002),e.clientX-r.left,e.clientY-r.top)},{passive:false});
 stage.ondblclick=e=>{const r=stage.getBoundingClientRect();zoom(scale>1?1:2,e.clientX-r.left,e.clientY-r.top)};
 const distance=()=>{const [a,b]=pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})};
 stage.onpointermove=e=>{const prev=pointers.get(e.pointerId);if(!prev)return;const before=distance();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2&&before)zoom(scale*distance()/before);else if(pointers.size===1){x+=e.clientX-prev.x;y+=e.clientY-prev.y;paint()}};
 let lastTap=0,startTap=0,tapX=0,tapY=0;
 stage.addEventListener('pointerdown',e=>{startTap=pointers.size===1?Date.now():0;tapX=e.clientX;tapY=e.clientY});
 stage.onpointerup=e=>{pointers.delete(e.pointerId);if(e.pointerType==='touch'&&startTap&&Date.now()-startTap<250&&Math.hypot(e.clientX-tapX,e.clientY-tapY)<15){if(Date.now()-lastTap<320){zoom(scale>1?1:2);lastTap=0}else lastTap=Date.now()}};
 stage.onpointercancel=e=>pointers.delete(e.pointerId);
 box.querySelector('[data-img=close]').focus();
}
document.addEventListener('keydown',e=>{
 if(!viewer)return;
 if(e.key==='Escape'){e.preventDefault();viewer.close()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();viewer.switchImage(e.key==='ArrowLeft'?-1:1)}
 if(e.key==='Tab'){const bs=[...viewer.box.querySelectorAll('button:not(:disabled)')];if(e.shiftKey&&document.activeElement===bs[0]){e.preventDefault();bs.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===bs.at(-1)){e.preventDefault();bs[0].focus()}}
});

let scrollFrame=0;
window.addEventListener('scroll',()=>{
 if(!route||viewer||scrollFrame)return;
 const current=route;
 scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;if(route===current&&!viewer)rememberRoute()});
},{passive:true});
document.addEventListener('click',e=>{const m=$('.more-menu[open]');if(m&&!m.contains(e.target))m.open=false});

function ctLesson(root){
 for(const img of root.querySelectorAll('img[src*="ct19-"]')){
 const calc=img.src.includes('ct19-1.')
 if(!calc&&!img.src.includes('ct19-6.'))continue
 const box=document.createElement('div')
 box.style='padding:14px;background:#eff7f5;border-radius:14px;margin:12px 0'
 box.innerHTML=calc?'<b>理想变比计算</b><label>一次额定电流 A<input type="number" min="1" value="1200"></label><label>二次额定电流 A<select><option>1</option><option>5</option></select></label><label>一次实际电流 A<input type="number" min="0" value="600"></label><output></output>':'<label>单侧削顶程度<input type="range" value="60"></label><canvas width="680" height="180" style="width:100%"></canvas>'
 img.closest('p')?.after(box)
 if(!box.isConnected)img.after(box)
 box.oninput=()=>{
 const [a,b,c]=box.querySelectorAll('input,select')
 if(calc){box.querySelector('output').textContent=a.value>0&&c.value!==''&&c.value>=0?'理想二次电流 = '+(+c.value*b.value/a.value).toFixed(3)+' A':'请输入有效电流';return}
 const g=box.querySelector('canvas').getContext('2d')
 g.clearRect(0,0,680,180)
 for(let j=0;j<2;j++){g.strokeStyle=j?'#097a67':'#bbbec2';g.lineWidth=4;g.beginPath();for(let x=0;x<680;x++)g.lineTo(x,90-78*Math.min(1-j*a.value/100,Math.sin(x/54)));g.stroke()}
 }
 box.oninput()
 }
}
