import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

/** The Innings server: only data goes over the network, every screen lives in the app. */
export const SERVER: string = ((Constants.expoConfig?.extra as { server?: string } | undefined)?.server ?? "https://innings.codewithrizi.online").replace(/\/$/, "");

const SESSION_KEY = "innings.session";

export interface Session {
  cookie: string;
  token: string;
  user: { id: string; name: string | null; image: string | null };
}

let session: Session | null = null;

export async function loadSession(): Promise<Session | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    session = raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    session = null;
  }
  return session;
}

export async function saveSession(s: Session | null): Promise<void> {
  session = s;
  try {
    if (s) await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(s));
    else await SecureStore.deleteItemAsync(SESSION_KEY);
  } catch {
    /* keep in memory */
  }
}

export function currentSession(): Session | null {
  return session;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** JSON request to the server, signed in when there's a session. Throws ApiError (status 0 = no internet). */
export async function api<T>(path: string, init: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  if (session) headers.Cookie = `${session.cookie}=${session.token}`;
  let res: Response;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 15000);
  try {
    res = await fetch(`${SERVER}${path}`, {
      method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: ctrl.signal,
    });
  } catch {
    throw new ApiError("No internet connection", 0);
  } finally {
    clearTimeout(t);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(data?.error || `Server error (${res.status})`, res.status);
  return data;
}

export interface ActionResult<T> {
  result: T;
  redirect?: string;
}

/** Run one of the website's server functions ("team.saveTeamRegistration", "main.createTournament"…). */
export async function action<T = unknown>(name: string, ...args: unknown[]): Promise<ActionResult<T>> {
  return api<ActionResult<T>>("/api/native/action", { body: { name, args }, timeoutMs: 45000 });
}

/** Wrap form fields so the server receives them as a normal form submission. */
export function form(fields: Record<string, unknown>): { __form: Record<string, unknown> } {
  return { __form: fields };
}
