import {PGlite} from '@electric-sql/pglite'
import {randomUUID} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
export const origin='http://127.0.0.1:4173'
export const api='https://offlineonly.supabase.co'
export async function fixture(ctx,cdn){
 const db=new PGlite(),id=randomUUID(),token=randomUUID(),errors=[]
 const run=sql=>db.exec(sql)
 await run(`create role authenticated;create role anon;create role service_role;
 create schema auth;create schema storage;create schema extensions;
 create table auth.users(id uuid primary key);insert into auth.users values ('${id}');
 create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
 grant usage on schema auth,storage to authenticated;
 create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,owner_id text,name text);
 alter table storage.objects enable row level security;
 grant select,insert,update,delete on storage.objects to authenticated;`)
 await run(fs.readFileSync(new URL('../db/bootstrap.sql.in',import.meta.url),'utf8').replaceAll('__TEST_OWNER_UUID__',id))
 await run(fs.readFileSync(new URL('../db/migrations/20261218112952_course_originals.sql',import.meta.url),'utf8'))
 await run(fs.readFileSync(new URL('../db/migrations/20261218121551_article_history.sql',import.meta.url),'utf8'))
 await run(`set role authenticated;set test.uid='${id}';
 insert into kb_curriculum_sections(owner_id,title,slug) values(auth.uid(),'测试目录','sample');
 insert into kb_assets(title,slug) values('测试图片','sample');
 insert into kb_categories(name,slug) values('测试分类','sample');
 insert into storage.objects values('kb-private-assets','${id}','demo.png');`)
 await assert.rejects(run("insert into storage.objects values('wrong','x','bad')"),/row-level security/)
 await run("set test.uid='"+randomUUID()+"'")
 assert.equal((await db.query('select * from storage.objects')).rows.length,0)
 await assert.rejects(run("insert into kb_articles(title,slug) values('other','other')"),/row-level security/)
 await run("set test.uid='"+id+"'")
 const objects=new Map()
 let objectPath,objectBytes
 const user={id,email:'qa@example.invalid',role:'authenticated',app_metadata:{},user_metadata:{}}
 const ident=k=>{assert.match(k,/^[a-z_]+$/);return '"'+k+'"'}
 async function rest(req,url){
  const table=ident(url.pathname.split('/').pop()),params=[],q=url.searchParams
  const bind=x=>{params.push(x);return '$'+params.length}
  const filters=[]
  for(const [k,v] of q){
   if(['select','order','columns','limit','offset'].includes(k))continue
   if(v==='is.null')filters.push(ident(k)+' IS NULL')
   else {assert.ok(v.startsWith('eq.'),v);filters.push(ident(k)+'='+bind(v.slice(3)))}
  }
  const where=filters.length?' WHERE '+filters.join(' AND '):''
  const cols=q.get('select')||'*',fields=cols==='*'?'*':cols.split(',').map(k=>k==='title:snapshot->>title'?"snapshot->>'title' as title":ident(k)).join(',')
  const query=async sql=>(await db.query(sql,params,{parsers:{1184:x=>x}})).rows
  const method=req.method()
  if(method==='GET'){
   const order=q.get('order')?.split('.')
   return query('SELECT '+fields+' FROM '+table+where+(order?' ORDER BY '+ident(order[0])+(order[1]==='desc'?' DESC':''):'' )+(q.has('limit')?' LIMIT '+Number(q.get('limit'))+' OFFSET '+Number(q.get('offset')):'' ))
  }
  if(method==='DELETE')return query('DELETE FROM '+table+where+' RETURNING *')
  const body=req.postDataJSON(),rows=Array.isArray(body)?body:[body],keys=Object.keys(rows[0])
  const val=(r,k)=>bind(['content_blocks','metadata'].includes(k)?JSON.stringify(r[k]):r[k])
  if(method==='PATCH')return query('UPDATE '+table+' SET '+keys.map(k=>ident(k)+'='+val(body,k)).join(',')+where+' RETURNING '+fields)
  assert.equal(method,'POST')
  return query('INSERT INTO '+table+' ('+keys.map(ident).join(',')+') VALUES '+rows.map(r=>'('+keys.map(k=>val(r,k)).join(',')+')').join(',')+' RETURNING '+fields)
 }
 await ctx.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),p=url.pathname
  const reply=(json,status=200)=>route.fulfill({status,json,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}})
  try{
   if(url.origin===origin){
    const file=p==='/'?'index.html':p.slice(1)
    if(!/^(diagrams\/)?[\w-]+\.(html|js|css|svg)$/.test(file))return route.abort()
    const src=new URL('../public/'+file,import.meta.url)
    if(file==='data.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(src,'utf8').replace('__DB_URL__',api).replace('__DB_KEY__','sb_publishable_OFFLINE_ONLY')})
    return route.fulfill({body:fs.readFileSync(src),contentType:({html:"text/html; charset=utf-8",js:"application/javascript",svg:"image/svg+xml",css:"text/css"})[file.split(".").pop()]})
   }
   if(url.origin==='https://cdn.jsdelivr.net')return route.fulfill({path:path.join(cdn,path.basename(p)),headers:{'access-control-allow-origin':'*'}})
   assert.equal(url.origin,api)
   if(req.method()==='OPTIONS')return reply({})
   if(p==='/auth/v1/token'){
    const b=req.postDataJSON()
    if(b.email!==user.email||b.password!==id)return reply({message:'Invalid login credentials'},400)
    return reply({user,access_token:token,refresh_token:randomUUID(),expires_in:3600,token_type:'bearer'})
   }
   if(objectPath&&p==='/storage/v1/object/sign/'+objectPath&&url.search==='?token=offline'){
    return route.fulfill({body:objectBytes,contentType:'image/png'})
   }
   assert.equal(req.headers().authorization,'Bearer '+token)
   const originals='/storage/v1/object/kb-course-originals'
   if(p.startsWith(originals+'/')&&req.method()==='POST'){
    const key=p.slice(originals.length+1)
    const form=await new Response(req.postDataBuffer(),{headers:{'content-type':req.headers()['content-type']}}).formData()
    const file=form.get('')
    await db.query("insert into storage.objects values('kb-course-originals',$1,$2)",[id,key])
    objects.set('kb-course-originals/'+key,Buffer.from(await file.arrayBuffer()))
    return reply({Key:key})
   }
   if(p==='/storage/v1/object/list/kb-course-originals'){
    const prefix=req.postDataJSON().prefix.replace(/[/]$/,'')+'/'
    const {rows}=await db.query("select name from storage.objects where bucket_id='kb-course-originals'")
    return reply(rows.filter(r=>r.name.startsWith(prefix)).map(r=>({name:r.name.slice(prefix.length),created_at:new Date(),metadata:{size:objects.get('kb-course-originals/'+r.name).length}})))
   }
   if(p===originals&&req.method()==='DELETE'){
    for(const key of req.postDataJSON().prefixes){
     await db.query("delete from storage.objects where bucket_id='kb-course-originals' and name=$1",[key])
     objects.delete('kb-course-originals/'+key)
    }
    return reply([])
   }
   if(p.startsWith('/storage/v1/object/kb-private-assets/')&&req.method()==='POST'){
    objectPath=p.slice('/storage/v1/object/'.length)
    assert.ok(objectPath.startsWith('kb-private-assets/'+id+'/'))
    const data=req.postDataBuffer()
    const offset=data.indexOf(Buffer.from([137,80,78,71]))
    assert.ok(offset>=0)
    objectBytes=data.subarray(offset,data.indexOf(Buffer.from('IEND'),offset)+8)
    objects.set(objectPath,objectBytes)
    await db.query("insert into storage.objects values('kb-private-assets',$1,$2)",[id,objectPath])
    return reply({Key:objectPath})
   }
   if(objectPath&&p==='/storage/v1/object/sign/'+objectPath){
    assert.equal(req.postDataJSON().expiresIn,300)
    return reply({signedURL:'/object/sign/'+objectPath+'?token=offline'})
   }
   if(req.method()==='GET'&&p.startsWith('/storage/v1/object/')){const bytes=objects.get(p.slice('/storage/v1/object/'.length).replace(/^authenticated[/]/,''));return bytes?route.fulfill({body:bytes,contentType:'image/png',headers:{'access-control-allow-origin':'*'}}):reply({message:'not found'},404)}
   if(p==='/auth/v1/logout')return reply({})
   if(p==='/auth/v1/user')return reply(user)
   if(p==='/rest/v1/rpc/kb_manage_history'){
    const {course,ids,operation}=req.postDataJSON()
    const result=await db.query('select public.kb_manage_history($1,$2::uuid[],$3) n',[course,ids,operation])
    return reply(result.rows[0].n)
   }
   assert.ok(p.startsWith('/rest/v1/kb_'))
   const rows=await rest(req,url)
   return reply(req.headers().accept?.includes('vnd.pgrst.object')?rows[0]??null:rows)
  }catch(e){errors.push([p,e.message]);console.error(p,e.message);return reply({message:e.message},400)}
 })
 return {db,id,errors}
}
