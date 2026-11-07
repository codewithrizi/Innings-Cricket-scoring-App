/** The live Innings server the bundled app talks to for data. */
export const SERVER = (process.env.NEXT_PUBLIC_SERVER_URL || "https://innings-cricket-scoring-app.vercel.app").replace(/\/$/, "");

/** Call one of the server functions the website uses, through /api/m/action. */
export async function callAction<T>(name: string, ...args: unknown[]): Promise<T> {
  const r = await fetch(`${SERVER}/api/m/action`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ name, args }),
  });
  const j = (await r.json().catch(() => ({}))) as { result?: T; error?: string };
  if (!r.ok) throw new Error(j.error || "No internet connection");
  return j.result as T;
}
