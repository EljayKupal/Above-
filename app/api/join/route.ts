import { NextRequest, NextResponse } from "next/server";
import { validate, deepLink, webLink } from "@/lib/roblox";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // walking every page can take a while on big games

type RobloxServer = { id: string; maxPlayers: number; playing: number; fps?: number; ping?: number };
type ServerPage = { previousPageCursor: string | null; nextPageCursor: string | null; data: RobloxServer[] };
type ServerCheck =
  | { status: "found"; server: RobloxServer; pages: number; scanned: number }
  | { status: "not_found"; pages: number; scanned: number }
  | { status: "error"; error: string; pages: number; scanned: number };

const MAX_PAGES = 200; // 200 x 100 = 20,000 servers
const TIME_BUDGET_MS = 25_000;
const MAX_RETRIES = 4;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Fetch one page of public servers, retrying on 429 / 5xx.
async function fetchPage(placeId: string, cursor: string | null, deadline: number): Promise<ServerPage> {
  const q = new URLSearchParams({ sortOrder: "2", excludeFullGames: "false", limit: "100" });
  if (cursor) q.set("cursor", cursor);
  const url = `https://games.roblox.com/v1/games/${placeId}/servers/Public?${q}`;
  let lastError = "Unknown error";

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (Date.now() > deadline) throw new Error("Timed out while checking Roblox servers");
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" });
      if (res.ok) return (await res.json()) as ServerPage;
      if (res.status !== 429 && res.status < 500) throw new Error(`Roblox API returned ${res.status}`);
      lastError = `Roblox API returned ${res.status}`;
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Math.min(retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt, 8000));
    } catch (e) {
      const msg = (e as Error).message;
      if (msg.startsWith("Roblox API returned 4")) throw e; // bad placeId etc. – don't retry
      lastError = msg;
      await sleep(500 * 2 ** attempt);
    }
  }
  throw new Error(lastError);
}

// Loop nextPageCursor until null, looking for the jobId. Stops early when found.
async function findServer(placeId: string, jobId: string): Promise<ServerCheck> {
  const deadline = Date.now() + TIME_BUDGET_MS;
  const target = jobId.toLowerCase();
  const seen = new Set<string>();
  let cursor: string | null = null;
  let pages = 0;
  let scanned = 0;

  try {
    do {
      const page = await fetchPage(placeId, cursor, deadline);
      pages++;
      scanned += page.data?.length ?? 0;

      const match = page.data?.find((s) => s.id.toLowerCase() === target);
      if (match) return { status: "found", server: match, pages, scanned };

      cursor = page.nextPageCursor;
      if (cursor) {
        if (seen.has(cursor)) break; // Roblox looped back – stop
        seen.add(cursor);
      }
      if (pages >= MAX_PAGES) {
        return { status: "error", error: `Stopped after ${MAX_PAGES} pages`, pages, scanned };
      }
    } while (cursor);
  } catch (e) {
    return { status: "error", error: (e as Error).message, pages, scanned };
  }
  return { status: "not_found", pages, scanned };
}

const STYLE = `
  *{box-sizing:border-box}
  body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:radial-gradient(circle at top,#1b1f2a,#0b0d12 70%);
       color:#e8eaf0;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:16px}
  .card{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);padding:32px 28px;border-radius:18px;
        max-width:420px;width:100%;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.45);animation:pop .35s cubic-bezier(.2,.9,.3,1.2)}
  @keyframes pop{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:none}}
  .icon{width:64px;height:64px;border-radius:50%;margin:0 auto 18px;display:flex;align-items:center;justify-content:center}
  .warn{background:rgba(255,77,79,.12);color:#ff5c5f;box-shadow:0 0 0 6px rgba(255,77,79,.06)}
  .info{background:rgba(255,184,0,.12);color:#ffb800;box-shadow:0 0 0 6px rgba(255,184,0,.06)}
  .ok{background:rgba(0,162,255,.12);box-shadow:0 0 0 6px rgba(0,162,255,.06)}
  h2{margin:0 0 8px;font-size:21px}
  p{margin:0 0 6px;color:#a3a8b8;font-size:14px;line-height:1.5}
  code{display:block;margin:14px 0 4px;padding:8px 10px;background:rgba(0,0,0,.35);border-radius:8px;font-size:12px;color:#c7cbd6;word-break:break-all}
  .meta{font-size:12px;color:#6b7183}
  a.btn{display:block;margin-top:12px;padding:12px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px;transition:filter .15s}
  a.btn:hover{filter:brightness(1.15)}
  .primary{background:#00a2ff;color:#fff}.secondary{background:rgba(255,255,255,.07);color:#e8eaf0}
  .spinner{width:28px;height:28px;border:3px solid rgba(0,162,255,.25);border-top-color:#00a2ff;border-radius:50%;animation:spin .8s linear infinite}
  @keyframes spin{to{transform:rotate(360deg)}}
`;

const page = (title: string, body: string, script = "") => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${esc(title)}</title><style>${STYLE}</style></head>
<body><div class="card">${body}</div>${script}</body></html>`;

const ICON_X = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`;
const ICON_ALERT = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9.5"/></svg>`;

// GET /api/join?gameId=123&jobId=abc-123
//   -> checks the server still exists, then launches Roblox (or shows a warning)
// GET /api/join?gameId=123&jobId=abc-123&format=json
//   -> JSON with the check result and links
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const result = validate(sp.get("gameId"), sp.get("jobId"));

  if (!result.ok) {
    return NextResponse.json({ success: false, error: result.error }, { status: 400 });
  }

  const { gameId, jobId } = result.params;
  const deep = deepLink(result.params);
  const web = webLink(result.params);
  const html = (body: string, status = 200) =>
    new NextResponse(body, {
      status,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });

  // Only check when a jobId is given; without one Roblox picks any server.
  const check = jobId ? await findServer(gameId, jobId) : null;

  if (sp.get("format") === "json") {
    const status = !check || check.status === "found" ? 200 : check.status === "not_found" ? 404 : 502;
    return NextResponse.json(
      {
        success: status === 200,
        status: check?.status ?? "no_job_id",
        gameId,
        jobId: jobId ?? null,
        server: check?.status === "found" ? check.server : null,
        error: check?.status === "error" ? check.error : undefined,
        pagesScanned: check?.pages ?? 0,
        serversScanned: check?.scanned ?? 0,
        deepLink: deep,
        webLink: web,
      },
      { status }
    );
  }

  // Server is gone
  if (check?.status === "not_found") {
    return html(
      page(
        "Server not found",
        `<div class="icon warn">${ICON_X}</div>
         <h2>Server does not exist anymore</h2>
         <p>This server has shut down or is no longer public.</p>
         <code>${esc(jobId!)}</code>
         <p class="meta">Checked ${check.scanned} live servers</p>
         <a class="btn primary" href="${esc(deepLink({ gameId }))}">Join another server</a>
         <a class="btn secondary" href="https://www.roblox.com/games/${esc(gameId)}">View game page</a>`
      ),
      404
    );
  }

  // Couldn't reach Roblox / rate limited
  if (check?.status === "error") {
    return html(
      page(
        "Couldn't verify server",
        `<div class="icon info">${ICON_ALERT}</div>
         <h2>Couldn't verify the server</h2>
         <p>Roblox didn't answer in time, so we couldn't confirm this server is still running.</p>
         <code>${esc(jobId!)}</code>
         <p class="meta">${esc(check.error)}</p>
         <a class="btn primary" href="${esc(deep)}">Try joining anyway</a>
         <a class="btn secondary" href="javascript:location.reload()">Check again</a>`
      ),
      502
    );
  }

  // Found (or no jobId) → launch
  const players =
    check?.status === "found"
      ? `<p class="meta">${check.server.playing}/${check.server.maxPlayers} players${
          check.server.playing >= check.server.maxPlayers ? " · server is full" : ""
        }</p>`
      : "";

  return html(
    page(
      "Joining Roblox server…",
      `<div class="icon ok"><div class="spinner"></div></div>
       <h2>Launching Roblox…</h2>
       <p>Place <b>${esc(gameId)}</b></p>
       ${jobId ? `<code>${esc(jobId)}</code>` : ""}
       ${players}
       <a class="btn primary" href="${esc(deep)}">Open in Roblox</a>
       <a class="btn secondary" href="${esc(web)}">Join via roblox.com</a>`,
      `<script>window.location.href = ${JSON.stringify(deep)};</script>`
    )
  );
}
