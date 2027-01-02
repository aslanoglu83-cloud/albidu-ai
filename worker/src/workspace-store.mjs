const KINDS = new Set(["projects","library","code","assistants","visualizations"]);
const initializedDatabases = new WeakSet();
const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS workspace_items (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK (kind IN ('projects','library','code','assistants','visualizations')),
 title TEXT NOT NULL,
 body TEXT NOT NULL,
 updated_at TEXT NOT NULL
)
`;
const CREATE_INDEX_SQL = `
CREATE INDEX IF NOT EXISTS workspace_items_user_kind_updated_idx
 ON workspace_items (user_id,kind,updated_at DESC)
`;

function requireDb(db) {
 if (!db || typeof db.prepare !== "function" || typeof db.batch !== "function") {
  throw new TypeError("Workspace database unavailable");
 }
}
function requireUserId(userId) {
 if (typeof userId !== "string" || !/^[0-9a-f-]{36}$/i.test(userId)) {
  throw new TypeError("Valid user ID required");
 }
}
function requireKind(kind) {
 if (!KINDS.has(kind)) throw new TypeError("Unsupported workspace item kind");
}
function normalizeItem(item) {
 if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError("Workspace item required");
 const id = String(item.id || "").trim();
 const kind = String(item.kind || "");
 const title = String(item.title || "").trim();
 const body = typeof item.body === "string" ? item.body : "";
 const updatedAt = typeof item.updatedAt === "string" && !Number.isNaN(Date.parse(item.updatedAt))
  ? new Date(item.updatedAt).toISOString()
  : new Date().toISOString();
 if (!/^[0-9a-f-]{36}$/i.test(id)) throw new TypeError("Invalid workspace item ID");
 requireKind(kind);
 if (!title || title.length > 160) throw new RangeError("Workspace title must be between 1 and 160 characters");
 if (body.length > 100000) throw new RangeError("Workspace item body exceeds 100000 characters");
 return {id,kind,title,body,updatedAt};
}

export async function ensureWorkspaceSchema(db) {
 requireDb(db);
 if (initializedDatabases.has(db)) return;
 await db.batch([db.prepare(CREATE_TABLE_SQL),db.prepare(CREATE_INDEX_SQL)]);
 initializedDatabases.add(db);
}

export async function listWorkspaceItems(db,{userId,kind=null}={}) {
 requireDb(db); requireUserId(userId);
 if (kind !== null) requireKind(kind);
 await ensureWorkspaceSchema(db);
 const query = kind
  ? "SELECT id,kind,title,body,updated_at AS updatedAt FROM workspace_items WHERE user_id = ? AND kind = ? ORDER BY updated_at DESC"
  : "SELECT id,kind,title,body,updated_at AS updatedAt FROM workspace_items WHERE user_id = ? ORDER BY updated_at DESC";
 const statement = kind ? db.prepare(query).bind(userId,kind) : db.prepare(query).bind(userId);
 const result = await statement.all();
 return Array.isArray(result?.results) ? result.results : [];
}

export async function listWorkspaceItemSummaries(db,{userId,kind=null,limit=20}={}) {
 requireDb(db); requireUserId(userId);
 if(kind!==null) requireKind(kind);
 const safeLimit=Number(limit);
 if(!Number.isSafeInteger(safeLimit)||safeLimit<1||safeLimit>50) throw new RangeError("Workspace summary limit must be between 1 and 50");
 await ensureWorkspaceSchema(db);
 const query=kind
  ? "SELECT id,kind,title,updated_at AS updatedAt FROM workspace_items WHERE user_id=? AND kind=? ORDER BY updated_at DESC LIMIT ?"
  : "SELECT id,kind,title,updated_at AS updatedAt FROM workspace_items WHERE user_id=? ORDER BY updated_at DESC LIMIT ?";
 const statement=kind?db.prepare(query).bind(userId,kind,safeLimit):db.prepare(query).bind(userId,safeLimit);
 const result=await statement.all();
 return Array.isArray(result?.results)?result.results:[];
}
export async function getWorkspaceItem(db,{userId,id,kind}={}) {
 requireDb(db); requireUserId(userId); requireKind(kind);
 if(typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id)) throw new TypeError("Invalid workspace item ID");
 await ensureWorkspaceSchema(db);
 const result=await db.prepare("SELECT id,kind,title,body,updated_at AS updatedAt FROM workspace_items WHERE id=? AND user_id=? AND kind=? LIMIT 1")
  .bind(id,userId,kind).all();
 return result?.results?.[0]||null;
}

export async function saveWorkspaceItem(db,{userId,item}={}) {
 requireDb(db); requireUserId(userId);
 const normalized = normalizeItem(item);
 await ensureWorkspaceSchema(db);
 const result = await db.prepare(`
  INSERT INTO workspace_items (id,user_id,kind,title,body,updated_at)
  VALUES (?,?,?,?,?,?)
  ON CONFLICT(id) DO UPDATE SET
   title = excluded.title,
   body = excluded.body,
   updated_at = excluded.updated_at
  WHERE workspace_items.user_id = excluded.user_id
    AND workspace_items.kind = excluded.kind
 `).bind(normalized.id,userId,normalized.kind,normalized.title,normalized.body,normalized.updatedAt).run();
 if (Number(result?.meta?.changes || 0) !== 1) throw new Error("Workspace item ownership conflict");
 return normalized;
}

export async function deleteWorkspaceItem(db,{userId,id,kind}={}) {
 requireDb(db); requireUserId(userId); requireKind(kind);
 if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new TypeError("Invalid workspace item ID");
 await ensureWorkspaceSchema(db);
 const result = await db.prepare("DELETE FROM workspace_items WHERE id = ? AND user_id = ? AND kind = ?")
  .bind(id,userId,kind).run();
 return Number(result?.meta?.changes || 0) === 1;
}
