import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const read=p=>fs.readFileSync(p,'utf8')
const manifest=JSON.parse(read('deployment.json'))
for(const {path,uid} of manifest.files){
 const p=path.replace('src/','public/')
 if(p.endsWith('.js'))new vm.Script(read(p))
 if(process.argv.includes('--baseline'))assert.equal(createHash('sha1').update(fs.readFileSync(path.replace('src/','dist/'))).digest('hex'),uid,p)
}
for(const file of fs.readdirSync('public').filter(f=>f.endsWith('.js')))new vm.Script(read('public/'+file),{filename:file})
const sql=read('db/bootstrap.sql.in')
for(const [re,n] of [[/CREATE TABLE public\./g,10],[/ENABLE ROW LEVEL SECURITY/g,10],[/CREATE POLICY /g,15],[/CREATE TRIGGER /g,6]])assert.equal(sql.match(re).length,n)
const src=read('public/app.js').split('async function publishDraft')[1].split('async function archive')[0]
for(const status of ['draft','published','archived']){
 const article={id:'test',status,updated_at:'now'}
 const filters=[],S={activeArticle:article,articles:[article]},button={dataset:{id:'test'}}
 const db={from(t){assert.equal(t,'kb_articles');return this},update(v){assert.equal(v.status,'published');return this},eq(k,v){filters.push([k,v]);return this},select(){return this},maybeSingle(){return {data:{...article,status:'published'}}}}
 await vm.runInNewContext('(async function publishDraft'+src+')(button)',{S,db,button,toast:m=>assert.equal(m,'课程已发布')})
 assert.deepEqual(filters,status==='draft'?[['id','test'],['status','draft'],['updated_at','now']]:[])
 assert.equal(S.articles[0].status,status==='draft'?'published':status)
}
console.log('OK',fs.readdirSync('public',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).length,'files, schema counts, mock publish',process.argv.includes('--baseline')?'and SHA-1':'')
