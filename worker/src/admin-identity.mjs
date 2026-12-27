const normalizeEmail = value => String(value ?? "").trim().toLowerCase();

export function getConfiguredAdminEmail(env = {}) {
  // ADMIN_EMAIL is canonical. The Turkish key remains a compatibility fallback
  // because it is the name currently configured in the production Worker.
  return normalizeEmail(
    env.ADMIN_EMAIL || env["YÖNETİCİ_E-POSTA"] || ""
  );
}

export function isConfiguredAdmin(userEmail, env = {}) {
  const configured = getConfiguredAdminEmail(env);
  const user = normalizeEmail(userEmail);
  return Boolean(configured && user && configured === user);
}
