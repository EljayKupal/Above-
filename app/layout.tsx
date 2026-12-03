export const metadata = { title: "Roblox Direct Join" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, background: "#111", color: "#eee" }}>
        {children}
      </body>
    </html>
  );
}
