import { CloudClient } from "@dtelecom/server-sdk-js";
import { type STTPartialEnd, VoiceAgent } from "@dtelecom/agents-js";
import { DtelecomSTT, DtelecomTTS, OpenRouterLLM } from "@dtelecom/agents-js/providers";
import type { Config } from "./config.js";
import { errorText, log } from "./log.js";
import { encode, isHello, TOPIC, type WorkerMessage } from "./protocol.js";

const IDENTITY = "agent";
const NAME = "Playground agent";
export const JOIN_TIMEOUT_MINUTES = 5;
const MAX_ERROR_LENGTH = 300;
const ENDING_TIMEOUT_MS = 2000;

/** Why the run ended: a reason of ours, or the one the room reported. */
export type EndReason = "room_empty" | "no_participant" | "stopped" | (string & {});

export type AgentRun = {
  /** Resolves when the agent has left the room. */
  done: Promise<EndReason>;
  /** Tells the dashboard and leaves the room. */
  stop: () => Promise<void>;
};

type RunOptions = Config & { room: string; redact: (text: string) => string };

function createLLM(apiKey: string, model: string): OpenRouterLLM {
  // GPT-6 models need reasoning effort "none" for fast spoken turns and reject a temperature.
  const gpt6 = model.startsWith("openai/gpt-6");
  return new OpenRouterLLM({
    apiKey,
    model,
    ...(gpt6 ? { reasoningEffort: "none" as const, temperature: null } : {}),
    providerRouting: { sort: "latency", requireParameters: true },
  });
}

/** Joins the room and runs the agent until the room empties, nobody joins in time, or stop(). */
export async function startAgent(options: RunOptions): Promise<AgentRun> {
  const { speech, redact } = options;
  const cloud = new CloudClient({ apiKey: options.apiKey, apiSecret: options.apiSecret, baseUrl: options.cloudUrl });

  const agent = new VoiceAgent({
    stt: new DtelecomSTT({ cloud, language: speech.language, partials: true, smartTurn: true }),
    tts: new DtelecomTTS({ cloud, ...speech.tts }),
    llm: createLLM(options.openrouterKey, options.model),
    instructions: speech.instructions,
    onDataMessage: (payload, _identity, topic) => {
      if (isHello(payload, topic)) sendReady();
    },
  });

  function publish(message: WorkerMessage, timeoutMs?: number): Promise<void> {
    const room = agent.room;
    if (!room) return Promise.resolve();
    return room.localParticipant.publishData(encode(message), { topic: TOPIC, timeoutMs });
  }

  function send(message: WorkerMessage): void {
    publish(message).catch((error: unknown) => {
      log.warn(`Could not send "${message.type}" to the room: ${redact(errorText(error))}`);
    });
  }

  function sendReady(): void {
    send({ type: "ready", model: options.model, language: speech.language, voice: speech.voice });
  }

  function reportError(error: unknown): void {
    const message = redact(errorText(error)).slice(0, MAX_ERROR_LENGTH);
    log.event("error", message);
    send({ type: "error", message });
  }

  // The sentences of the current reply that started playing. Each new sentence goes out as "saying",
  // with the earlier ones, which have finished playing. A reply cut short by barge-in gets no
  // "response" event: they go out as an interrupted "said".
  let spokenSentences: string[] = [];

  agent.on("transcription", (result) => {
    const text = result.text?.trim();
    if (!text) return;
    if (!result.isFinal) {
      send({ type: "hearing", text });
      return;
    }
    log.event("heard", text);
    send({ type: "heard", text });
  });
  // Interim text that ends without a final is cleared. After "finalizing", the final replaces it.
  agent.on("partial_end", ({ reason }: STTPartialEnd) => {
    if (reason !== "finalizing") send({ type: "hearing", text: "" });
  });
  agent.on("sentence", (text) => {
    const sentence = text.trim();
    if (!sentence) return;
    send({ type: "saying", text: spokenSentences.join(" "), playing: sentence });
    spokenSentences.push(sentence);
  });
  agent.on("response", (text) => {
    spokenSentences = [];
    if (!text.trim()) return;
    log.event("said", text);
    send({ type: "said", text });
  });
  agent.on("agentState", (state) => {
    if (state === "idle" && spokenSentences.length > 0) {
      const text = spokenSentences.join(" ");
      spokenSentences = [];
      log.event("said", `${text} [interrupted]`);
      send({ type: "said", text, interrupted: true });
    }
    send({ type: "state", state });
  });
  agent.on("error", reportError);

  let endReason: EndReason | undefined;
  let joinTimer: NodeJS.Timeout | undefined;
  const done = new Promise<EndReason>((resolve) => {
    agent.on("disconnected", (reason) => {
      clearTimeout(joinTimer);
      resolve(endReason ?? (reason === "agent_stopped" ? "room_empty" : String(reason ?? "disconnected")));
    });
  });

  await agent.start({ room: options.room, identity: IDENTITY, name: NAME, cloud, ttl: "1h" });

  const room = agent.room;
  if (!room) throw new Error("The agent has no room connection after joining.");

  let stopping: Promise<void> | undefined;
  function stop(reason: "stopped" | "no_participant"): Promise<void> {
    stopping ??= (async () => {
      endReason = reason;
      clearTimeout(joinTimer);
      if (reason === "stopped") await publish({ type: "ending", reason }, ENDING_TIMEOUT_MS).catch(() => {});
      await agent.stop();
    })();
    return stopping;
  }

  let greeted = false;
  function participantJoined(): void {
    clearTimeout(joinTimer);
    sendReady();
    if (greeted) return;
    greeted = true;
    agent.say(speech.greeting).catch(reportError);
  }

  joinTimer = setTimeout(() => {
    if (!greeted) void stop("no_participant");
  }, JOIN_TIMEOUT_MINUTES * 60_000);
  room.on("participantConnected", participantJoined);
  if (room.remoteParticipants.size > 0) participantJoined();

  return { done, stop: () => stop("stopped") };
}
