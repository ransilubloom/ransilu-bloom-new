// "Updated on" date (Owner decision P2): the day the catalogue snapshot was generated, as a Sri Lanka date (UTC+5:30), written YYYY-MM-DD in both languages.
// An empty or unreadable value gives null and nothing is shown (a date is never invented).
const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function updatedDate(generatedAt: string): string | null {
  if (!generatedAt) return null;
  const ms = Date.parse(generatedAt);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms + COLOMBO_OFFSET_MS);
  const y = d.getUTCFullYear();
  if (y < 2000 || y > 2100) return null;
  return d.toISOString().slice(0, 10);
}
