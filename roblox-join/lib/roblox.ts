export type JoinParams = { gameId: string; jobId?: string };

// gameId = Roblox placeId (numbers only)
// jobId  = server instance id (usually a UUID; letters, numbers and dashes allowed)
const GAME_ID_RE = /^\d{1,20}$/;
const JOB_ID_RE = /^[A-Za-z0-9-]{1,64}$/;

export function validate(
  gameId: string | null,
  jobId: string | null
): { ok: true; params: JoinParams } | { ok: false; error: string } {
  if (!gameId) return { ok: false, error: "Missing gameId" };
  if (!GAME_ID_RE.test(gameId)) return { ok: false, error: "gameId must be numeric" };
  if (jobId && !JOB_ID_RE.test(jobId))
    return { ok: false, error: "jobId may only contain letters, numbers and dashes" };
  return { ok: true, params: { gameId, jobId: jobId || undefined } };
}

/** Deep link that opens the Roblox app directly. */
export function deepLink({ gameId, jobId }: JoinParams): string {
  const q = new URLSearchParams({ placeId: gameId });
  if (jobId) q.set("gameInstanceId", jobId);
  return `roblox://experiences/start?${q.toString()}`;
}

/** Web fallback link (roblox.com launches the app from the browser). */
export function webLink({ gameId, jobId }: JoinParams): string {
  const q = new URLSearchParams({ placeId: gameId });
  if (jobId) q.set("gameInstanceId", jobId);
  return `https://www.roblox.com/games/start?${q.toString()}`;
}
