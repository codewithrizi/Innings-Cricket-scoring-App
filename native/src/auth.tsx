import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { GoogleSignin, statusCodes } from "@react-native-google-signin/google-signin";
import { api, ApiError, loadSession, saveSession, type Session } from "./api";

interface AuthValue {
  ready: boolean;
  session: Session | null;
  signInGoogle: () => Promise<string | null>;
  signInPhone: (phone: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthValue | null>(null);

let googleReady: Promise<boolean> | null = null;

/** Google's web client id comes from the server, so it is set in one place only. */
function setupGoogle(): Promise<boolean> {
  googleReady ??= api<{ googleWebClientId: string | null }>("/api/native/config")
    .then((c) => {
      if (!c.googleWebClientId) return false;
      GoogleSignin.configure({ webClientId: c.googleWebClientId, offlineAccess: false });
      return true;
    })
    .catch(() => {
      googleReady = null;
      return false;
    });
  return googleReady;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    void loadSession().then((s) => {
      setSession(s);
      setReady(true);
    });
    void setupGoogle();
  }, []);

  const finish = useCallback(async (body: object): Promise<string | null> => {
    try {
      const s = await api<Session>("/api/native/login", { body });
      await saveSession(s);
      setSession(s);
      return null;
    } catch (e) {
      return e instanceof ApiError ? e.message : "Sign-in failed. Try again.";
    }
  }, []);

  const signInGoogle = useCallback(async () => {
    if (!(await setupGoogle())) return "No internet connection. Connect and try again.";
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const res = (await GoogleSignin.signIn()) as unknown as { type?: string; data?: { idToken?: string | null }; idToken?: string | null };
      if (res?.type === "cancelled") return "";
      const idToken = res?.data?.idToken ?? res?.idToken ?? null;
      if (!idToken) return "Google sign-in failed. Try again.";
      return await finish({ idToken });
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === statusCodes.SIGN_IN_CANCELLED) return "";
      if (code === statusCodes.IN_PROGRESS) return "";
      if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return "Google Play services are needed for Google sign-in.";
      return "Google sign-in failed. Try again.";
    }
  }, [finish]);

  const signInPhone = useCallback((phone: string, password: string) => finish({ phone, password }), [finish]);

  const signOut = useCallback(async () => {
    await saveSession(null);
    setSession(null);
    try {
      await GoogleSignin.signOut();
    } catch {
      /* not signed in with Google */
    }
  }, []);

  return <Ctx.Provider value={{ ready, session, signInGoogle, signInPhone, signOut }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}
