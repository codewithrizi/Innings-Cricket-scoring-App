// Builds the app screens that ship inside the APK (mobile/out), with the images they use.
import { cpSync, rmSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";

rmSync("mobile/public", { recursive: true, force: true });
mkdirSync("mobile/public", { recursive: true });
for (const p of ["balls", "brand", "icons", "logo.png"]) cpSync(`public/${p}`, `mobile/public/${p}`, { recursive: true });
execSync("npx next build", { cwd: "mobile", stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
