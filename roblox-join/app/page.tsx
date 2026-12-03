"use client";
import { useEffect, useState } from "react";

export default function Home() {
  const [gameId, setGameId] = useState("");
  const [jobId, setJobId] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const link = gameId
    ? `${origin}/api/join?gameId=${encodeURIComponent(gameId)}${jobId ? `&jobId=${encodeURIComponent(jobId)}` : ""}`
    : "";

  const input: React.CSSProperties = {
    width: "100%", padding: 10, marginTop: 6, marginBottom: 14, borderRadius: 8,
    border: "1px solid #333", background: "#1c1c1c", color: "#eee", boxSizing: "border-box",
  };

  return (
    <main style={{ maxWidth: 480, margin: "60px auto", padding: 16 }}>
      <h1>Roblox Direct Join</h1>
      <label>Game ID (placeId)</label>
      <input style={input} value={gameId} onChange={(e) => setGameId(e.target.value.trim())} placeholder="123" />
      <label>Job ID (server id, optional)</label>
      <input style={input} value={jobId} onChange={(e) => setJobId(e.target.value.trim())} placeholder="827-287282-..." />
      {link && (
        <>
          <p style={{ wordBreak: "break-all", color: "#aaa" }}>{link}</p>
          <a href={link} style={{ display: "inline-block", padding: "10px 18px", background: "#00a2ff", color: "#fff", borderRadius: 8, textDecoration: "none" }}>
            Join
          </a>
        </>
      )}
    </main>
  );
}
