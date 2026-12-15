import { findInjectionPatterns, type InjectionPattern } from "./injection";
import type { OutOfScopeTopic } from "./scope";

/** Has no field for the visitor's text, so it cannot be logged by accident. */
export type GuardLogEvent =
  | { event: "scope_declined"; topic: OutOfScopeTopic }
  | { event: "injection_flagged"; route: "chat" | "jd-match"; patterns: InjectionPattern[] };

export type GuardLogger = (event: GuardLogEvent) => void;

export const consoleGuardLogger: GuardLogger = (event) => console.info(JSON.stringify(event));

export function flagInjection(route: "chat" | "jd-match", text: string, log: GuardLogger): void {
  const patterns = findInjectionPatterns(text);
  if (patterns.length > 0) log({ event: "injection_flagged", route, patterns });
}
