// Bounded memory only. Validate updated_at on every reuse, never store private content on disk.
const recentReads=new Map(), readingRequests=new Map()
function readCourse(id){
 const key=user.id+'/'+id
 if(readingRequests.has(key))return readingRequests.get(key)
 const task=(async()=>{
  const cached=recentReads.get(key)
  if(cached){
   const {data,error}=await db.from('kb_articles').select('updated_at,deleted_at').eq('id',id).single()
   if(error||data?.deleted_at){recentReads.delete(key);throw error||Error('课程已移到回收站')}
   if(data.updated_at===cached.updated_at)return {data:{...cached}}
  }
  const result=await db.from('kb_article_reader').select('*').eq('id',id).single()
  if(result.error)return result
  recentReads.delete(key)
  if(recentReads.size>=3)recentReads.delete(recentReads.keys().next().value)
  recentReads.set(key,{...result.data})
  return result
 })().finally(()=>readingRequests.delete(key))
 readingRequests.set(key,task)
 return task
}
