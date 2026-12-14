import { TriangleAlert } from "lucide-react";

import type { ChatUIMessage } from "@/lib/chat/events";
import { describeAnswer, messageText } from "@/lib/chat/view";

import { Markdown } from "./markdown";
import { RefusalCard } from "./refusal-card";
import { Sources } from "./sources";

export function UserMessage({ message }: { message: ChatUIMessage }) {
  // Plain text, not Markdown: visitors should see exactly what they typed.
  return (
    <li className="bg-muted ml-auto w-fit max-w-[85%] rounded-2xl px-4 py-2.5 wrap-anywhere whitespace-pre-wrap">
      <span className="sr-only">You asked: </span>
      {messageText(message)}
    </li>
  );
}

/** `live`: this answer is still arriving. */
export function AnswerMessage({ message, live }: { message: ChatUIMessage; live: boolean }) {
  const { text, revised, result } = describeAnswer(message);
  const notice = result
    ? result.caveat
    : !live && "This answer is incomplete, so its facts were not checked.";

  return (
    <li className="space-y-3">
      <span className="sr-only">AskHabib answered: </span>
      {text && <Markdown text={text} />}
      {live && !text && <Thinking label={revised ? "Correcting a figure" : "Thinking"} />}
      {result && <Sources citations={result.citations} />}
      {notice && (
        <p className="text-muted-foreground flex gap-2 text-sm">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {notice}
        </p>
      )}
      {result?.refusal && <RefusalCard refusal={result.refusal} />}
    </li>
  );
}

export function Thinking({ label }: { label: string }) {
  return <p className="text-muted-foreground motion-safe:animate-pulse">{label}…</p>;
}
