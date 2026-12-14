import type { ReactNode } from "react";

import { Markdown } from "@/components/chat/markdown";
import { ContactLinks } from "@/components/contact-links";
import { publicContact } from "@/lib/chat/contact";
import type { KnowledgeBase } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

import { formatMonth, formatPeriod } from "./dates";

/**
 * The knowledge base as a classic resume. Every section's anchor is its knowledge-base ID,
 * because citation chips link to `/resume#<section-id>`.
 */
export function Resume({ kb }: { kb: KnowledgeBase }) {
  const { profile } = kb;
  return (
    <article className="mx-auto w-full max-w-3xl space-y-10 px-4 py-8 print:max-w-none print:space-y-6 print:p-0">
      <header className="space-y-4">
        <div id={profile.id} className={ANCHOR}>
          <h1 className="text-3xl font-semibold tracking-tight">{profile.name}</h1>
          <p className="text-muted-foreground mt-1 text-lg">{profile.headline}</p>
          <p className="mt-4 leading-7">{profile.summary}</p>
        </div>
        <div id={kb.contact.id} className={ANCHOR}>
          <h2 className="sr-only">Contact</h2>
          <ContactLinks contact={publicContact(kb)} />
        </div>
      </header>

      <Group title="Experience" items={kb.experience}>
        {(e) => (
          <Entry
            key={e.id}
            id={e.id}
            title={`${e.role}, ${e.company}`}
            aside={formatPeriod(e.start, e.end)}
            subtitle={e.location}
            summary={e.summary}
            highlights={e.highlights}
            tech={e.tech}
          />
        )}
      </Group>
      <Group title="Projects" items={kb.projects}>
        {(p) => (
          <Entry
            key={p.id}
            id={p.id}
            title={p.name}
            aside={p.period}
            subtitle={[p.context, p.role].filter(Boolean).join(" · ")}
            summary={p.summary}
            highlights={p.highlights}
            tech={p.tech}
            links={p.links}
          />
        )}
      </Group>
      <Group title="Skills" items={kb.skills}>
        {(g) => <Entry key={g.id} id={g.id} title={g.category} summary={g.items.join(", ")} />}
      </Group>
      <Group title="Education" items={kb.education}>
        {(e) => (
          <Entry
            key={e.id}
            id={e.id}
            title={[e.degree, e.field].filter(Boolean).join(", ")}
            aside={formatPeriod(e.start, e.end)}
            subtitle={e.institution}
            summary={e.notes}
          />
        )}
      </Group>
      <Group title="Certifications" items={kb.certifications}>
        {(c) => (
          <Entry
            key={c.id}
            id={c.id}
            title={c.name}
            aside={c.date && formatMonth(c.date)}
            subtitle={c.issuer}
            links={c.url ? [c.url] : []}
          />
        )}
      </Group>
      <Group title="Awards" items={kb.awards}>
        {(a) => (
          <Entry
            key={a.id}
            id={a.id}
            title={a.title}
            aside={a.date && formatMonth(a.date)}
            subtitle={a.issuer}
            summary={a.description}
          />
        )}
      </Group>
      <Group title="Languages" items={kb.languages}>
        {(l) => <Entry key={l.id} id={l.id} title={l.language} subtitle={l.level} />}
      </Group>
      <Group title="Notes" items={kb.notes}>
        {(n) => (
          <Entry key={n.id} id={n.id} title={n.title}>
            <Markdown text={n.body} />
          </Entry>
        )}
      </Group>
    </article>
  );
}

/** Highlights the section a citation chip led to. */
const ANCHOR =
  "scroll-mt-4 rounded-lg target:bg-muted target:ring-8 target:ring-muted print:target:bg-transparent print:target:ring-0";

function Group<T>({
  title,
  items,
  children,
}: {
  title: string;
  items: T[];
  children: (item: T) => ReactNode;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-label={title} className="space-y-5 print:space-y-3">
      <h2 className="border-b pb-1 text-xl font-semibold tracking-tight">{title}</h2>
      {items.map(children)}
    </section>
  );
}

interface EntryProps {
  id: string;
  title: string;
  /** Dates, shown on the right. */
  aside?: string;
  subtitle?: string;
  summary?: string;
  highlights?: string[];
  tech?: string[];
  links?: string[];
  children?: ReactNode;
}

function Entry(props: EntryProps) {
  const { id, title, aside, subtitle, summary, highlights = [], tech = [], links = [] } = props;
  return (
    // Short entries stay on one printed page; a long job may continue on the next.
    <div
      id={id}
      className={cn(ANCHOR, "space-y-1.5", highlights.length === 0 && "break-inside-avoid")}
    >
      <div className="flex break-after-avoid flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-medium">{title}</h3>
        {aside && <p className="text-muted-foreground text-sm">{aside}</p>}
      </div>
      {subtitle && <p className="text-muted-foreground text-sm">{subtitle}</p>}
      {summary && <p className="leading-7">{summary}</p>}
      {highlights.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 leading-7">
          {highlights.map((highlight) => (
            <li key={highlight}>{highlight}</li>
          ))}
        </ul>
      )}
      {tech.length > 0 && (
        <p className="text-muted-foreground text-sm">
          <span className="font-medium">Tech:</span> {tech.join(", ")}
        </p>
      )}
      {links.map((link) => (
        <p key={link} className="text-sm wrap-anywhere">
          <a
            href={link}
            className="focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3"
          >
            {link}
          </a>
        </p>
      ))}
      {props.children}
    </div>
  );
}
