// Messages between this worker and the dashboard's Voice agent tab, sent as room data packets.
// See "Messages to the dashboard" in the README.
import type { AgentState } from "@dtelecom/agents-js";

export const TOPIC = "playground-agent";
const VERSION = 1;
const MAX_TEXT_LENGTH = 4000;

export type WorkerMessage =
  | { type: "ready"; model: string; language: string; voice: string }
  | { type: "state"; state: AgentState }
  | { type: "hearing"; text: string }
  | { type: "heard"; text: string }
  | { type: "saying"; text: string; playing: string }
  | { type: "said"; text: string; interrupted?: true }
  | { type: "error"; message: string }
  | { type: "ending"; reason: "stopped" };

const cut = (text: string): string => text.slice(0, MAX_TEXT_LENGTH);

function cutTexts(message: WorkerMessage): WorkerMessage {
  if (message.type === "saying") return { ...message, text: cut(message.text), playing: cut(message.playing) };
  return "text" in message ? { ...message, text: cut(message.text) } : message;
}

export function encode(message: WorkerMessage): Uint8Array {
  return new TextEncoder().encode(JSON.stringify({ v: VERSION, ...cutTexts(message) }));
}

/** A `hello` from the dashboard, which asks the worker to send `ready`. */
export function isHello(payload: Uint8Array, topic: string | undefined): boolean {
  if (topic !== TOPIC) return false;
  try {
    const message: unknown = JSON.parse(new TextDecoder().decode(payload));
    if (typeof message !== "object" || message === null) return false;
    const { v, type } = message as { v?: unknown; type?: unknown };
    return v === VERSION && type === "hello";
  } catch {
    return false;
  }
}
