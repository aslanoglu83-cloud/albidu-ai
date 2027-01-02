import assert from "node:assert/strict";
import {
  listWorkspaceItems,
  listWorkspaceItemSummaries,
  getWorkspaceItem,
  saveWorkspaceItem,
  deleteWorkspaceItem
} from "../src/workspace-store.mjs";

const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ITEM_A = "11111111-1111-4111-8111-111111111111";
const ITEM_B = "22222222-2222-4222-8222-222222222222";
const ITEM_C = "33333333-3333-4333-8333-333333333333";

class FakeD1 {
  rows = [];
  batches = 0;
  async batch() { this.batches++; return []; }
  prepare(sql) {
    const db = this;
    return {
      bind(...args) {
        return {
          async all() {
            if (!sql.includes("SELECT")) throw new Error("Unexpected all query");
            if (sql.includes("WHERE id=? AND user_id=? AND kind=?")) {
              const [id,userId,kind] = args;
              const row = db.rows.find(item => item.id === id && item.user_id === userId && item.kind === kind);
              return {results: row ? [{id:row.id,kind:row.kind,title:row.title,body:row.body,updatedAt:row.updated_at}] : []};
            }
            if (sql.includes("SELECT id,kind,title,updated_at AS updatedAt")) {
              const hasKind = sql.includes("AND kind=?");
              const [userId,kindOrLimit,maybeLimit] = args;
              const kind = hasKind ? kindOrLimit : null;
              const limit = hasKind ? maybeLimit : kindOrLimit;
              const rows = db.rows.filter(row => row.user_id === userId && (!kind || row.kind === kind)).slice(0,limit);
              return {results: rows.map(({id,kind,title,updated_at}) => ({id,kind,title,updatedAt:updated_at}))};
            }
            const [userId, kind] = args;
            const rows = db.rows.filter(row => row.user_id === userId && (!kind || row.kind === kind));
            return {results: rows.map(({id,kind,title,body,updated_at}) => ({id,kind,title,body,updatedAt:updated_at}))};
          },
          async run() {
            if (sql.includes("INSERT INTO workspace_items")) {
              const [id,user_id,kind,title,body,updated_at] = args;
              const existing = db.rows.find(row => row.id === id);
              if (existing && (existing.user_id !== user_id || existing.kind !== kind)) return {meta:{changes:0}};
              if (existing) Object.assign(existing,{title,body,updated_at});
              else db.rows.push({id,user_id,kind,title,body,updated_at});
              return {meta:{changes:1}};
            }
            if (sql.includes("DELETE FROM workspace_items")) {
              const [id,user_id,kind] = args;
              const index = db.rows.findIndex(row => row.id === id && row.user_id === user_id && row.kind === kind);
              if (index < 0) return {meta:{changes:0}};
              db.rows.splice(index,1);
              return {meta:{changes:1}};
            }
            throw new Error("Unexpected run query: " + sql);
          }
        };
      }
    };
  }
}

const db = new FakeD1();
const date = "2027-01-02T12:00:00.000Z";
await saveWorkspaceItem(db,{userId:USER_A,item:{id:ITEM_A,kind:"projects",title:"A project",body:"private A",updatedAt:date}});
await saveWorkspaceItem(db,{userId:USER_B,item:{id:ITEM_B,kind:"projects",title:"B project",body:"private B",updatedAt:date}});
await saveWorkspaceItem(db,{userId:USER_A,item:{id:ITEM_C,kind:"visualizations",title:"Sales chart",body:"{}",updatedAt:date}});
assert.equal(db.batches,1,"workspace D1 schema is initialized once");
assert.deepEqual((await listWorkspaceItems(db,{userId:USER_A})).map(x=>x.title),["A project","Sales chart"]);
assert.deepEqual((await listWorkspaceItems(db,{userId:USER_B})).map(x=>x.title),["B project"]);
assert.equal((await listWorkspaceItems(db,{userId:USER_A,kind:"library"})).length,0);
assert.equal((await listWorkspaceItems(db,{userId:USER_A,kind:"visualizations"}))[0].title,"Sales chart");
const summaries=await listWorkspaceItemSummaries(db,{userId:USER_A,kind:"projects",limit:10});
assert.equal(summaries.length,1);
assert.equal(Object.hasOwn(summaries[0],"body"),false,"workspace summary must not return project bodies");
assert.equal((await getWorkspaceItem(db,{userId:USER_A,id:ITEM_A,kind:"projects"})).body,"private A");
assert.equal(await getWorkspaceItem(db,{userId:USER_B,id:ITEM_A,kind:"projects"}),null,"workspace item must be isolated by user");

assert.equal((await listWorkspaceItems(db,{userId:USER_B,kind:"visualizations"})).length,0,"visualization records are also account-scoped");

await saveWorkspaceItem(db,{userId:USER_A,item:{id:ITEM_A,kind:"projects",title:"A project updated",body:"updated body",updatedAt:"2027-01-02T13:00:00.000Z"}});
assert.equal((await listWorkspaceItems(db,{userId:USER_A}))[0].title,"A project updated");
assert.equal(await deleteWorkspaceItem(db,{userId:USER_B,id:ITEM_A,kind:"projects"}),false,"another account cannot delete the item");
await assert.rejects(
  saveWorkspaceItem(db,{userId:USER_B,item:{id:ITEM_A,kind:"projects",title:"takeover",body:"",updatedAt:date}}),
  /ownership conflict/
);
assert.equal((await listWorkspaceItems(db,{userId:USER_A}))[0].title,"A project updated");
assert.equal(await deleteWorkspaceItem(db,{userId:USER_A,id:ITEM_A,kind:"projects"}),true);
assert.equal((await listWorkspaceItems(db,{userId:USER_A,kind:"projects"})).length,0);
assert.equal((await listWorkspaceItems(db,{userId:USER_A,kind:"visualizations"})).length,1);

await assert.rejects(saveWorkspaceItem(db,{userId:USER_A,item:{id:ITEM_B,kind:"unknown",title:"x",body:""}}),/Unsupported/);
await assert.rejects(saveWorkspaceItem(db,{userId:USER_A,item:{id:ITEM_B,kind:"code",title:"",body:""}}),/title/);
await assert.rejects(saveWorkspaceItem(db,{userId:USER_A,item:{id:ITEM_B,kind:"code",title:"large",body:"x".repeat(100001)}}),/100000/);
await assert.rejects(listWorkspaceItems(db,{userId:"not-a-user-id"}),/Valid user ID/);

console.log("WORKSPACE_STORE_PASSED: D1 cloud persistence, owner scoping, safe upsert, delete isolation and input bounds.");
