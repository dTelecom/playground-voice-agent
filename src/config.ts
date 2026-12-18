import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { agentSpeech, type Speech } from "./speech.js";
import { languages, voicesFor } from "./voices.js";

const DEFAULT_CLOUD_URL = "https://cloud.dtelecom.org";
const DEFAULT_MODEL = "openai/gpt-6-luna";
const MAX_ROOM_BYTES = 256;

export const usage = `Usage: npm run agent -- --room <room> [options]

Joins the room shown on the dashboard's Voice agent tab and talks there as a voice agent.

Options:
  --room <room>          Room name from the dashboard (or ROOM_NAME)
  --language <code>      Language the agent hears and speaks, default en (or AGENT_LANGUAGE)
  --voice <voice>        TTS voice, default depends on the language (or AGENT_VOICE)
  --model <model>        OpenRouter model, default ${DEFAULT_MODEL} (or OPENROUTER_MODEL)
  --cloud-url <url>      dTelecom Cloud address, default ${DEFAULT_CLOUD_URL}
                         (or DTELECOM_CLOUD_URL)
  -h, --help             Show this help

Keys come from .env or the environment: DTELECOM_API_KEY, DTELECOM_API_SECRET and
OPENROUTER_API_KEY. The first run creates .env with blank keys.`;

export class ConfigError extends Error {}

export type Config = {
  apiKey: string;
  apiSecret: string;
  cloudUrl: string;
  openrouterKey: string;
  model: string;
  /** Undefined when neither --room nor ROOM_NAME is set. */
  room: string | undefined;
  speech: Speech;
};

/** Loads .env from the current folder when it exists. */
export function loadEnvFile(path = ".env"): void {
  if (existsSync(path)) process.loadEnvFile(path);
}

export function parseConfig(argv: string[], env: NodeJS.ProcessEnv): Config | "help" {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        room: { type: "string" },
        language: { type: "string" },
        voice: { type: "string" },
        model: { type: "string" },
        "cloud-url": { type: "string" },
        help: { type: "boolean", short: "h" },
      },
      allowPositionals: true,
    });
  } catch (error) {
    throw new ConfigError(`${error instanceof Error ? error.message : String(error)}\n\n${usage}`);
  }
  const { values, positionals } = parsed;
  if (values.help) return "help";
  if (positionals.length > 1) throw new ConfigError(`Unexpected arguments: ${positionals.join(" ")}\n\n${usage}`);

  const apiKey = required(env, "DTELECOM_API_KEY");
  if (apiKey.startsWith("dts_")) {
    throw new ConfigError(
      "DTELECOM_API_KEY holds a secret (dts_…). Put the key (dtk_…) there and its secret in DTELECOM_API_SECRET.",
    );
  }
  const language = values.language ?? optional(env, "AGENT_LANGUAGE") ?? "en";
  const voice = values.voice ?? optional(env, "AGENT_VOICE");
  const room = values.room ?? positionals[0] ?? optional(env, "ROOM_NAME");

  return {
    apiKey,
    apiSecret: required(env, "DTELECOM_API_SECRET"),
    cloudUrl: cloudOrigin(values["cloud-url"]?.trim() || optional(env, "DTELECOM_CLOUD_URL") || DEFAULT_CLOUD_URL),
    openrouterKey: required(env, "OPENROUTER_API_KEY"),
    model: values.model?.trim() || optional(env, "OPENROUTER_MODEL") || DEFAULT_MODEL,
    room: room === undefined ? undefined : checkRoom(room),
    speech: speechFor(language, voice),
  };
}

function checkRoom(room: string): string {
  const name = room.trim();
  if (!name) throw new ConfigError("The room name is empty. Copy it from the dashboard's Voice agent tab.");
  if (Buffer.byteLength(name) > MAX_ROOM_BYTES)
    throw new ConfigError(`The room name is longer than ${MAX_ROOM_BYTES} bytes.`);
  return name;
}

/** The Cloud origin: the dashboard's address without a path, so a pasted ".../api" still works. */
function cloudOrigin(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigError(`DTELECOM_CLOUD_URL is not a URL: ${value}`);
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    throw new ConfigError(`DTELECOM_CLOUD_URL must start with https:// (got ${value}).`);
  }
  return url.origin;
}

/** The start of the API key, enough to recognise it in the dashboard. */
export function keyPrefix(apiKey: string): string {
  return apiKey.length > 13 ? `${apiKey.slice(0, 13)}…` : apiKey;
}

/** Replaces the secrets in a text, for anything printed or sent to the room. */
export function redactor(secrets: string[]): (text: string) => string {
  const values = secrets.filter((secret) => secret.length >= 8);
  return (text) => values.reduce((result, secret) => result.split(secret).join("***"), text);
}

function speechFor(language: string, voice: string | undefined): Speech {
  const speech = agentSpeech(language, voice);
  if (speech) return speech;
  if (!languages.some(({ code }) => code === language)) {
    throw new ConfigError(
      `Unknown language "${language}". Use one of: ${languages.map(({ code }) => code).join(", ")}.`,
    );
  }
  const voices = voicesFor(language).map((config) => config.voice);
  throw new ConfigError(`The voice "${voice}" does not speak ${language}. Use one of: ${voices.join(", ")}.`);
}

function optional(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = env[name]?.trim();
  return value ? value : undefined;
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = optional(env, name);
  if (!value) throw new ConfigError(`${name} is not set. Fill it in in .env.`);
  return value;
}
