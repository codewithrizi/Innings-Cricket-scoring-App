import { router } from "expo-router";

/** Turn a website path (from a server redirect or a shared link) into the app screen for it. */
export function appPath(webPath: string): string {
  const p = webPath.split("#")[0];
  const [path] = p.split("?");
  const m = (re: RegExp) => path.match(re)?.[1];
  let id: string | undefined;
  if ((id = m(/^\/squads\/([^/]+)/))) return `/squad/${id}`;
  if ((id = m(/^\/teams\/([^/]+)/))) return `/entry/${id}`;
  if ((id = m(/^\/leagues\/([^/]+)/))) return `/tournament/${id}`;
  if ((id = m(/^\/match\/([^/]+)/))) return `/match/${id}`;
  if ((id = m(/^\/players\/([^/]+)/))) return `/player/${id}`;
  if ((id = m(/^\/clubs\/([^/]+)/))) return `/club/${id}`;
  if (path.startsWith("/account")) return "/profile";
  if (path.startsWith("/matches")) return "/matches";
  return "/";
}

export function goWeb(webPath: string | undefined | null) {
  router.replace(webPath ? appPath(webPath) : "/");
}
