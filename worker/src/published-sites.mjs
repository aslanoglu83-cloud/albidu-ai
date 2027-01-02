const initialized = new WeakSet();
const CREATE_SITES = "CREATE TABLE IF NOT EXISTS published_sites (project_id TEXT PRIMARY KEY NOT NULL,user_id TEXT NOT NULL,slug TEXT NOT NULL UNIQUE,title TEXT NOT NULL,html TEXT NOT NULL,css TEXT NOT NULL,js TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,status TEXT NOT NULL CHECK(status IN ('published','unpublished')),created_at TEXT NOT NULL,updated_at TEXT NOT NULL)";
const CREATE_VERSIONS = "CREATE TABLE IF NOT EXISTS published_site_versions (project_id TEXT NOT NULL,user_id TEXT NOT NULL,version INTEGER NOT NULL,title TEXT NOT NULL,html TEXT NOT NULL,css TEXT NOT NULL,js TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(project_id,version))";
const CREATE_INDEX = "CREATE INDEX IF NOT EXISTS published_sites_user_updated_idx ON published_sites(user_id,updated_at DESC)";
function requireDb(db){if(!db||typeof db.prepare!=="function"||typeof db.batch!=="function")throw new TypeError("Publishing database unavailable");}
function requireUserId(id){if(typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id))throw new TypeError("Valid user ID required");}
function validateProject(p){
 if(!p||typeof p!=="object"||Array.isArray(p))throw new TypeError("Project payload required");
 const projectId=String(p.projectId||"").trim(),title=String(p.title||"").trim();
 const html=typeof p.html==="string"?p.html:"",css=typeof p.css==="string"?p.css:"",js=typeof p.js==="string"?p.js:"";
 if(!/^[0-9a-f-]{36}$/i.test(projectId))throw new TypeError("Valid project ID required");
 if(!title||title.length>160)throw new RangeError("Project title must be between 1 and 160 characters");
 if(html.length>90000||css.length>45000||js.length>45000||html.length+css.length+js.length>160000)throw new RangeError("Published project exceeds the 160 KB source limit");
 if(!html.trim())throw new TypeError("Project HTML is required");
 return {projectId,title,html,css,js};
}
export async function ensurePublishingSchema(db){
 requireDb(db);if(initialized.has(db))return;
 await db.batch([db.prepare(CREATE_SITES),db.prepare(CREATE_VERSIONS),db.prepare(CREATE_INDEX)]);
 initialized.add(db);
}
export async function publishSite(db,{userId,project}={}){
 requireDb(db);requireUserId(userId);const p=validateProject(project);await ensurePublishingSchema(db);
 const now=new Date().toISOString(),slug=crypto.randomUUID().replace(/-/g,"").slice(0,24);
 const results=await db.batch([
  db.prepare("INSERT INTO published_site_versions (project_id,user_id,version,title,html,css,js,created_at) SELECT project_id,user_id,version,title,html,css,js,updated_at FROM published_sites WHERE project_id=? AND user_id=?").bind(p.projectId,userId),
  db.prepare("INSERT INTO published_sites (project_id,user_id,slug,title,html,css,js,version,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,1,'published',?,?) ON CONFLICT(project_id) DO UPDATE SET title=excluded.title,html=excluded.html,css=excluded.css,js=excluded.js,version=published_sites.version+1,status='published',updated_at=excluded.updated_at WHERE published_sites.user_id=excluded.user_id").bind(p.projectId,userId,slug,p.title,p.html,p.css,p.js,now,now)
 ]);
 if(Number(results?.[1]?.meta?.changes||0)!==1)throw new Error("Published project ownership conflict");
 const result=await db.prepare("SELECT project_id AS projectId,slug,title,version,status,created_at AS createdAt,updated_at AS updatedAt FROM published_sites WHERE project_id=? AND user_id=?").bind(p.projectId,userId).all();
 const site=result?.results?.[0];if(!site)throw new Error("Published project could not be read after save");return site;
}
export async function unpublishSite(db,{userId,projectId}={}){
 requireDb(db);requireUserId(userId);if(typeof projectId!=="string"||!/^[0-9a-f-]{36}$/i.test(projectId))throw new TypeError("Valid project ID required");
 await ensurePublishingSchema(db);
 const result=await db.prepare("UPDATE published_sites SET status='unpublished',updated_at=? WHERE project_id=? AND user_id=? AND status='published'").bind(new Date().toISOString(),projectId,userId).run();
 return Number(result?.meta?.changes||0)===1;
}
export async function listPublishedSites(db,{userId}={}){
 requireDb(db);requireUserId(userId);await ensurePublishingSchema(db);
 const result=await db.prepare("SELECT project_id AS projectId,slug,title,version,status,created_at AS createdAt,updated_at AS updatedAt FROM published_sites WHERE user_id=? ORDER BY updated_at DESC").bind(userId).all();
 return Array.isArray(result?.results)?result.results:[];
}
export async function getPublishedSiteBySlug(db,slug){
 requireDb(db);if(typeof slug!=="string"||!/^[a-f0-9]{24}$/i.test(slug))return null;await ensurePublishingSchema(db);
 const result=await db.prepare("SELECT slug,title,html,css,js,version,updated_at AS updatedAt FROM published_sites WHERE slug=? AND status='published' LIMIT 1").bind(slug).all();
 return result?.results?.[0]||null;
}
export async function listPublishedSiteVersions(db,{userId,projectId}={}){
 requireDb(db);requireUserId(userId);if(typeof projectId!=="string"||!/^[0-9a-f-]{36}$/i.test(projectId))throw new TypeError("Valid project ID required");await ensurePublishingSchema(db);
 const result=await db.prepare("SELECT version,title,created_at AS createdAt FROM published_site_versions WHERE project_id=? AND user_id=? UNION ALL SELECT version,title,updated_at AS createdAt FROM published_sites WHERE project_id=? AND user_id=? ORDER BY version DESC LIMIT 50").bind(projectId,userId,projectId,userId).all();
 return Array.isArray(result?.results)?result.results:[];
}
export async function restorePublishedSiteVersion(db,{userId,projectId,version}={}){
 requireDb(db);requireUserId(userId);if(!Number.isSafeInteger(version)||version<1)throw new TypeError("Valid project version required");
 await ensurePublishingSchema(db);
 const result=await db.prepare("SELECT title,html,css,js FROM published_site_versions WHERE project_id=? AND user_id=? AND version=?").bind(projectId,userId,version).all();
 const old=result?.results?.[0];if(!old)throw new Error("Project version not found");
 return publishSite(db,{userId,project:{projectId,title:old.title,html:old.html,css:old.css,js:old.js}});
}
