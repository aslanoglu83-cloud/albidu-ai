import {normalizeRagSource,chunkRagText,sha256Hex,validateEmbedding,reciprocalRankFusion} from "./rag-core.mjs";
const EMBEDDING_MODEL="@cf/baai/bge-m3";
const RERANKER_MODEL="@cf/baai/bge-reranker-base";
const VECTOR_DIMENSIONS=1024;
const MAX_RAG_RESULTS=12;
function requireDb(db){if(!db||typeof db.prepare!=="function"||typeof db.batch!=="function")throw new TypeError("RAG database unavailable");}
function requireUser(userId){if(typeof userId!=="string"||!/^[0-9a-f-]{36}$/i.test(userId))throw new TypeError("Authenticated user ID required");}
function extractVectors(result,expected){
 const candidate=result?.data??result?.embeddings??result?.result?.data??result?.result?.embeddings??result;
 let vectors=Array.isArray(candidate)?candidate:null;
 if(vectors&&vectors.length===VECTOR_DIMENSIONS&&vectors.every(x=>typeof x==="number"))vectors=[vectors];
 if(vectors&&vectors.length&&vectors.every(item=>item&&typeof item==="object"&&!Array.isArray(item))) {
  vectors=vectors.map(item=>item.embedding??item.values??item.vector);
 }
 if(!vectors||vectors.length!==expected)throw new Error("Embedding provider returned an unexpected vector count");
 return vectors.map(vector=>validateEmbedding(vector,{dimensions:VECTOR_DIMENSIONS}));
}
function buildFtsQuery(query){
 const terms=String(query||"").normalize("NFKC").match(/[\p{L}\p{N}_-]{2,}/gu)||[];
 const unique=[...new Set(terms.map(term=>term.slice(0,64)))].slice(0,16);
 if(!unique.length)throw new TypeError("Search query must contain at least one meaningful term");
 return unique.map(term=>'"'+term.replace(/"/g,'""')+'"').join(" OR ");
}
function safeUuid(){return crypto.randomUUID();}
function uuidFromHash(hash){const value=String(hash).slice(0,32);return value.slice(0,8)+"-"+value.slice(8,12)+"-4"+value.slice(13,16)+"-8"+value.slice(17,20)+"-"+value.slice(20,32);}
export async function ingestRagDocument(env,{userId,source,text}={}){
 requireDb(env?.DB);requireUser(userId);
 if(!env.AI||typeof env.AI.run!=="function")throw new Error("RAG embedding model is unavailable");
 if(!env.RAG_VECTORIZE||typeof env.RAG_VECTORIZE.upsert!=="function")throw new Error("RAG vector index is not configured");
 const metadata=normalizeRagSource(source);
 const normalizedText=String(text??"").replace(/\r\n?/g,"\n").trim();
 if(!normalizedText||normalizedText.length>100000)throw new RangeError("Document text must contain 1 to 100000 characters");
 const contentHash=await sha256Hex(normalizedText);
 const existingByHash=await env.DB.prepare("SELECT id,chunk_count,status,content_hash FROM rag_documents WHERE user_id=? AND content_hash=? LIMIT 1").bind(userId,contentHash).first();
 const existingBySource=metadata.url?await env.DB.prepare("SELECT id,chunk_count,status,content_hash FROM rag_documents WHERE user_id=? AND source_url=? ORDER BY updated_at DESC LIMIT 1").bind(userId,metadata.url).first():null;
 const existing=existingByHash||existingBySource;
 if(existing?.status==="indexed"&&existing.content_hash===contentHash)return {documentId:existing.id,chunkCount:existing.chunk_count,alreadyIndexed:true};
 const oldChunks=existing?.id?await env.DB.prepare("SELECT id FROM rag_chunks WHERE document_id=? AND user_id=?").bind(existing.id,userId).all():{results:[]};
 const oldIds=(oldChunks?.results||[]).map(row=>row.id).filter(Boolean);
 if(oldIds.length&&typeof env.RAG_VECTORIZE.deleteByIds!=="function")throw new Error("Vector index does not support safe re-index cleanup");
 const chunks=chunkRagText(normalizedText);
 if(chunks.length>100)throw new RangeError("A document may contain at most 100 chunks");
 const embeddingResult=await env.AI.run(EMBEDDING_MODEL,{text:chunks.map(chunk=>chunk.content)});
 const vectors=extractVectors(embeddingResult,chunks.length);
 const documentId=existing?.id||uuidFromHash(await sha256Hex(userId+":"+contentHash));
 const now=new Date().toISOString();
 const rows=[];
 for(const chunk of chunks)rows.push({id:safeUuid(),documentId,userId,chunkIndex:chunk.index,content:chunk.content,charStart:chunk.start,charEnd:chunk.end,contentHash:await sha256Hex(chunk.content)});
 const documentStatement=existing
  ? env.DB.prepare("UPDATE rag_documents SET title=?,source_name=?,source_type=?,source_url=?,source_date=?,language=?,license_status=?,content_hash=?,embedding_model=?,chunking_version=?,chunk_count=?,status='pending',updated_at=? WHERE id=? AND user_id=?")
    .bind(metadata.title,metadata.sourceName,metadata.sourceType,metadata.url,metadata.sourceDate,metadata.language,metadata.licenseStatus,contentHash,EMBEDDING_MODEL,"rag-chunk-v1",rows.length,now,documentId,userId)
  : env.DB.prepare("INSERT INTO rag_documents (id,user_id,title,source_name,source_type,source_url,source_date,language,license_status,content_hash,embedding_model,chunking_version,chunk_count,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',?,?)")
    .bind(documentId,userId,metadata.title,metadata.sourceName,metadata.sourceType,metadata.url,metadata.sourceDate,metadata.language,metadata.licenseStatus,contentHash,EMBEDDING_MODEL,"rag-chunk-v1",rows.length,now,now);
 const deleteOldFts=env.DB.prepare("DELETE FROM rag_chunks_fts WHERE document_id=? AND user_id=?").bind(documentId,userId);
 const deleteOld=env.DB.prepare("DELETE FROM rag_chunks WHERE document_id=? AND user_id=?").bind(documentId,userId);
 const chunkStatements=rows.map(row=>env.DB.prepare("INSERT INTO rag_chunks(id,document_id,user_id,chunk_index,content,char_start,char_end,content_hash,embedding_id,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(row.id,documentId,userId,row.chunkIndex,row.content,row.charStart,row.charEnd,row.contentHash,row.id,now));
 await env.DB.batch([documentStatement,deleteOldFts,deleteOld,...chunkStatements]);
 try{
  if(oldIds.length)await env.RAG_VECTORIZE.deleteByIds(oldIds);
  await env.RAG_VECTORIZE.upsert(rows.map((row,index)=>({id:row.id,values:vectors[index],metadata:{user_id:userId,document_id:documentId,chunk_id:row.id,language:metadata.language,source_type:metadata.sourceType}})));
  const ftsStatements=rows.map(row=>env.DB.prepare("INSERT INTO rag_chunks_fts(chunk_id,user_id,document_id,title,source_name,content) VALUES(?,?,?,?,?,?)").bind(row.id,userId,documentId,metadata.title,metadata.sourceName,row.content));
  await env.DB.batch(ftsStatements);
  await env.DB.prepare("UPDATE rag_documents SET status='indexed',updated_at=? WHERE id=? AND user_id=?").bind(new Date().toISOString(),documentId,userId).run();
 }catch(error){
  await env.DB.prepare("UPDATE rag_documents SET status='failed',updated_at=? WHERE id=? AND user_id=?").bind(new Date().toISOString(),documentId,userId).run().catch(()=>{});
  throw error;
 }
 return {documentId,chunkCount:rows.length,alreadyIndexed:false};
}
export async function searchRagKnowledge(env,{userId,query,limit=8,rerank=true}={}){
 requireDb(env?.DB);requireUser(userId);
 const text=String(query??"").trim();
 if(!text||text.length>2000)throw new RangeError("RAG query must contain 1 to 2000 characters");
 if(!env.AI||typeof env.AI.run!=="function"||!env.RAG_VECTORIZE||typeof env.RAG_VECTORIZE.query!=="function")throw new Error("RAG semantic search is not configured");
 const safeLimit=Math.max(1,Math.min(MAX_RAG_RESULTS,Number(limit)||8));
 const [queryEmbedding,keywordResult]=await Promise.all([
  env.AI.run(EMBEDDING_MODEL,{text:[text]}),
  env.DB.prepare("SELECT c.id,c.content,d.title,d.source_name AS sourceName,d.source_url AS sourceUrl,d.source_date AS sourceDate,d.language,d.license_status AS licenseStatus,d.source_type AS sourceType,bm25(rag_chunks_fts) AS lexicalScore FROM rag_chunks_fts JOIN rag_chunks c ON c.id=rag_chunks_fts.chunk_id JOIN rag_documents d ON d.id=c.document_id WHERE rag_chunks_fts MATCH ? AND c.user_id=? AND d.user_id=? AND d.status='indexed' ORDER BY bm25(rag_chunks_fts) LIMIT ?").bind(buildFtsQuery(text),userId,userId,safeLimit*3).all()
 ]);
 const [queryVector]=extractVectors(queryEmbedding,1);
 const vectorResult=await env.RAG_VECTORIZE.query(queryVector,{topK:safeLimit*3,filter:{user_id:userId},returnMetadata:"all"});
 const vectorMatches=(vectorResult?.matches||[]).map(match=>({id:String(match.metadata?.chunk_id||match.id),vectorScore:Number(match.score)||0}));
 const keywordMatches=(keywordResult?.results||[]).map(row=>({id:row.id,...row}));
 const fused=reciprocalRankFusion(vectorMatches,keywordMatches,{limit:safeLimit*3});
 if(!fused.length)return {results:[],retrieval:"hybrid",reranked:false};
 const ids=fused.map(item=>item.id),placeholders=ids.map(()=>"?").join(",");
 const rows=await env.DB.prepare("SELECT c.id,c.content,d.title,d.source_name AS sourceName,d.source_url AS sourceUrl,d.source_date AS sourceDate,d.language,d.license_status AS licenseStatus,d.source_type AS sourceType,d.id AS documentId FROM rag_chunks c JOIN rag_documents d ON d.id=c.document_id WHERE c.user_id=? AND d.user_id=? AND d.status='indexed' AND c.id IN ("+placeholders+")").bind(userId,userId,...ids).all();
 const byId=new Map((rows?.results||[]).map(row=>[row.id,row]));
 let results=fused.map(item=>byId.get(item.id)).filter(Boolean),reranked=false;
 if(rerank&&results.length>1){
  try{
   const ranked=await env.AI.run(RERANKER_MODEL,{query:text,top_k:Math.min(safeLimit,results.length),contexts:results.map(row=>({text:row.content}))});
   const scores=Array.isArray(ranked?.response)?ranked.response:[];
   if(scores.length){results=results.map((row,index)=>({...row,rerankScore:Number(scores.find(score=>score.id===index)?.score)||0})).sort((a,b)=>b.rerankScore-a.rerankScore);reranked=true;}
  }catch(error){console.warn("RAG_RERANK_FALLBACK",String(error?.message||"unknown").slice(0,120));}
 }
 return {results:results.slice(0,safeLimit),retrieval:"hybrid",reranked};
}
export async function listRagDocuments(db,{userId,limit=50}={}){
 requireDb(db);requireUser(userId);
 const safeLimit=Math.max(1,Math.min(100,Number(limit)||50));
 const result=await db.prepare("SELECT id,title,source_name AS sourceName,source_type AS sourceType,source_url AS sourceUrl,source_date AS sourceDate,language,license_status AS licenseStatus,chunk_count AS chunkCount,status,created_at AS createdAt,updated_at AS updatedAt FROM rag_documents WHERE user_id=? AND status<>'deleted' ORDER BY updated_at DESC LIMIT ?").bind(userId,safeLimit).all();
 return Array.isArray(result?.results)?result.results:[];
}
export async function deleteRagDocument(env,{userId,documentId}={}){
 requireDb(env?.DB);requireUser(userId);
 if(typeof documentId!=="string"||!/^[0-9a-f-]{36}$/i.test(documentId))throw new TypeError("Valid document ID required");
 const document=await env.DB.prepare("SELECT id FROM rag_documents WHERE id=? AND user_id=? AND status<>'deleted' LIMIT 1").bind(documentId,userId).first();
 if(!document)return {deleted:false};
 const chunks=await env.DB.prepare("SELECT id FROM rag_chunks WHERE document_id=? AND user_id=?").bind(documentId,userId).all();
 const ids=(chunks?.results||[]).map(row=>row.id).filter(id=>typeof id==="string");
 if(ids.length){
  if(!env.RAG_VECTORIZE||typeof env.RAG_VECTORIZE.deleteByIds!=="function")throw new Error("RAG vector deletion is not configured");
  await env.RAG_VECTORIZE.deleteByIds(ids);
 }
 await env.DB.batch([
  env.DB.prepare("DELETE FROM rag_chunks_fts WHERE document_id=? AND user_id=?").bind(documentId,userId),
  env.DB.prepare("DELETE FROM rag_documents WHERE id=? AND user_id=?").bind(documentId,userId)
 ]);
 return {deleted:true,deletedChunks:ids.length};
}
export async function saveRagFeedback(db,{userId,answerId,type,correction=null}={}){
 requireDb(db);requireUser(userId);
 if(typeof answerId!=="string"||!/^[0-9a-f-]{36}$/i.test(answerId))throw new TypeError("Valid answer ID required");
 if(!["helpful","unhelpful","correction"].includes(type))throw new TypeError("Unsupported feedback type");
 const text=type==="correction"?String(correction||"").trim():null;
 if(type==="correction"&&(!text||text.length>2000))throw new RangeError("Correction must contain 1 to 2000 characters");
 const id=safeUuid();
 await db.prepare("INSERT INTO rag_feedback(id,user_id,answer_id,type,correction,created_at) VALUES(?,?,?,?,?,?)").bind(id,userId,answerId,type,text,new Date().toISOString()).run();
 return {id,type};
}
