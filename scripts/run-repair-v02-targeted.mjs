import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const localEnv = {};
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (!match) continue;
  localEnv[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
}

const result = spawnSync(
  process.execPath,
  ["node_modules/vitest/vitest.mjs", "run", "scripts/repair-v02-targeted.live.test.ts"],
  { stdio: "inherit", env: { ...process.env, ...localEnv, REPAIR_V02_TARGETED: "1" } },
);
process.exit(result.status ?? 1);
