import {historyChecks} from './history.mjs'
import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const id=randomUUID(),db=new PGlite()
try {
 await db.exec(`create role anon; create role authenticated; create role service_role;
 create schema auth; create schema storage; create schema extensions;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${id}');
 create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
 grant usage on schema auth to authenticated;
 create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,owner_id text,name text);alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert,delete on storage.objects to authenticated;`)
 await db.exec(fs.readFileSync(new URL('../db/bootstrap.sql.in',import.meta.url),'utf8').replaceAll('__TEST_OWNER_UUID__',id))
 await db.exec(fs.readFileSync(new URL('../db/migrations/20261218112952_course_originals.sql',import.meta.url),'utf8'))
 await db.exec(fs.readFileSync(new URL('../db/migrations/20261218121551_article_history.sql',import.meta.url),'utf8'))
 await db.exec(`set role authenticated; set test.uid='${id}';
 insert into kb_articles(title,slug) values('Example','example');
 update kb_articles set status='published',published_at=now();`)
 const count=async table=>(await db.query('select count(*)::int n from '+table)).rows[0].n
 assert.equal(await count('kb_articles'),1)
 assert.equal(await count('kb_content_versions'),2)
 const course=(await db.query('select id from kb_articles')).rows[0].id
 await historyChecks(db,course,id)
 const upload=key=>db.query("insert into storage.objects values('kb-course-originals',$1,$2)",[id,key])
 await upload(id+'/'+course+'/ZmlsZQ.md')
 await assert.rejects(upload(id+'/'+randomUUID()+'/ZmlsZQ.md'),/row-level security/)
 await assert.rejects(upload(randomUUID()+'/'+course+'/ZmlsZQ.zip'),/row-level security/)
 assert.equal(await count('storage.objects'),1)
 await assert.rejects(db.exec("insert into kb_articles(title,slug) values('Duplicate','example')"),/unique constraint/)
 const check=async sql=>assert.rejects(db.exec(sql),/violates check constraint/)
 await check("update kb_articles set rating=6")
 await check("update kb_articles set deleted_at=now()")
 await check("update kb_articles set status='invalid'")
 await assert.rejects(db.exec("insert into kb_content_versions default values"),/permission denied/)
 await assert.rejects(db.exec("update kb_content_versions set version_number=1"),/permission denied/)
 await db.exec("begin; update kb_articles set title='Rollback'; rollback;")
 assert.equal(await count('kb_content_versions'),2)
 assert.equal((await db.query('select title from kb_articles')).rows[0].title,'Example')
 const daily=[{title:'原理',sections:[{title:'',content:'![示意](diagrams/spring-drive.svg)\n\n|量|式|\n|--|--|\n|示例|P = UI|'}]}]
 await db.exec('begin')
 const published=await db.query("insert into kb_articles(title,slug,core_summary,content_blocks,status,published_at) values('每日示例','daily-test','',$1,'published',now()) returning id",[JSON.stringify(daily)])
 const history=await db.query("select snapshot from kb_content_versions where entity_id=$1",[published.rows[0].id])
 assert.deepEqual(history.rows[0].snapshot.content_blocks,daily)
 assert.equal(history.rows[0].snapshot.core_summary,'')
 await db.exec('rollback')
 await db.exec("set test.uid='"+randomUUID()+"'")
 assert.equal(await count('storage.objects'),0)
 assert.equal((await db.query('delete from storage.objects returning name')).rows.length,0)
 assert.equal(await count('kb_articles'),0)
 assert.equal(await count('kb_content_versions'),0)
 assert.equal((await db.query("update kb_articles set title='Other' returning id")).rows.length,0)
 assert.equal((await db.query("delete from kb_articles returning id")).rows.length,0)
 await db.exec("set role anon")
 await assert.rejects(db.query("select id from kb_articles"),/permission denied/)
 await db.exec("reset role")
 assert.equal(await count('kb_articles'),1)
 assert.equal((await db.query("select public,file_size_limit::int as cap from storage.buckets where id='kb-private-assets'")).rows[0].cap,10485760)
 console.log('OK schema, snapshots, constraints, rollback, privileges and RLS')
} catch(e){console.error(e.message,e.position,e.detail);process.exitCode=1}
finally{await db.close()}
