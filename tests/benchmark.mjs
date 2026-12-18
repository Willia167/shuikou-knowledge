import {chromium} from 'playwright-core'
import {fixture,origin} from './offline.mjs'
import fs from 'node:fs'
const browser=await chromium.launch({channel:process.env.CHANNEL||'msedge'})
try{
 const ctx=await browser.newContext({serviceWorkers:'block'})
 const {db}=await fixture(ctx,process.env.CDN_DIR)
 try{
 const page=await ctx.newPage()
 await page.goto(origin)
 const result=await page.evaluate(async()=>{
 const rows=Array.from({length:10},(_,i)=>({title:'测量记录与计算 '+(i+1),sections:[{title:'检修示例',content:'电压关系 U = I × R，功率 P = I²R。\n\n| 测量项目 | 记录 |\n|---|---|\n| 设备状态 | 样例数据 |\n\n'+(i%3?'':'![原理图](diagrams/spring-drive.svg)\n\n')+'对照试验条件和历次记录，检查数据变化，保留原始记录。\n\n'.repeat(10)}]}))
 const data={title:'水口工程知识库 · 导出测试',content_blocks:rows}
 const times=[];let file
 downloadBlob=b=>file=b
 for(let i=0;i<4;i++){
 const start=performance.now()
 await directPDF(data,{})
 times.push(Math.round(performance.now()-start))
 }
 return {times,size:file.size,pages:(await PDFLib.PDFDocument.load(await file.arrayBuffer())).getPageCount(),sample:await blobDataURL(file)}
 })
 const {sample,...stats}=result
 console.log(stats)
 if(process.env.PDF_SAMPLE)fs.writeFileSync(process.env.PDF_SAMPLE,Buffer.from(sample.split(',')[1],'base64'))
 }finally{await db.close()}
}finally{await browser.close()}
