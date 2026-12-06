// Copies the website's scoring engine into the app, so both score cricket the same way.
const fs = require("fs");
const path = require("path");
const files = ["scoring-engine.ts"];
for (const f of files) {
  const from = path.join(__dirname, "..", "..", "lib", f);
  const to = path.join(__dirname, "..", "src", "shared", f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  console.log(`shared: ${f}`);
}
