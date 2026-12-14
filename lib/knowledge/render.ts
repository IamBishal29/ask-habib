import type { KnowledgeBase } from "./schema";

/**
 * Renders the knowledge base as the compact Markdown the system prompt embeds.
 * Deterministic: same input, same text (fixed order, no dates or randomness), which keeps
 * evals reproducible and lets providers cache the prompt prefix. Each citable section
 * starts with a heading that carries its ID in square brackets, e.g. `### [exp-acme-2021]`.
 */
export function renderKnowledgeContext(kb: KnowledgeBase): string {
  const { profile, contact } = kb;
  const blocks: string[] = [];

  blocks.push(
    section(2, "profile", "Profile", [
      field("Name", `${profile.name} (called "${profile.displayName}")`),
      field("Headline", profile.headline),
      field("Location", `${profile.location.city}, ${profile.location.country}`),
      field("Summary", profile.summary),
    ]),
    section(2, "contact", "Contact", [
      field("Email", contact.email),
      field("Phone", contact.phone),
      field("LinkedIn", contact.linkedin),
      field("GitHub", contact.github),
      field("Website", contact.website),
    ]),
  );

  group(blocks, "Experience", kb.experience, (e) =>
    section(3, e.id, `${e.role} at ${e.company}`, [
      field("Period", period(e.start, e.end)),
      field("Location", e.location),
      field("Summary", e.summary),
      ...bullets(e.highlights),
      field("Tech", list(e.tech)),
    ]),
  );
  group(blocks, "Projects", kb.projects, (p) =>
    section(3, p.id, p.name, [
      field("Context", p.context),
      field("Role", p.role),
      field("Period", p.period),
      field("Summary", p.summary),
      ...bullets(p.highlights),
      field("Tech", list(p.tech)),
      field("Links", list(p.links)),
    ]),
  );
  group(blocks, "Skills", kb.skills, (g) => section(3, g.id, g.category, [list(g.items)]));
  group(blocks, "Education", kb.education, (e) =>
    section(3, e.id, `${e.degree}, ${e.institution}`, [
      field("Field", e.field),
      field("Period", period(e.start, e.end)),
      field("Notes", e.notes),
    ]),
  );
  group(blocks, "Certifications", kb.certifications, (c) =>
    section(3, c.id, c.name, [field("Issuer", c.issuer), field("Date", c.date)]),
  );
  group(blocks, "Languages", kb.languages, (l) =>
    section(3, l.id, l.language, [field("Level", l.level)]),
  );
  group(blocks, "Awards", kb.awards, (a) =>
    section(3, a.id, a.title, [
      field("Issuer", a.issuer),
      field("Date", a.date),
      field("Description", a.description),
    ]),
  );
  group(blocks, "Notes", kb.notes, (n) =>
    section(3, n.id, n.title, [field("Related", list(n.relatesTo)), n.body]),
  );

  return `${blocks.join("\n\n")}\n`;
}

/**
 * Each section's text by ID, cut from the same text the prompt embeds, so that a quote can be
 * checked against exactly what the model read. The ID itself is left out: it is not evidence.
 */
export function renderSections(kb: KnowledgeBase): Map<string, string> {
  const sections = new Map<string, string>();
  let current = "";
  for (const block of renderKnowledgeContext(kb).split(/\n+(?=#{2,3} )/)) {
    const heading = /^#{2,3} \[([a-z0-9-]+)\] /.exec(block);
    const id = heading?.[1];
    if (heading && id && kb.sections.has(id)) {
      current = id;
      sections.set(id, block.slice(heading[0].length));
    } else if (current.startsWith("note-")) {
      // A heading inside a note. Any other heading without an ID only groups sections.
      sections.set(current, `${sections.get(current)}\n${block}`);
    }
  }
  return sections;
}

function group<T>(blocks: string[], title: string, items: T[], render: (item: T) => string) {
  if (items.length > 0) blocks.push(`## ${title}`, ...items.map(render));
}

function section(level: 2 | 3, id: string, title: string, lines: (string | undefined)[]) {
  const body = lines.filter((line): line is string => Boolean(line));
  return [`${"#".repeat(level)} [${id}] ${title}`, ...body].join("\n");
}

function field(label: string, value: string | undefined): string | undefined {
  return value ? `${label}: ${value}` : undefined;
}

function list(items: string[]): string | undefined {
  return items.length > 0 ? items.join(", ") : undefined;
}

function bullets(items: string[]): string[] {
  return items.map((item) => `- ${item}`);
}

function period(start: string, end: string): string {
  return `${start} to ${end}`;
}
