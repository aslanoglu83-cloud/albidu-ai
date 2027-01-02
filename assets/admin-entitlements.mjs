// Frontend entitlement hint only. The Worker remains authoritative for admin access.
const OWNER_EMAIL = "aslanoglu83@gmail.com";

export function isAdminOwner(user) {
  if (user?.app_metadata?.role === "admin") return true;
  return String(user?.email || "").trim().toLowerCase() === OWNER_EMAIL;
}
