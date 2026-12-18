import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=n=>fs.readFileSync('public/'+n+'.js','utf8')
const rows=[1,2].map(i=>({id:String(i),title:'课程'+i,content_blocks:[]}))
for(const visible of [0,1,2]){
 let inserts=0
 const db={from(table){
  assert.equal(table,'kb_articles')
  return {
   insert:async()=>{inserts++;throw Error('response lost')},
   select:()=>({eq:(_,id)=>({maybeSingle:async()=>({data:Number(id)<=visible?{id}:null})})})
  }
 }}
 const run=vm.runInNewContext(read('resources')+'\ncommitImport',{db,structuredClone})
 const result=run(rows,[{},{}])
 if(visible===2)assert.equal((await result).length,0)
 else await assert.rejects(result,new RegExp('已写入 '+visible+'/2'))
 assert.equal(inserts,1)
}
const parse=vm.runInNewContext(read('content')+'\nimportBlocks',{uid:()=>Math.random()})
const chapters=parse('# 示例\n\n## 第一章 基础\n\n### 1.1 原理\n\n正文\n\n## 第二章 实验\n\n结果','','示例')
assert.equal(chapters.length,2)
assert.equal(chapters[0].sections[0].title,'原理')
console.log('OK import reconciliation and chapter numbering')

export async function wordCases(page){
 const result=await page.evaluate(async()=>{
  await Promise.all([requireParser('JSZip'),requireParser('mammoth')])
  const {blob}=await buildDocx({title:'示例',content_blocks:[
   {title:'原理',sections:[{title:'电压',content:'测试正文'}]},
   {title:'检验',sections:[{title:'数据',content:'普通中文'}]}]})
  const zip=await JSZip.loadAsync(blob)
  const styles=await zip.file('word/styles.xml').async('string')
  zip.file('word/styles.xml',styles.replace('</w:styles>','<w:style w:type="paragraph" w:styleId="Special"><w:name w:val="课程自定义章节"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr></w:style></w:styles>'))
  const doc=await zip.file('word/document.xml').async('string')
  zip.file('word/document.xml',doc.replaceAll('w:val="Heading2"','w:val="Special"').replace('</w:body>','<w:p><m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:f><m:num><m:r><m:t>U</m:t></m:r></m:num><m:den><m:r><m:t>R</m:t></m:r></m:den></m:f><m:r><m:t>+</m:t></m:r><m:rad><m:e><m:sSup><m:e><m:r><m:t>x</m:t></m:r></m:e><m:sup><m:r><m:t>2</m:t></m:r></m:sup></m:sSup></m:e></m:rad><m:r><m:t>+</m:t></m:r><m:nary><m:naryPr><m:chr m:val="∑"/></m:naryPr><m:sub><m:r><m:t>i=1</m:t></m:r></m:sub><m:sup><m:r><m:t>n</m:t></m:r></m:sup><m:e><m:sSub><m:e><m:r><m:t>a</m:t></m:r></m:e><m:sub><m:r><m:t>i</m:t></m:r></m:sub></m:sSub></m:e></m:nary><m:r><m:t>+</m:t></m:r><m:d><m:dPr><m:begChr m:val="["/><m:endChr m:val="]"/></m:dPr><m:e><m:m><m:mr><m:e><m:r><m:t>1</m:t></m:r></m:e><m:e><m:r><m:t>0</m:t></m:r></m:e></m:mr><m:mr><m:e><m:r><m:t>0</m:t></m:r></m:e><m:e><m:r><m:t>1</m:t></m:r></m:e></m:mr></m:m></m:e></m:d></m:oMath></w:p><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>居中示例</w:t></w:r></w:p></w:body>'))
  const word=await prepareWord(await zip.generateAsync({type:'blob'}))
  const out=await mammoth.convertToHtml({arrayBuffer:word.buffer},{styleMap:word.styles})
  const raw=wordMarkdown(out.value,word.layout)
  window.testFormula=raw.match(/<math[\s\S]*?<\/math>/)?.[0];return {md:raw,html:md(raw),count:importBlocks(raw,'','示例').length}
 })
 assert.equal(result.count,2,result.md)
 assert.match(result.md,/\(U\)\/\(R\)/)
 assert.match(result.md,/普通中文/)
 assert.match(result.html,/<mfrac>/)
 assert.match(result.html,/<msqrt>/)
 assert.match(result.html,/<msup>/)
 assert.match(result.html,/<munderover>/)
 assert.match(result.html,/<mtable>/)
 assert.match(result.html,/align="center"/)
}
