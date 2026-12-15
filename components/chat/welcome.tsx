import Link from "next/link";

import { Button } from "@/components/ui/button";
import { SUGGESTED_QUESTIONS } from "@/lib/chat/suggestions";
import { RETENTION_DAYS } from "@/lib/questions/retention";
import { jdMatchUrl } from "@/lib/site";

/** The empty state: says what the bot knows and offers questions it can answer. */
export function Welcome({ onAsk }: { onAsk: (question: string) => void }) {
  return (
    <section aria-labelledby="welcome" className="space-y-6 py-6 sm:py-14">
      <div className="space-y-2">
        <h2 id="welcome" className="text-2xl font-semibold tracking-tight text-balance">
          What would you like to know about Habib?
        </h2>
        <p className="text-muted-foreground">
          Ask about his experience, skills and projects. Answers come only from his reviewed CV
          data.
        </p>
      </div>
      <ul aria-label="Suggested questions" className="grid gap-2 sm:grid-cols-2">
        {SUGGESTED_QUESTIONS.map((question) => (
          <li key={question}>
            <Button
              variant="outline"
              className="h-full min-h-11 w-full justify-start px-3 py-2 text-left whitespace-normal"
              onClick={() => onAsk(question)}
            >
              {question}
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-sm">
        Hiring?{" "}
        <Link
          href={jdMatchUrl}
          className="text-foreground focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3"
        >
          Compare your job description with his resume
        </Link>
      </p>
      <p className="text-muted-foreground text-xs">
        Questions are saved for up to {RETENTION_DAYS} days, without your IP address, to improve the
        answers. Please leave out personal details.
      </p>
    </section>
  );
}
