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

/** A link to the resume section behind a claim. Takes only citations the server has checked. */
export function SectionChip({ citation: { id, kind, title } }: { citation: Citation }) {
  return (
    // A new tab, so that the answer stays on screen next to its source.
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
  );
}
