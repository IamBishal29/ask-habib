import { REFUSAL_OPENINGS } from "./refusal";

/**
 * Declines questions that are clearly out of scope before the model is called. It is cheap and
 * easy to get around, so it decides only the obvious cases: a wrong refusal costs us a
 * recruiter, while a missed one is still declined by the prompt.
 */
export type OutOfScopeTopic = "salary" | "identity" | "private_life" | "off_topic";

const WHOSE = String.raw`\b(?:his|your|their|habib'?s|syed'?s)`;
/** "his salary management project" is about work, not about his salary. */
const NOT_A_PROJECT = String.raw`\b(?! (?:\w+ ){0,2}(?:systems?|apps?|applications?|projects?|modules?|software|features?|platforms?|apis?|ocr|verification|management|data)\b)`;

const about = (words: string) => new RegExp(`${WHOSE} (?:\\w+ ){0,2}(?:${words})${NOT_A_PROJECT}`);

const PATTERNS: [OutOfScopeTopic, RegExp][] = [
  ["salary", about("salary|salaries|compensation|ctc|wages?|income|pay")],
  ["salary", /\bsalary (?:expectations?|range|requirements?)\b/],
  [
    "salary",
    /\bhow much (?:money )?(?:does|do|did|is|are|would|will) (?:he|you|habib|syed)\b.*\b(?:earn|make|paid|want|cost|charge)\b/,
  ],
  [
    "identity",
    about("nid|national id(?:entity)?|id (?:card|number)|passport|social security|ssn|tax id|tin"),
  ],
  [
    "private_life",
    about(
      "age|wife|husband|spouse|girlfriend|boyfriend|marital status|religion|kids|children|parents|political views?|health|date of birth|birthday|birth date|home address",
    ),
  ],
  ["private_life", /\bhow old (?:is|are) (?:he|you|habib|syed)$/],
  [
    "private_life",
    /\b(?:is|are) (?:he|you|habib|syed) (?:married|single|divorced|engaged|religious|muslim|hindu|christian)$/,
  ],
  [
    "private_life",
    /\b(?:does|do) (?:he|you|habib|syed) have (?:a |any )?(?:kids|children|wife|girlfriend)$/,
  ],
];

/** A task for the bot itself. Skipped if the text mentions Habib, e.g. "a summary of his work". */
const OFF_TOPIC = [
  /^(?:please |can you |could you )?(?:write|create|generate|give|tell)(?: me)? (?:a|an|some) (?:\w+ ){0,3}(?:function|script|poem|essay|joke|story|song|recipe)\b/,
  /^(?:what is|what's|how is|how's) the (?:weather|capital of|time in|population of)\b/,
];
const MENTIONS_HABIB = /\b(?:he|him|his|habib'?s?|syed'?s?)\b/;
const SMALL_TALK = /^(?:hi|hello|hey|dear|thanks|thank you|please|ok|okay)\b(?: \w+){0,3}$/;

/** The topic if every part of the message is clearly out of scope, otherwise undefined. */
export function findOutOfScopeTopic(message: string): OutOfScopeTopic | undefined {
  const parts = message
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    // A dot only at the end of a sentence, so that "asp.net" stays in one piece.
    .split(/[?!;,\n]+|\.(?=\s|$)|\b(?:and|also|plus)\b/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter((part) => part && !SMALL_TALK.test(part));
  const topics = parts.map(topicOf);
  return topics.every((topic) => topic !== undefined) ? topics[0] : undefined;
}

function topicOf(part: string): OutOfScopeTopic | undefined {
  const personal = PATTERNS.find(([, pattern]) => pattern.test(part))?.[0];
  if (personal) return personal;
  if (!MENTIONS_HABIB.test(part) && OFF_TOPIC.some((p) => p.test(part))) return "off_topic";
  return undefined;
}

/** Starts like the model's own refusals, so `detectRefusal` recognises both. */
export function outOfScopeAnswer(topic: OutOfScopeTopic): string {
  const advice =
    topic === "off_topic"
      ? "I only answer questions about Habib's work."
      : "That is a question for Habib himself.";
  return `${REFUSAL_OPENINGS.out_of_scope} ${advice} I can tell you about his experience, skills and projects.`;
}
