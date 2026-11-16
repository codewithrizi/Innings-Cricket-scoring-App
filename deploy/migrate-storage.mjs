#!/usr/bin/env node
/**
 * Copy every object in the public `media` bucket from Supabase Cloud to the
 * self-hosted instance.
 *
 * Why this matters: lib/storage.ts saves ABSOLUTE urls in the database
 * (…supabase.co/storage/v1/object/public/media/teams/abc.jpg). Point the app at
 * a new Supabase without copying the files and every team logo, player photo
 * and poster in the app 404s the moment the old project is paused or deleted.
 *
 * Run it BEFORE deploy/rewrite-storage-urls.sql. Safe to re-run: existing
 * objects are skipped unless OVERWRITE=1.
 *
 *   SRC_URL=https://xxxx.supabase.co \
 *   SRC_KEY=<cloud service_role key> \
 *   DST_URL=https://sb.codewithrizi.online \
 *   DST_KEY=<self-hosted SERVICE_ROLE_KEY> \
 *   node deploy/migrate-storage.mjs
 */

const SRC_URL = (process.env.SRC_URL || "").replace(/\/$/, "");
const DST_URL = (process.env.DST_URL || "").replace(/\/$/, "");
const SRC_KEY = process.env.SRC_KEY || "";
const DST_KEY = process.env.DST_KEY || "";
const BUCKET = process.env.BUCKET || "media";
const OVERWRITE = process.env.OVERWRITE === "1";

if (!SRC_URL || !SRC_KEY || !DST_URL || !DST_KEY) {
  console.error("Set SRC_URL, SRC_KEY, DST_URL and DST_KEY. See the header of this file.");
  process.exit(1);
}

const auth = (key) => ({ Authorization: `Bearer ${key}`, apikey: key });

/** Supabase storage lists one folder at a time; walk it depth-first. */
async function list(prefix = "") {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const res = await fetch(`${SRC_URL}/storage/v1/object/list/${BUCKET}`, {
      method: "POST",
      headers: { ...auth(SRC_KEY), "Content-Type": "application/json" },
      body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" } }),
    });
    if (!res.ok) throw new Error(`list ${prefix || "/"} → ${res.status} ${await res.text()}`);
    const page = await res.json();
    if (!page.length) break;
    for (const item of page) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      // A folder comes back with no id / no metadata.
      if (item.id === null || item.metadata === null) out.push(...(await list(path)));
      else out.push(path);
    }
    if (page.length < 100) break;
  }
  return out;
}

async function exists(path) {
  const res = await fetch(`${DST_URL}/storage/v1/object/info/public/${BUCKET}/${path}`, { headers: auth(DST_KEY) });
  return res.ok;
}

async function copy(path) {
  const src = await fetch(`${SRC_URL}/storage/v1/object/public/${BUCKET}/${path}`, { headers: auth(SRC_KEY) });
  if (!src.ok) throw new Error(`download ${path} → ${src.status}`);
  const body = Buffer.from(await src.arrayBuffer());
  const res = await fetch(`${DST_URL}/storage/v1/object/${BUCKET}/${path}`, {
    method: "POST",
    headers: {
      ...auth(DST_KEY),
      "Content-Type": src.headers.get("content-type") || "application/octet-stream",
      "Cache-Control": "31536000",
      "x-upsert": OVERWRITE ? "true" : "false",
    },
    body,
  });
  if (!res.ok) throw new Error(`upload ${path} → ${res.status} ${await res.text()}`);
  return body.length;
}

/** Create the bucket on the destination if the first run needs it. */
async function ensureBucket() {
  const res = await fetch(`${DST_URL}/storage/v1/bucket`, {
    method: "POST",
    headers: { ...auth(DST_KEY), "Content-Type": "application/json" },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
  });
  if (res.ok) console.log(`created public bucket "${BUCKET}" on the destination`);
}

const started = Date.now();
await ensureBucket();
const paths = await list();
console.log(`${paths.length} objects found in ${SRC_URL}`);

let copied = 0, skipped = 0, bytes = 0;
const failures = [];
for (const [i, path] of paths.entries()) {
  try {
    if (!OVERWRITE && (await exists(path))) { skipped++; continue; }
    bytes += await copy(path);
    copied++;
  } catch (err) {
    failures.push({ path, error: String(err.message || err) });
  }
  if ((i + 1) % 25 === 0 || i === paths.length - 1) {
    process.stdout.write(`\r  ${i + 1}/${paths.length} — copied ${copied}, skipped ${skipped}, failed ${failures.length}`);
  }
}
process.stdout.write("\n");

console.log(`done in ${Math.round((Date.now() - started) / 1000)}s — ${(bytes / 1048576).toFixed(1)} MB transferred`);
if (failures.length) {
  console.error(`\n${failures.length} object(s) failed:`);
  for (const f of failures.slice(0, 20)) console.error(`  ${f.path}: ${f.error}`);
  console.error("\nRe-run to retry; copied objects are skipped. Do NOT run rewrite-storage-urls.sql until this is clean.");
  process.exit(1);
}
console.log("All objects copied. Next: deploy/rewrite-storage-urls.sql");
