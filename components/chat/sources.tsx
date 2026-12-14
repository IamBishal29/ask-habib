import type { Citation } from "@/lib/chat/events";
import type { SectionKind } from "@/lib/knowledge";
import { resumeSectionUrl } from "@/lib/site";

const KIND_LABELS: Record<SectionKind, string> = {
  profile: "Profile",
  contact: "Contact",
  experience: "Experience",
  project: "Project",
  skill: "Skills",
  education: "Education",
  certification: "Certification",
  language: "Language",
  award: "Award",
  note: "Note",
};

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
        {citations.map(({ id, kind, title }) => (
          <li key={id} className="max-w-full">
            {/* A new tab, because the conversation exists only in this one. */}
            <a
              href={resumeSectionUrl(id)}
              target="_blank"
              rel="noopener"
              className="hover:bg-muted focus-visible:border-ring focus-visible:ring-ring/50 block rounded-2xl border px-3 py-1 wrap-anywhere transition-colors outline-none focus-visible:ring-3"
            >
              {KIND_LABELS[kind] !== title && (
                <span className="text-muted-foreground">{KIND_LABELS[kind]}: </span>
              )}
              {title}
              <span className="sr-only"> (opens the resume in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
