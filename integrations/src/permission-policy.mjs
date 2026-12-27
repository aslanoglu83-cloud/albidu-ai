const HIGH_RISK = new Set(["database.rows.write","database.migrations.apply","repo.contents.write","pull_requests.write","workers.deploy","workers.settings.write","dns.write","files.content.write","sharing.create","messages.write","calendar.events.write","webhooks.manage","workflows.run"]);
export function normalizeRequestedPermissions(scopes) {
 if(!Array.isArray(scopes)) throw new TypeError("Permissions must be an array.");
 return [...new Set(scopes.map(x=>String(x).trim()).filter(Boolean))].sort();
}
export function evaluatePermissions({requested=[],granted=[],approvedHighRisk=[]}={}) {
 const req=normalizeRequestedPermissions(requested), grants=new Set(normalizeRequestedPermissions(granted)), approved=new Set(normalizeRequestedPermissions(approvedHighRisk));
 const allowed=[],denied=[];
 for(const scope of req) {
  if(!grants.has(scope)) denied.push({scope,reason:"not_granted"});
  else if(HIGH_RISK.has(scope)&&!approved.has(scope)) denied.push({scope,reason:"explicit_confirmation_required"});
  else allowed.push(scope);
 }
 return {allowed,denied,requiresConfirmation:denied.some(x=>x.reason==="explicit_confirmation_required")};
}
export function assertSafeToolInvocation({tool,permission,grantedPermissions,approvedHighRisk=[]}) {
 if(typeof tool!=="string"||!/^[a-z][a-z0-9_.-]{1,100}$/.test(tool)) throw new Error("Invalid integration tool identifier.");
 const result=evaluatePermissions({requested:[permission],granted:grantedPermissions,approvedHighRisk});
 if(!result.allowed.includes(permission)) throw new Error("Integration action denied: "+(result.denied[0]?.reason||"permission_denied"));
 return true;
}
