"use client";

import { ArrowUp, Square } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { CHAT_LIMITS } from "@/lib/chat/limits";

interface ComposerProps {
  busy: boolean;
  onSend: (question: string) => void;
  onStop: () => void;
}

export function Composer({ busy, onSend, onStop }: ComposerProps) {
  const [draft, setDraft] = useState("");
  const question = draft.trim();

  function send() {
    if (busy || !question) return;
    onSend(question);
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // While composing Bangla or Japanese text, Enter confirms a word instead of sending.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  }

  return (
    <form
      className="bg-background focus-within:border-ring focus-within:ring-ring/50 flex items-end gap-2 rounded-2xl border p-2 focus-within:ring-3"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <label htmlFor="question" className="sr-only">
        Your question about Habib
      </label>
      {/* readOnly, not disabled: a disabled field would lose keyboard focus on every answer. */}
      <textarea
        id="question"
        rows={1}
        value={draft}
        readOnly={busy}
        aria-disabled={busy}
        maxLength={CHAT_LIMITS.questionChars}
        placeholder={busy ? "Answering…" : "Ask about Habib's work"}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        className="placeholder:text-muted-foreground field-sizing-content max-h-40 min-h-9 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-base outline-none"
      />
      {busy ? (
        <Button
          key="stop"
          type="button"
          size="icon-lg"
          aria-label="Stop answering"
          onClick={onStop}
        >
          <Square aria-hidden />
        </Button>
      ) : (
        <Button
          key="send"
          type="submit"
          size="icon-lg"
          aria-label="Send question"
          disabled={!question}
        >
          <ArrowUp aria-hidden />
        </Button>
      )}
    </form>
  );
}
