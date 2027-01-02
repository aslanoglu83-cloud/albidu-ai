import {chunkRagText,sha256Hex,validateEmbedding,reciprocalRankFusion} from "./rag-core.mjs";

const EMBEDDING_MODEL="@cf/baai/bge-m3";
const RERANKER_MODEL="@cf/baai/bge-reranker-base";
const VECTOR_DIMENSIONS=1024;
const MAX_RESULTS=12;

function requireDb(db){if(!db||typeof db.prepare!=="function"||typeof db.batch!=="function")throw new TypeError("RAG database unavailable");}
function requireAdmin(admin){if(admin!==true)throw new TypeError("Administrator authorization required");}
function clean(value,max=1000){return String(value??"").replace(/\u0000/g,"").trim().slice(0,max);}
function uuid(){return crypto.randomUUID();}
function ftsQuery(query){const terms=[...new Set((String(query).normalize("NFKC").match(/[\p{L}\p{N}_-]{2,}/gu)||[]).map(x=>x.slice(0,64)))].slice(0,16);if(!terms.length)throw new TypeError("Search query must contain a meaningful term");return terms.map(x=>'"'+x.replace(/"/g,'""')+'"').join(" OR ");}
function vectorsFrom(result,expected){let values=result?.data??result?.embeddings??result?.result?.data??result?.result?.embeddings??result;if(Array.isArray(values)&&values.length===VECTOR_DIMENSIONS&&values.every(x=>typeof x==="number"))values=[values];if(Array.isArray(values)&&values.every(x=>x&&typeof x==="object"&&!Array.isArray(x)))values=values.map(x=>x.embedding??x.values??x.vector);if(!Array.isArray(values)||values.length!==expected)throw new Error("Embedding provider returned an unexpected vector count");return values.map(x=>validateEmbedding(x,{dimensions:VECTOR_DIMENSIONS}));}
function canonicalHttps(value){let url;try{url=new URL(clean(value,2048));}catch{throw new TypeError("Canonical source URL must be valid HTTPS");}if(url.protocol!=="https:"||url.username||url.password)throw new TypeError("Canonical source URL must use HTTPS without credentials");url.hash="";return url.toString();}

export async function registerSharedRagSource(db,{admin=false,sourceName,canonicalUrl,sourceType,licenseStatus,licenseReference,language="und"}={}){
 requireDb(db);requireAdmin(admin);
 const name=clean(sourceName,160),url=canonicalHttps(canonicalUrl),type=clean(sourceType,20),license=clean(licenseStatus,30),reference=clean(licenseReference,1000),lang=clean(language,20)||"und";
 if(!name||!reference)throw new TypeError("Source name and license evidence are required");
 if(!["official","research","web"].includes(type))throw new TypeError("Unsupported shared source type");
 if(!["owned","public_domain","licensed"].includes(license))throw new TypeError("Explicit reuse permission is required");
 if(!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$|^und$/.test(lang))throw new TypeError("Invalid BCP-47 language tag");
 const now=new Date().toISOString(),id=uuid(),host=new URL(url).hostname.toLowerCase();
 await db.prepare("INSERT INTO rag_source_registry(id,source_name,canonical_url,allowed_host,source_type,license_status,license_reference,language,enabled,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,0,?,?)").bind(id,name,url,host,type,license,reference,lang,now,now).run();
 return {id,sourceName:name,canonicalUrl:url,allowedHost:host,sourceType:type,licenseStatus:license,enabled:false};
}

export async function setSharedRagSourceEnabled(db,{admin=false,adminUserId=null,sourceId,enabled}={}){
 requireDb(db);requireAdmin(admin);
 if(typeof adminUserId!=="string"||!adminUserId.trim()||adminUserId.length>128)throw new TypeError("Administrator identity is required for source review audit");
 if(typeof sourceId!=="string"||!/^[0-9a-f-]{36}$/i.test(sourceId)||typeof enabled!=="boolean")throw new TypeError("Valid source ID and enabled flag required");
 const row=await db.prepare("SELECT id FROM rag_source_registry WHERE id=? LIMIT 1").bind(sourceId).first();
 if(!row)return {updated:false};
 const now=new Date().toISOString();
 const nextCheckAt=enabled?new Date(Date.now()+7*24*60*60*1000).toISOString():null;
 await db.prepare("UPDATE rag_source_registry SET enabled=?,reviewed_by=?,reviewed_at=?,next_check_at=?,updated_at=? WHERE id=?").bind(enabled?1:0,clean(adminUserId,128),now,nextCheckAt,now,sourceId).run();
 return {updated:true,enabled};
}

export async function ingestSharedRagDocument(env,{admin=false,sourceId,title,sourceDate=null,text}={}){
 requireAdmin(admin);requireDb(env?.DB);
 if(!env.AI||typeof env.AI.run!=="function"||!env.RAG_VECTORIZE||typeof env.RAG_VECTORIZE.upsert!=="function")throw new Error("Shared RAG embedding or vector index unavailable");
 if(typeof sourceId!=="string"||!/^[0-9a-f-]{36}$/i.test(sourceId))throw new TypeError("Valid approved source ID required");
 const source=await env.DB.prepare("SELECT * FROM rag_source_registry WHERE id=? AND enabled=1 LIMIT 1").bind(sourceId).first();
 if(!source)throw new TypeError("Shared source is not approved and enabled");
 const documentTitle=clean(title,200),content=String(text??"").replace(/\r\n?/g,"\n").trim();
 if(!documentTitle||!content||content.length>100000)throw new RangeError("Document title and 1–100000 characters are required");
 if(sourceDate&&Number.isNaN(Date.parse(sourceDate)))throw new TypeError("Invalid source publication date");
 const contentHash=await sha256Hex(content),existing=await env.DB.prepare("SELECT id,content_hash FROM rag_shared_documents WHERE source_registry_id=? AND source_url=? ORDER BY updated_at DESC LIMIT 1").bind(sourceId,source.canonical_url).first();
 if(existing?.content_hash===contentHash){const current=await env.DB.prepare("SELECT status,chunk_count FROM rag_shared_documents WHERE id=?").bind(existing.id).first();if(current?.status==="indexed")return {documentId:existing.id,chunkCount:current.chunk_count,alreadyIndexed:true};}
 const chunks=chunkRagText(content);if(chunks.length>100)throw new RangeError("A document may contain at most 100 chunks");
 const embeddings=vectorsFrom(await env.AI.run(EMBEDDING_MODEL,{text:chunks.map(x=>x.content)}),chunks.length);
 const oldId=existing?.id||uuid(),now=new Date().toISOString();
 const oldRows=existing?await env.DB.prepare("SELECT id FROM rag_shared_chunks WHERE document_id=?").bind(oldId).all():{results:[]};
 const oldVectorIds=(oldRows?.results||[]).map(x=>x.id).filter(Boolean);
 const rows=chunks.map((chunk,index)=>({id:uuid(),chunk,hash:null,vector:embeddings[index]}));
 for(const row of rows)row.hash=await sha256Hex(row.chunk.content);
 let databaseCommitted=false,staleVectorCleanup=true;
 try{
  // Stage new vectors first. Existing indexed chunks remain available until the D1 commit succeeds.
  await env.RAG_VECTORIZE.upsert(rows.map(row=>({id:row.id,values:row.vector,metadata:{scope:"shared",source_registry_id:sourceId,shared_document_id:oldId,shared_chunk_id:row.id,language:source.language,source_type:source.source_type}})));
  const documentStatement=existing
   ? env.DB.prepare("UPDATE rag_shared_documents SET title=?,source_date=?,fetched_at=?,content_hash=?,embedding_model=?,chunking_version='rag-chunk-v1',chunk_count=?,status='indexed',updated_at=? WHERE id=?")
     .bind(documentTitle,sourceDate?new Date(sourceDate).toISOString():null,now,contentHash,EMBEDDING_MODEL,rows.length,now,oldId)
   : env.DB.prepare("INSERT INTO rag_shared_documents(id,source_registry_id,title,source_name,source_type,source_url,source_date,fetched_at,language,license_status,license_reference,content_hash,embedding_model,chunking_version,chunk_count,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'rag-chunk-v1',?,'indexed',?,?)")
     .bind(oldId,sourceId,documentTitle,source.source_name,source.source_type,source.canonical_url,sourceDate?new Date(sourceDate).toISOString():null,now,source.language,source.license_status,source.license_reference,contentHash,EMBEDDING_MODEL,rows.length,now,now);
  const inserts=rows.map(row=>env.DB.prepare("INSERT INTO rag_shared_chunks(id,document_id,chunk_index,content,char_start,char_end,content_hash,embedding_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(row.id,oldId,row.chunk.index,row.chunk.content,row.chunk.start,row.chunk.end,row.hash,row.id,now));
  const fts=rows.map(row=>env.DB.prepare("INSERT INTO rag_shared_chunks_fts(chunk_id,document_id,title,source_name,content) VALUES(?,?,?,?,?)").bind(row.id,oldId,documentTitle,source.source_name,row.chunk.content));
  await env.DB.batch([documentStatement,env.DB.prepare("DELETE FROM rag_shared_chunks_fts WHERE document_id=?").bind(oldId),env.DB.prepare("DELETE FROM rag_shared_chunks WHERE document_id=?").bind(oldId),...inserts,...fts]);
  databaseCommitted=true;
  // Remove old vectors only after the replacement rows are committed.
  if(oldVectorIds.length){try{if(typeof env.RAG_VECTORIZE.deleteByIds!=="function")throw new Error("Vector index cannot safely replace old shared chunks");await env.RAG_VECTORIZE.deleteByIds(oldVectorIds);}catch(error){staleVectorCleanup=false;console.warn("SHARED_RAG_OLD_VECTOR_CLEANUP_PENDING",clean(error?.message||"unknown",120));}}
 }catch(error){
  // Best-effort cleanup of newly staged vectors; the prior indexed D1 rows remain intact if the batch failed.
  if(!databaseCommitted)await env.RAG_VECTORIZE.deleteByIds?.(rows.map(row=>row.id)).catch(()=>{});
  throw error;
 }
 return {documentId:oldId,chunkCount:rows.length,alreadyIndexed:false,staleVectorCleanup};
}

export async function searchSharedRagKnowledge(env,{query,limit=8,rerank=true}={}){
 requireDb(env?.DB);
 const text=String(query??"").trim();if(!text||text.length>2000)throw new RangeError("RAG query must contain 1 to 2000 characters");
 if(!env.AI||typeof env.AI.run!=="function"||!env.RAG_VECTORIZE||typeof env.RAG_VECTORIZE.query!=="function")throw new Error("Shared RAG semantic search unavailable");
 const take=Math.max(1,Math.min(MAX_RESULTS,Number(limit)||8));
 const [embedded,lexical]=await Promise.all([
  env.AI.run(EMBEDDING_MODEL,{text:[text]}),
  env.DB.prepare("SELECT c.id,c.content,d.title,d.source_name AS sourceName,d.source_url AS sourceUrl,d.source_date AS sourceDate,d.language,d.license_status AS licenseStatus,d.license_reference AS licenseReference,d.source_type AS sourceType,bm25(rag_shared_chunks_fts) AS lexicalScore FROM rag_shared_chunks_fts JOIN rag_shared_chunks c ON c.id=rag_shared_chunks_fts.chunk_id JOIN rag_shared_documents d ON d.id=c.document_id JOIN rag_source_registry sr ON sr.id=d.source_registry_id AND sr.enabled=1 WHERE rag_shared_chunks_fts MATCH ? AND d.status='indexed' ORDER BY bm25(rag_shared_chunks_fts) LIMIT ?").bind(ftsQuery(text),take*3).all()
 ]);
 const [queryVector]=vectorsFrom(embedded,1);
 const semantic=await env.RAG_VECTORIZE.query(queryVector,{topK:take*3,filter:{scope:"shared"},returnMetadata:"all"});
 const vectorMatches=(semantic?.matches||[]).filter(x=>x.metadata?.scope==="shared").map(x=>({id:String(x.metadata?.shared_chunk_id||x.id),vectorScore:Number(x.score)||0}));
 const keywordMatches=(lexical?.results||[]).map(x=>({id:x.id,...x}));
 const fused=reciprocalRankFusion(vectorMatches,keywordMatches,{limit:take*3});if(!fused.length)return {results:[],retrieval:"shared-hybrid",reranked:false};
 const ids=fused.map(x=>x.id),marks=ids.map(()=>"?").join(",");
 const loaded=await env.DB.prepare("SELECT c.id,c.content,d.id AS documentId,d.title,d.source_name AS sourceName,d.source_url AS sourceUrl,d.source_date AS sourceDate,d.language,d.license_status AS licenseStatus,d.license_reference AS licenseReference,d.source_type AS sourceType FROM rag_shared_chunks c JOIN rag_shared_documents d ON d.id=c.document_id JOIN rag_source_registry sr ON sr.id=d.source_registry_id AND sr.enabled=1 WHERE d.status='indexed' AND c.id IN ("+marks+")").bind(...ids).all();
 let results=fused.map(x=>(loaded?.results||[]).find(row=>row.id===x.id)).filter(Boolean),reranked=false;
 if(rerank&&results.length>1){try{const ranked=await env.AI.run(RERANKER_MODEL,{query:text,top_k:Math.min(take,results.length),contexts:results.map(row=>({text:row.content}))});const scores=Array.isArray(ranked?.response)?ranked.response:[];if(scores.length){results=results.map((row,index)=>({...row,rerankScore:Number(scores.find(x=>x.id===index)?.score)||0})).sort((a,b)=>b.rerankScore-a.rerankScore);reranked=true;}}catch(error){console.warn("SHARED_RAG_RERANK_FALLBACK",clean(error?.message||"unknown",120));}}
 return {results:results.slice(0,take),retrieval:"shared-hybrid",reranked};
}

export async function listSharedRagInventory(db,{admin=false}={}){
 requireDb(db);requireAdmin(admin);
 const sources=await db.prepare("SELECT id,source_name AS sourceName,canonical_url AS canonicalUrl,source_type AS sourceType,license_status AS licenseStatus,language,enabled,reviewed_by AS reviewedBy,reviewed_at AS reviewedAt,next_check_at AS nextCheckAt,last_checked_at AS lastCheckedAt FROM rag_source_registry ORDER BY created_at DESC LIMIT 200").all();
 const documents=await db.prepare("SELECT id,source_registry_id AS sourceId,title,source_name AS sourceName,source_url AS sourceUrl,source_date AS sourceDate,license_status AS licenseStatus,chunk_count AS chunkCount,status,updated_at AS updatedAt FROM rag_shared_documents ORDER BY updated_at DESC LIMIT 200").all();
 return {sources:sources?.results||[],documents:documents?.results||[]};
}
export async function deleteSharedRagDocument(env,{admin=false,documentId}={}){
 requireAdmin(admin);requireDb(env?.DB);
 if(typeof documentId!=="string"||!/^[0-9a-f-]{36}$/i.test(documentId))throw new TypeError("Valid shared document ID required");
 const document=await env.DB.prepare("SELECT id FROM rag_shared_documents WHERE id=? AND status<>'deleted' LIMIT 1").bind(documentId).first();
 if(!document)return {deleted:false,deletedChunks:0};
 const chunks=await env.DB.prepare("SELECT id FROM rag_shared_chunks WHERE document_id=?").bind(documentId).all();
 const ids=(chunks?.results||[]).map(row=>row.id).filter(id=>typeof id==="string");
 if(ids.length){if(!env.RAG_VECTORIZE||typeof env.RAG_VECTORIZE.deleteByIds!=="function")throw new Error("Shared vector deletion is not configured");await env.RAG_VECTORIZE.deleteByIds(ids);}
 await env.DB.batch([
  env.DB.prepare("DELETE FROM rag_shared_chunks_fts WHERE document_id=?").bind(documentId),
  env.DB.prepare("DELETE FROM rag_shared_documents WHERE id=?").bind(documentId)
 ]);
 return {deleted:true,deletedChunks:ids.length};
}
