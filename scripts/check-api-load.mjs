import { spawn } from "node:child_process";
import { rm } from "node:fs/promises";

const outDir = new URL("../.api-dist/", import.meta.url);
const entries = ["api/health.js", "api/extract.js", "api/suggest.js", "api/import-url.js", "api/shortcut-import.js", "api/review-shopping.js"];

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} a quitté avec le code ${code}`));
    });
  });
}

await rm(outDir, { recursive: true, force: true });
await run("npx", ["tsc", "-p", "tsconfig.api.json"]);

for (const entry of entries) {
  const href = new URL(entry, outDir).href;
  await import(href);
  console.log(`chargé ${entry}`);
}

await rm(outDir, { recursive: true, force: true });
console.log("Les fonctions /api se chargent sous Node ESM.");
