import { SectionChip } from "@/components/section-chip";
import type { Citation } from "@/lib/chat/events";

/**
 * The resume sections behind an answer. Takes the server's checked citations, never IDs read
 * from the answer text, so an invented source cannot appear here.
 */
export function Sources({ citations }: { citations: Citation[] }) {
  if (citations.length === 0) return null;
  return (
    <section aria-label="Sources" className="flex flex-wrap items-center gap-2 text-sm">
      <p aria-hidden className="text-muted-foreground">
        Sources
      </p>
      <ul className="contents">
        {citations.map((citation) => (
          <li key={citation.id} className="max-w-full">
            <SectionChip citation={citation} />
          </li>
        ))}
      </ul>
    </section>
  );
}
