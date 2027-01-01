export function hasPrimeEntitlement(user, now = Date.now()) {
  const metadata = user?.app_metadata;
  if (!metadata || typeof metadata !== "object") return false;

  if (metadata.plan !== "prime" || metadata.subscription_status !== "active") {
    return false;
  }

  const expiryValue = metadata.current_period_end || metadata.prime_expires_at;
  if (typeof expiryValue !== "string" || !expiryValue.trim()) return false;

  const expiry = Date.parse(expiryValue);
  return Number.isFinite(expiry) && expiry > now;
}
