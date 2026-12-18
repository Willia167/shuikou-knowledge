// Convert native Word equations into a strict set of presentation MathML elements.
// Keep a second, linear spelling for plain-text exports and PDF search.
function equationParts(node) {
 const children=[...(node?.children||[])]
 const all=name=>children.filter(x=>x.localName===name)
 const child=name=>all(name)[0]
 const get=name=>equationParts(child(name))
 const prop=(name,fallback)=>{
  const attr=children.find(c=>c.localName.endsWith('Pr'))?.children
  const p=Array.from(attr||[]).find(c=>c.localName===name)
  return Array.from(p?.attributes||[]).find(a=>a.localName==='val')?.value??fallback
 }
 const row=(...parts)=>({html:'<mrow>'+parts.map(x=>x.html).join('')+'</mrow>',text:parts.map(x=>x.text).join('')})
 const token=(s,tag='mo')=>({html:'<'+tag+'>'+esc(s)+'</'+tag+'>',text:s})
 const wrap=(tag,args,text)=>({html:'<'+tag+'>'+args.map(v=>v.html).join('')+'</'+tag+'>',text})
 const script=(base,lo,hi,limits=false)=>{
  const args=[base],suffix=[]
  if(lo.text){args.push(lo);suffix.push('_('+lo.text+')')}
  if(hi.text){args.push(hi);suffix.push('^('+hi.text+')')}
  if(args.length===1)return base
  const tag=limits?'m'+(lo.text?'under':'')+(hi.text?'over':''):'m'+(lo.text?'sub':'')+(hi.text?'sup':'')
  return wrap(tag,args,base.text+suffix.join(''))
 }
 const name=node?.localName
 if(!node||name.endsWith('Pr'))return row()
 if(name==='t')return token(node.textContent,'mtext')
 if(name==='f'){
  const a=get('num'),b=get('den')
  return wrap('mfrac',[a,b],'('+a.text+')/('+b.text+')')
 }
 if(name==='rad'){
  const a=get('e'),b=get('deg')
  return b.text?wrap('mroot',[a,b],'root['+b.text+']('+a.text+')'):wrap('msqrt',[a],'√('+a.text+')')
 }
 if(['sSup','sSub','sSubSup'].includes(name))return script(get('e'),get('sub'),get('sup'))
 if(name==='sPre')return row(script(token(' ','mi'),get('sub'),get('sup')),get('e'))
 if(name==='nary'){
  const op=token(prop('chr','∫'))
  return row(script(op,get('sub'),get('sup'),prop('limLoc','undOvr')==='undOvr'),get('e'))
 }
 if(name==='limLow'||name==='limUpp')return script(get('e'),get('limLow'===name?'lim':'none'),get('limUpp'===name?'lim':'none'),true)
 if(name==='acc'||name==='bar'||name==='groupChr'){
  const base=get('e'),mark=token(prop('chr',name==='acc'?'^':'¯'))
  return wrap(prop('pos','top')==='bot'?'munder':'mover',[base,mark],mark.text+'('+base.text+')')
 }
 if(name==='d'){
  const parts=[token(prop('begChr','('))]
  all('e').forEach((el,i)=>{if(i)parts.push(token(prop('sepChr','|')));parts.push(equationParts(el))})
  return row(...parts,token(prop('endChr',')')))
 }
 if(name==='m'||name==='eqArr'){
  const rows=all(name==='m'?'mr':'e').map(r=>{
   const cells=(name==='m'?[...r.children].filter(x=>x.localName==='e'):[r]).map(e=>{
    const val=equationParts(e);return wrap('mtd',[val],val.text)
   })
   return wrap('mtr',cells,cells.map(c=>c.text).join(', '))
  })
  return wrap('mtable',rows,'['+rows.map(r=>r.text).join('; ')+']')
 }
 return row(...children.filter(c=>!c.localName.endsWith('Pr')).map(equationParts))
}

function wordLayout(doc,w){
 const markers=new Map(),prefix='KB'+crypto.randomUUID().replaceAll('-','')
 function mark(record){
  const key=prefix+'x'+markers.size+'Z'
  markers.set(key,record)
  const run=doc.createElementNS(w,'w:r'),text=doc.createElementNS(w,'w:t')
  text.textContent=key;run.append(text);return run
 }
 const nodes=name=>[...doc.getElementsByTagNameNS('*',name)]
 for(const eq of nodes('oMath')){
  const result=equationParts(eq)
  if(!result.text)continue
  const block=eq.parentNode.localName==='oMathPara'
  const html='<math display="'+(block?'block':'inline')+'" aria-label="'+esc(result.text)+'">'+result.html+'</math>'
  eq.replaceWith(mark({html}))
 }
 for(const p of nodes('oMathPara'))p.replaceWith(...p.childNodes)
 for(const tab of nodes('tab'))if(tab.parentNode.localName==='r')tab.replaceWith(mark({html:'&#8195;&#8195;'}).firstChild)
 for(const br of nodes('br')){
  if(br.getAttributeNS(w,'type')!=='page')continue
  const run=br.parentNode
  if(run.localName==='r')br.replaceWith(mark({html:'<br><br>'}).firstChild)
 }
 for(const p of nodes('p')){
  const pr=[...p.children].find(el=>el.localName==='pPr')
  if(!pr)continue
  const align=pr.getElementsByTagNameNS(w,'jc')[0]?.getAttributeNS(w,'val')
  const indent=pr.getElementsByTagNameNS(w,'ind')[0]
  const first=Number(indent?.getAttributeNS(w,'firstLine'))>0
  const outline=Number(pr.getElementsByTagNameNS(w,'outlineLvl')[0]?.getAttributeNS(w,'val')??9)
  const heading=outline>=0&&outline<6?outline+1:0
  if(heading||first||['center','right','both'].includes(align))
   pr.after(mark({align,first,heading}))
 }
 return {markers,prefix}
}

function applyWordLayout(fragment,layout){
 if(!layout?.markers?.size)return
 const walk=document.createTreeWalker(fragment,NodeFilter.SHOW_TEXT),nodes=[]
 while(walk.nextNode())if(walk.currentNode.data.includes(layout.prefix))nodes.push(walk.currentNode)
 const regex=new RegExp(layout.prefix+'x[0-9]+Z','g')
 for(const node of nodes){
  const parts=[];let start=0
  for(const m of node.data.matchAll(regex)){
   parts.push(node.data.slice(start,m.index));start=m.index+m[0].length
   const record=layout.markers.get(m[0])
   if(!record)continue
   if(record.html){
    const template=document.createElement('template')
    template.innerHTML=record.html;parts.push(template.content)
   }else{
    const p=node.parentElement?.closest('p')
    if(p&&record.heading){
     const h=document.createElement('h'+record.heading)
     h.append(...p.childNodes);p.replaceWith(h)
    }else if(p){
     if(['center','right','both'].includes(record.align))p.setAttribute('align',record.align==='both'?'justify':record.align)
     if(record.first)parts.push('　　')
    }
   }
  }
  node.replaceWith(...parts,node.data.slice(start))
 }
}
