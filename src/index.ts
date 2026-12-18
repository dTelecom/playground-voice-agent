import { JOIN_TIMEOUT_MINUTES, startAgent, type AgentRun, type EndReason } from "./agent.js";
import { ConfigError, keyPrefix, loadEnvFile, parseConfig, redactor, usage, type Config } from "./config.js";
import { errorText, log } from "./log.js";
import { checkKeys } from "./setup.js";

const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_CONFIG = 2;
const EXIT_CANCELLED = 130;

/** Turns a Cloud error from joining into one line the user can act on. */
function joinError(error: unknown, cloudUrl: string): string {
  const { status, code } = error as { status?: unknown; code?: unknown };
  if (typeof status !== "number" || typeof code !== "string") {
    return `Could not join the room through ${cloudUrl}: ${errorText(error)}`;
  }
  switch (status) {
    case 401:
      return `dTelecom Cloud did not accept the API key or secret (${code}). Check DTELECOM_API_KEY and DTELECOM_API_SECRET in .env, and that the key belongs to ${cloudUrl}.`;
    case 402:
      return "The project has no credits left. Add credits in the dashboard, then start the agent again.";
    case 403:
      return code === "room_participant_limit" ? "The room is full." : `dTelecom Cloud refused the request (${code}).`;
    case 409:
      return code === "project_archived"
        ? "The project is archived. Restore it in the dashboard, or use a key of an active project."
        : `dTelecom Cloud refused the request (${code}).`;
    case 429:
      return code === "concurrency_limit"
        ? "Your organisation has reached its limit of concurrent sessions. Leave other rooms, or upgrade the plan."
        : `Too many requests (${code}). Try again in a moment.`;
    case 503:
      return `dTelecom Cloud is busy (${code}). Try again in a moment.`;
    default:
      return `dTelecom Cloud answered ${status} ${code}.`;
  }
}

function endMessage(reason: EndReason, room: string): string {
  switch (reason) {
    case "room_empty":
      return "Everyone left the room, so the agent left too. Start it again for the next conversation.";
    case "no_participant":
      return `Nobody joined ${room} in ${JOIN_TIMEOUT_MINUTES} minutes, so the agent left. Press Join in the dashboard, then start the agent again.`;
    case "stopped":
      return "The agent left the room.";
    default:
      return `The agent was disconnected (${reason}).`;
  }
}

function printSummary(config: Config, room: string): void {
  const { speech } = config;
  log.info(
    [
      "dTelecom voice agent",
      `  Cloud     ${config.cloudUrl}`,
      `  API key   ${keyPrefix(config.apiKey)}`,
      `  Room      ${room}`,
      `  Model     ${config.model}`,
      `  Speech    ${speech.language} · ${speech.voice}`,
      "",
      "Joining the room…",
    ].join("\n"),
  );
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  loadEnvFile();
  if (!argv.includes("--help") && !argv.includes("-h")) checkKeys(process.env);
  const config = parseConfig(argv, process.env);
  if (config === "help") {
    log.info(usage);
    return EXIT_OK;
  }
  const { room } = config;
  if (room === undefined) {
    throw new ConfigError(
      `Pass the room from the dashboard's Voice agent tab: npm run agent -- --room <room>\n\n${usage}`,
    );
  }
  const redact = redactor([config.apiSecret, config.openrouterKey]);
  printSummary(config, room);

  let run: AgentRun;
  try {
    run = await startAgent({ ...config, room, redact });
  } catch (error) {
    log.warn(redact(joinError(error, config.cloudUrl)));
    return EXIT_FAILED;
  }

  log.info(
    `In the room. Join ${room} from the dashboard and talk. The agent leaves when you leave, ` +
      `or in ${JOIN_TIMEOUT_MINUTES} minutes if nobody joins. Ctrl+C stops it.`,
  );

  let interrupted = false;
  const onSignal = (): void => {
    if (interrupted) process.exit(EXIT_CANCELLED);
    interrupted = true;
    log.info("Leaving the room… (press Ctrl+C again to quit at once)");
    run.stop().catch((error: unknown) => log.warn(redact(errorText(error))));
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);

  log.info(endMessage(await run.done, room));
  return EXIT_OK;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    if (error instanceof ConfigError) {
      log.warn(error.message);
      process.exit(EXIT_CONFIG);
    }
    log.warn(errorText(error));
    process.exit(EXIT_FAILED);
  },
);
