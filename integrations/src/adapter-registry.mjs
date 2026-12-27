import { assertSafeToolInvocation } from "./permission-policy.mjs";
const REQUIRED=["health","discoverTools","invoke"];
export function validateAdapter(adapter) {
 if(!adapter||typeof adapter.id!=="string"||!/^[a-z][a-z0-9-]{1,60}$/.test(adapter.id)) throw new TypeError("Adapter requires a valid id.");
 for(const method of REQUIRED) if(typeof adapter[method]!=="function") throw new TypeError("Adapter "+adapter.id+" is missing "+method+"().");
 return adapter;
}
export class AdapterRegistry {
 #adapters=new Map();
 register(adapter) { validateAdapter(adapter); if(this.#adapters.has(adapter.id)) throw new Error("Adapter already registered: "+adapter.id); this.#adapters.set(adapter.id,adapter); return this; }
 get(id) { return this.#adapters.get(id)||null; }
 list() { return [...this.#adapters.keys()].sort(); }
 async invoke({integrationId,toolName,permission,input,context}) {
  const adapter=this.get(integrationId); if(!adapter) throw new Error("Integration adapter is not installed.");
  if(!context?.userId||!Array.isArray(context.grantedPermissions)) throw new Error("Authenticated user and permission context are required.");
  assertSafeToolInvocation({tool:toolName,permission,grantedPermissions:context.grantedPermissions,approvedHighRisk:context.approvedHighRisk||[]});
  return adapter.invoke({toolName,input,context});
 }
}
