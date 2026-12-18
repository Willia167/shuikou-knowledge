import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key}=process.env
if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key)) throw Error('Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY')
if(process.argv.includes('--serve') && url.includes('nkvdfcktlczqvvypeeia')) throw Error('Use a test project for local development')
fs.rmSync('dist',{recursive:true,force:true})
fs.cpSync('public','dist',{recursive:true})
const p='dist/data.js'
fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace('__DB_URL__',url).replace('__DB_KEY__',key))
if(process.argv.includes('--serve')) http.createServer((req,res)=>{
 const file=req.url.split('?')[0].slice(1)||'index.html'
 const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'}[path.extname(file)]
 if(!mime||!/^([\w-]+\/)*[\w-]+\.\w+$/.test(file)||!fs.existsSync('dist/'+file))return res.writeHead(404).end()
 res.setHeader('Content-Type',mime+'; charset=utf-8')
 res.end(fs.readFileSync('dist/'+file))
}).listen(4173,'127.0.0.1')
