"use client";

import { LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { ServiceError } from "@/components/service-error";
import { Button } from "@/components/ui/button";
import { canRetry, type ClientError } from "@/lib/api/error-message";
import type { PublicContact } from "@/lib/chat/contact";
import { formatCount, jdLength, lengthProblem, requestJdMatch } from "@/lib/jd-match/client";
import { JD_LIMITS, type JdMatchResult } from "@/lib/jd-match/types";
import { cn } from "@/lib/utils";

import { Results } from "./results";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; error: ClientError }
  | { status: "done"; result: JdMatchResult };

export function JdMatch({ contact }: { contact: PublicContact }) {
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string>();
  const [state, setState] = useState<State>({ status: "idle" });
  const input = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const request = useRef<AbortController>(null);

  const busy = state.status === "loading";
  const tooLong = jdLength(text) > JD_LIMITS.maxChars;

  async function compare() {
    if (busy) return;
    const found = lengthProblem(text);
    setProblem(found);
    if (found) {
      input.current?.focus();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setState({ status: "loading" });
    const response = await requestJdMatch(text.trim(), controller.signal);
    if (!response) return; // cancelled
    if (!response.ok) {
      setState({ status: "error", error: response.error });
      return;
    }
    // Render first, because the heading must exist before it can take focus.
    flushSync(() => setState({ status: "done", result: response.result }));
    heading.current?.focus();
  }

  function cancel() {
    request.current?.abort();
    setState({ status: "idle" });
    input.current?.focus();
  }

  return (
    <div className="space-y-8">
      <form
        noValidate
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void compare();
        }}
      >
        <label htmlFor="job-description" className="block font-medium">
          Job description
        </label>
        {/* No maxLength: the browser would cut a long paste without telling anyone. */}
        <textarea
          ref={input}
          id="job-description"
          value={text}
          readOnly={busy}
          aria-disabled={busy}
          aria-invalid={!!problem}
          aria-describedby={problem ? "jd-problem jd-hint" : "jd-hint"}
          placeholder="Paste the requirements here"
          onChange={(event) => {
            setText(event.target.value);
            setProblem(undefined);
          }}
          className="placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive block h-56 w-full resize-y rounded-xl border bg-transparent p-3 text-base outline-none focus-visible:ring-3"
        />
        {problem && (
          <p id="jd-problem" role="alert" className="text-destructive text-sm">
            {problem}
          </p>
        )}
        <div className="text-muted-foreground flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
          <p id="jd-hint">
            {JD_LIMITS.minChars} to {formatCount(JD_LIMITS.maxChars)} characters. An external AI
            service reads this text, so leave out anything confidential.
          </p>
          <p className={cn("tabular-nums", tooLong && "text-destructive font-medium")}>
            {formatCount(jdLength(text))} / {formatCount(JD_LIMITS.maxChars)}
          </p>
        </div>
        <div className="flex gap-2">
          {/* Not disabled while busy: a disabled button would drop keyboard focus. */}
          <Button type="submit" size="lg" aria-disabled={busy}>
            {busy && <LoaderCircle aria-hidden className="motion-safe:animate-spin" />}
            {busy ? "Comparing…" : "Compare with his resume"}
          </Button>
          {busy && (
            <Button variant="outline" size="lg" onClick={cancel}>
              Cancel
            </Button>
          )}
        </div>
      </form>

      <p role="status" className="sr-only">
        {busy && "Comparing the job description with his resume"}
      </p>

      {state.status === "error" && (
        <ServiceError error={state.error} contact={contact}>
          <p>
            Your text is still in the form
            {canRetry(state.error) && ", so you can compare again"}.
          </p>
        </ServiceError>
      )}

      {state.status === "done" && (
        <Results result={state.result} contact={contact} headingRef={heading} />
      )}
    </div>
  );
}
