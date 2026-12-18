import { chmodSync, copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { ConfigError } from "./config.js";

const keys = [
  { name: "DTELECOM_API_KEY", where: "API keys page of your project in the dTelecom Cloud dashboard" },
  { name: "DTELECOM_API_SECRET", where: "shown once, when the API key is created" },
  { name: "OPENROUTER_API_KEY", where: "https://openrouter.ai/keys" },
];

/**
 * Stops with a message naming the keys that are not set. When there is no .env yet, creates it
 * from .env.example with blank keys first, so the user only has to fill them in.
 */
export function checkKeys(env: NodeJS.ProcessEnv, envPath = ".env", examplePath = ".env.example"): void {
  const missing = keys.filter(({ name }) => !env[name]?.trim());
  if (missing.length === 0) return;

  const path = resolve(envPath);
  let intro: string;
  if (existsSync(envPath)) {
    intro = `Fill in these keys in ${path}, then run the command again:`;
  } else if (existsSync(examplePath)) {
    copyFileSync(examplePath, envPath);
    chmodSync(envPath, 0o600);
    intro = `Created ${path} with blank keys. Fill them in, then run the command again:`;
  } else {
    intro = `Set these keys in ${path} or the environment, then run the command again:`;
  }
  const width = Math.max(...missing.map(({ name }) => name.length));
  throw new ConfigError([intro, ...missing.map(({ name, where }) => `  ${name.padEnd(width)}  ${where}`)].join("\n"));
}
