const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export const log = {
  info(text: string): void {
    console.log(text);
  },
  warn(text: string): void {
    console.warn(text);
  },
  /** One conversation line: `14:02:11 heard  What can you do?` */
  event(kind: "heard" | "said" | "error", text: string): void {
    const line = `${clock.format(new Date())} ${kind.padEnd(6)} ${text}`;
    if (kind === "error") console.error(line);
    else console.log(line);
  },
};

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
