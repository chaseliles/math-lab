/** Login identity. No email — local usernames only. */
export function normalizeUsername(raw: string): string {
  const trimmed = String(raw || "").trim().toLowerCase();
  const at = trimmed.indexOf("@");
  const core = at > 0 ? trimmed.slice(0, at) : trimmed.replace(/^@/, "");
  return core;
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9._-]{2,32}$/.test(username);
}
