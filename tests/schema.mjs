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
 create table storage.objects(bucket_id text,owner_id text,name text);`)
 await db.exec(fs.readFileSync(new URL('../db/bootstrap.sql.in',import.meta.url),'utf8').replaceAll('__TEST_OWNER_UUID__',id))
 await db.exec(`set role authenticated; set test.uid='${id}';
 insert into kb_articles(title,slug) values('Example','example');
 update kb_articles set status='published',published_at=now();`)
 const count=async table=>(await db.query('select count(*)::int n from '+table)).rows[0].n
 assert.equal(await count('kb_articles'),1)
 assert.equal(await count('kb_content_versions'),2)
 await db.exec("set test.uid='"+randomUUID()+"'")
 assert.equal(await count('kb_articles'),0)
 assert.equal(await count('kb_content_versions'),0)
 console.log('OK schema, snapshots and RLS')
} catch(e){console.error(e.message,e.position,e.detail);process.exitCode=1}
finally{await db.close()}
