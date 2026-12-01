export const WINDOW_MS = 15 * 60 * 1000;
export const FREE_FAILURES = 4;      // first 4 wrong attempts are not delayed

/** failures = failed attempts for this key within WINDOW_MS (newest last). Returns ms the caller must still wait (0 = allowed). */
export function retryAfterMs(failureTimes: number[], now: number, free = FREE_FAILURES): number {
  const recent = failureTimes.filter(t => now - t < WINDOW_MS).sort((a, b) => a - b);
  if (recent.length <= free) return 0;
  const over = recent.length - free;                         // 1, 2, 3 ...
  const lock = Math.min(30_000 * 2 ** (over - 1), WINDOW_MS);         // 30s, 60s, 2m, 4m ... capped at 15 min
  return Math.max(0, recent[recent.length - 1] + lock - now);
}
