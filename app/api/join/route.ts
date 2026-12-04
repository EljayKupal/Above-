
import { NextRequest, NextResponse } from "next/server";
import { validate, deepLink, webLink } from "@/lib/roblox";

// GET /api/join?gameId=123&jobId=abc-123
//   -> HTML page that launches Roblox straight into that server
// GET /api/join?gameId=123&jobId=abc-123&format=json
//   -> JSON with the links
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const result = validate(sp.get("gameId"), sp.get("jobId"));

  if (!result.ok) {
    return NextResponse.json({ success: false, error: result.error }, { status: 400 });
  }

  const deep = deepLink(result.params);
  const web = webLink(result.params);

  if (sp.get("format") === "json") {
    return NextResponse.json({
      success: true,
      gameId: result.params.gameId,
      jobId: result.params.jobId ?? null,
      deepLink: deep,
      webLink: web,
    });
  }

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Joining Roblox server…</title>
<style>
  body{font-family:system-ui,sans-serif;background:#111;color:#eee;display:flex;
       min-height:100vh;align-items:center;justify-content:center;margin:0;padding:16px}
  .card{background:#1c1c1c;padding:28px;border-radius:12px;max-width:420px;text-align:center}
  a.btn{display:block;margin-top:12px;padding:12px;border-radius:8px;text-decoration:none;font-weight:600}
  .primary{background:#00a2ff;color:#fff}.secondary{background:#333;color:#eee}
  code{font-size:12px;word-break:break-all;color:#aaa}
</style>
</head>
<body>
  <div class="card">
    <h2>Launching Roblox…</h2>
    <p>Place <b>${result.params.gameId}</b>${result.params.jobId ? `<br><code>${result.params.jobId}</code>` : ""}</p>
    <a class="btn primary" href="${deep}">Open in Roblox</a>
    <a class="btn secondary" href="${web}">Join via roblox.com</a>
  </div>
  <script>window.location.href = ${JSON.stringify(deep)};</script>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
