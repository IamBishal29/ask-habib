import { CircleCheck, CircleHelp, CircleMinus, type LucideIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";

import { ContactLinks } from "@/components/contact-links";
import { SectionChip } from "@/components/section-chip";
import type { Citation } from "@/lib/chat/events";
import type { PublicContact } from "@/lib/chat/contact";
import { shortenQuote } from "@/lib/jd-match/client";
import type { Evidence, JdMatchResult } from "@/lib/jd-match/types";

interface ResultsProps {
  result: JdMatchResult;
  contact: PublicContact;
  /** Receives focus when the result arrives, so keyboard and screen-reader users land on it. */
  headingRef: Ref<HTMLHeadingElement>;
}

export function Results({ result, contact, headingRef }: ResultsProps) {
  const { matches, notEvidenced, gaps } = result;
  const total = matches.length + notEvidenced.length + gaps.length;
  const citations = new Map(result.citations.map((citation) => [citation.id, citation]));

  return (
    <section aria-labelledby="result" className="space-y-8">
      <div className="space-y-2">
        <h2
          id="result"
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-semibold tracking-tight outline-none"
        >
          {total === 0
            ? "No requirements found"
            : `Evidence found for ${matches.length} of ${total} requirements`}
        </h2>
        {/* A count, not a score: requirements differ in weight, and only the reader knows how. */}
        <p className="text-muted-foreground text-sm">
          {total === 0
            ? "The text does not seem to list any. Paste the part with the skills or experience you need."
            : "Compared by AI. Every quote was checked against his resume, but please judge for yourself whether it fits."}
        </p>
      </div>

      {matches.length > 0 && (
        <Group
          icon={CircleCheck}
          title="Matches"
          count={matches.length}
          description="Backed by his resume. Open a source to read it in context."
        >
          {matches.map(({ requirement, evidence }) => (
            <li key={requirement} className="space-y-3 p-4">
              <p className="font-medium wrap-anywhere">{requirement}</p>
              <ul className="space-y-3">
                {groupBySection(evidence).map(([sectionId, quotes]) => (
                  <Source
                    key={sectionId}
                    quotes={quotes}
                    requirement={requirement}
                    citation={citations.get(sectionId)}
                  />
                ))}
              </ul>
            </li>
          ))}
        </Group>
      )}

      {notEvidenced.length > 0 && (
        <Group
          icon={CircleHelp}
          title="Not evidenced"
          count={notEvidenced.length}
          description="The AI suggested a match, but its evidence could not be confirmed. Do not count these as matches."
        >
          <Requirements items={notEvidenced} />
        </Group>
      )}

      {gaps.length > 0 && (
        <Group
          icon={CircleMinus}
          title="Gaps"
          count={gaps.length}
          description="Not found in his resume. That does not prove he lacks them."
        >
          <Requirements items={gaps} />
        </Group>
      )}

      {gaps.length + notEvidenced.length > 0 && (
        <section aria-labelledby="ask-habib" className="space-y-2 text-sm">
          <h3 id="ask-habib" className="font-medium">
            Ask Habib about the open points
          </h3>
          <ContactLinks contact={contact} />
        </section>
      )}
    </section>
  );
}

interface GroupProps {
  icon: LucideIcon;
  title: string;
  count: number;
  description: string;
  children: ReactNode;
}

function Group({ icon: Icon, title, count, description, children }: GroupProps) {
  const id = title.toLowerCase().replace(" ", "-");
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div className="space-y-1">
        <h3 id={id} className="flex items-center gap-2 font-semibold">
          <Icon aria-hidden className="size-5 shrink-0" />
          {title} ({count})
        </h3>
        <p className="text-muted-foreground text-sm">{description}</p>
      </div>
      <ul className="bg-card divide-y rounded-xl border text-sm">{children}</ul>
    </section>
  );
}

function Requirements({ items }: { items: { requirement: string }[] }) {
  return items.map(({ requirement }) => (
    <li key={requirement} className="px-4 py-3 wrap-anywhere">
      {requirement}
    </li>
  ));
}

/** One entry per section, so that two quotes from the same place share one link. */
function groupBySection(evidence: Evidence[]): [sectionId: string, quotes: string[]][] {
  const groups = new Map<string, Set<string>>();
  for (const { sectionId, quote } of evidence) {
    groups.set(sectionId, (groups.get(sectionId) ?? new Set()).add(quote));
  }
  return [...groups].map(([sectionId, quotes]) => [sectionId, [...quotes]]);
}

interface SourceProps {
  quotes: string[];
  requirement: string;
  citation?: Citation;
}

function Source({ quotes, requirement, citation }: SourceProps) {
  // For a listed skill the quote is only its name. Say so instead of repeating the word.
  const isName = (quote: string) => quote.toLowerCase() === requirement.toLowerCase();
  return (
    <li className="space-y-2">
      {quotes.some(isName) && <p className="text-muted-foreground">Named in this section</p>}
      {quotes
        .filter((quote) => !isName(quote))
        .map((quote) => (
          <blockquote key={quote} className="text-muted-foreground border-l-2 pl-3 wrap-anywhere">
            “{shortenQuote(quote)}”
          </blockquote>
        ))}
      {citation && (
        <div className="flex">
          <SectionChip citation={citation} />
        </div>
      )}
    </li>
  );
}
