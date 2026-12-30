export function isAdminUser(user, configuredAdminEmail = "") {
  if (user?.app_metadata?.role === "admin") return true;
  const email = String(user?.email || "").trim().toLowerCase();
  const configured = String(configuredAdminEmail || "").trim().toLowerCase();
  return configured !== "" && email === configured;
}
