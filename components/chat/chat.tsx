"use client";

import { useChat } from "@ai-sdk/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { createChatTransport, describeError } from "@/lib/chat/client";
import type { ChatUIMessage } from "@/lib/chat/events";
import { resumeUrl } from "@/lib/site";

import { Composer } from "./composer";
import { AnswerMessage, Thinking, UserMessage } from "./message";
import { Welcome } from "./welcome";

/** Re-render at most this often while tokens arrive. */
const THROTTLE_MS = 50;
/** Closer to the end than this counts as "reading along", so the view keeps following. */
const FOLLOW_PX = 80;

export function Chat() {
  const [transport] = useState(createChatTransport);
  const { messages, sendMessage, regenerate, stop, status, error } = useChat<ChatUIMessage>({
    transport,
    throttle: THROTTLE_MS,
  });
  const busy = status === "submitted" || status === "streaming";
  const last = messages.at(-1);

  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useEffect(() => {
    const element = scroller.current;
    if (element && following.current) element.scrollTop = element.scrollHeight;
  }, [messages, status]);

  function ask(text: string) {
    following.current = true;
    void sendMessage({ text });
  }

  function askSuggestion(question: string) {
    // The clicked button disappears, which would drop keyboard focus. The input is not the
    // target, because focusing it opens the on-screen keyboard over the answer.
    scroller.current?.focus();
    ask(question);
  }

  return (
    <>
      <div
        ref={scroller}
        role="region"
        aria-label="Conversation"
        tabIndex={0}
        onScroll={({ currentTarget: el }) => {
          following.current = el.scrollHeight - el.scrollTop - el.clientHeight < FOLLOW_PX;
        }}
        className="focus-visible:ring-ring/50 min-h-0 flex-1 overflow-y-auto outline-none focus-visible:ring-3 focus-visible:ring-inset"
      >
        <div className="mx-auto w-full max-w-2xl px-4 py-6">
          {messages.length === 0 && <Welcome onAsk={askSuggestion} />}
          <ol className="space-y-6">
            {messages.map((message) =>
              message.role === "user" ? (
                <UserMessage key={message.id} message={message} />
              ) : (
                <AnswerMessage key={message.id} message={message} live={busy && message === last} />
              ),
            )}
            {busy && last?.role === "user" && (
              <li>
                <Thinking label="Thinking" />
              </li>
            )}
          </ol>
          {error && (
            <div
              role="alert"
              className="border-destructive/40 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm"
            >
              <p>
                {describeError(error)} You can also read{" "}
                <Link
                  href={resumeUrl}
                  className="focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3"
                >
                  Habib&apos;s resume
                </Link>
                .
              </p>
              <Button variant="outline" size="lg" onClick={() => void regenerate()}>
                Try again
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Announces start and end only; reading out every token would be noise. */}
      <p role="status" className="sr-only">
        {busy ? "Answering" : status === "ready" && last?.role === "assistant" && "Answer ready"}
      </p>

      <div className="mx-auto w-full max-w-2xl px-4 pb-4">
        <Composer busy={busy} onSend={ask} onStop={() => void stop()} />
      </div>
    </>
  );
}
