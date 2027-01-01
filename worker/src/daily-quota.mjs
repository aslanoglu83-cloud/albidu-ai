const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS usage_events (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 usage_date TEXT NOT NULL,
 usage_type TEXT NOT NULL CHECK (usage_type IN ('chat','image')),
 status TEXT NOT NULL CHECK (status IN ('reserved','charged')),
 created_at INTEGER NOT NULL
)
`;
const CREATE_INDEX_SQL = `
CREATE INDEX IF NOT EXISTS usage_events_user_day_type_idx
 ON usage_events (user_id,usage_date,usage_type,status,created_at)
`;
const initializedDatabases = new WeakSet();

async function ensureDailyUsageSchema(db) {
 if (initializedDatabases.has(db)) return;
 if (!db || typeof db.batch !== "function") throw new TypeError("D1 schema initialization unavailable");
 await db.batch([
  db.prepare(CREATE_TABLE_SQL),
  db.prepare(CREATE_INDEX_SQL)
 ]);
 initializedDatabases.add(db);
}

const RESERVE_SQL = `
INSERT INTO usage_events (id, user_id, usage_date, usage_type, status, created_at)
SELECT ?, ?, ?, ?, 'reserved', ?
WHERE (
 SELECT COUNT(*) FROM usage_events
 WHERE user_id = ? AND usage_date = ? AND usage_type = ?
 AND (status = 'charged' OR (status = 'reserved' AND created_at >= ?))
) < ?
RETURNING id
`;
const COUNT_SQL = `
SELECT COUNT(*) AS used FROM usage_events
WHERE user_id = ? AND usage_date = ? AND usage_type = ?
AND (status = 'charged' OR (status = 'reserved' AND created_at >= ?))
`;
function localDateKey(timeZone, now) {
 let parts;
 try { parts = new Intl.DateTimeFormat("en-CA",{timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(now)); }
 catch { throw new TypeError("Invalid time zone"); }
 const values=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 const key=`${values.year}-${values.month}-${values.day}`;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(key))throw new TypeError("Invalid local date");
 return key;
}
export async function reserveDailyUsage(db,{userId,usageType="chat",timeZone="UTC",limit=10,now=Date.now(),reservationId=crypto.randomUUID()}){
 if(!db||typeof db.prepare!=="function")throw new TypeError("D1 unavailable");
 if(typeof userId!=="string"||!userId.trim())throw new TypeError("User ID required");
 if(usageType!=="chat"&&usageType!=="image")throw new TypeError("Invalid usage type");
 if(!Number.isInteger(limit)||limit<1||limit>1000)throw new RangeError("Invalid quota limit");
 await ensureDailyUsageSchema(db);
 const date=localDateKey(timeZone,now), seconds=Math.floor(now/1000), cutoff=seconds-600;
 const inserted=await db.prepare(RESERVE_SQL).bind(reservationId,userId,date,usageType,seconds,userId,date,usageType,cutoff,limit).first();
 let countRow;
 try { countRow=await db.prepare(COUNT_SQL).bind(userId,date,usageType,cutoff).first(); }
 catch(error){
  if(inserted?.id)try{await db.prepare("DELETE FROM usage_events WHERE id = ? AND user_id = ? AND status = 'reserved'").bind(reservationId,userId).run();}catch{}
  throw error;
 }
 const used=Number(countRow?.used||0);
 return inserted?.id?{allowed:true,id:reservationId,used,limit,date}:{allowed:false,used,limit,date};
}
export async function commitDailyUsage(db,{id,userId}){
 const r=await db.prepare("UPDATE usage_events SET status = 'charged' WHERE id = ? AND user_id = ? AND status = 'reserved'").bind(id,userId).run();
 if(Number(r?.meta?.changes)!==1)throw new Error("Quota commit failed");
 return true;
}
export async function releaseDailyUsage(db,{id,userId}){
 const r=await db.prepare("DELETE FROM usage_events WHERE id = ? AND user_id = ? AND status = 'reserved'").bind(id,userId).run();
 return Number(r?.meta?.changes||0)===1;
}
