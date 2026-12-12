import { z } from "zod";

/**
 * Knowledge-base schema. Every object is strict: unknown keys are errors, so a stray
 * field such as `salary` or `nationalId` in a draft can never reach the prompt.
 */

/** A kebab-case section ID that must start with the given prefix, e.g. `exp-acme-2021`. */
export function sectionId(prefix: string) {
  return z
    .string()
    .regex(
      new RegExp(`^${prefix}(-[a-z0-9]+)+$`),
      `must be "${prefix}-" followed by kebab-case words (lowercase letters, digits, hyphens)`,
    );
}

const text = z.string().trim().min(1, "must not be empty");
const textList = z.array(text);

/** "YYYY" or "YYYY-MM". */
const yearMonth = z.coerce // unquoted YAML years (2018) arrive as numbers
  .string()
  .regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, 'must be "YYYY" or "YYYY-MM"');

const period = { start: yearMonth, end: z.union([yearMonth, z.literal("present")]) };

/** Lexical compare works for YYYY and YYYY-MM; "present" is always last. */
function endNotBeforeStart(value: { start: string; end: string }): boolean {
  return value.end === "present" || value.end >= value.start.slice(0, value.end.length);
}
const endAfterStart = { message: "end must not be before start", path: ["end"] };

export const profileSchema = z.strictObject({
  id: z.literal("profile"),
  name: text,
  displayName: text,
  headline: text,
  summary: text,
  location: z.strictObject({ city: text, country: text }),
});

export const contactSchema = z.strictObject({
  id: z.literal("contact"),
  email: z.email(),
  phone: text.optional(),
  linkedin: z.url().optional(),
  github: z.url().optional(),
  website: z.url().optional(),
});

export const experienceSchema = z
  .strictObject({
    id: sectionId("exp"),
    company: text,
    role: text,
    location: text.optional(),
    ...period,
    summary: text.optional(),
    highlights: textList.default([]),
    tech: textList.default([]),
  })
  .refine(endNotBeforeStart, endAfterStart);

export const projectSchema = z.strictObject({
  id: sectionId("proj"),
  name: text,
  /** Where or for whom it was built, e.g. "BJIT Limited client project" or "Personal project". */
  context: text.optional(),
  role: text.optional(),
  period: text.optional(),
  summary: text,
  highlights: textList.default([]),
  tech: textList.default([]),
  links: z.array(z.url()).default([]),
});

export const skillGroupSchema = z.strictObject({
  id: sectionId("skill"),
  category: text,
  items: textList.min(1),
});

export const educationSchema = z
  .strictObject({
    id: sectionId("edu"),
    institution: text,
    degree: text,
    field: text.optional(),
    ...period,
    notes: text.optional(),
  })
  .refine(endNotBeforeStart, endAfterStart);

export const certificationSchema = z.strictObject({
  id: sectionId("cert"),
  name: text,
  issuer: text,
  date: yearMonth.optional(),
  url: z.url().optional(),
});

export const languageSchema = z.strictObject({
  id: sectionId("lang"),
  language: text,
  level: text,
});

export const awardSchema = z.strictObject({
  id: sectionId("award"),
  title: text,
  issuer: text.optional(),
  date: yearMonth.optional(),
  description: text.optional(),
});

/** Front matter of a Markdown note in `knowledge/notes/*.md`. */
export const noteFrontMatterSchema = z.strictObject({
  id: sectionId("note"),
  title: text,
  relatesTo: z.array(z.string()).default([]),
});

/** File name -> schema. Required files must exist; list files hold a YAML array. */
export const knowledgeFiles = {
  "profile.yaml": { schema: profileSchema, list: false, required: true },
  "contact.yaml": { schema: contactSchema, list: false, required: true },
  "experience.yaml": { schema: experienceSchema, list: true, required: true },
  "skills.yaml": { schema: skillGroupSchema, list: true, required: true },
  "projects.yaml": { schema: projectSchema, list: true, required: false },
  "education.yaml": { schema: educationSchema, list: true, required: false },
  "certifications.yaml": { schema: certificationSchema, list: true, required: false },
  "languages.yaml": { schema: languageSchema, list: true, required: false },
  "awards.yaml": { schema: awardSchema, list: true, required: false },
} as const;

export type Profile = z.infer<typeof profileSchema>;
export type Contact = z.infer<typeof contactSchema>;
export type Experience = z.infer<typeof experienceSchema>;
export type Project = z.infer<typeof projectSchema>;
export type SkillGroup = z.infer<typeof skillGroupSchema>;
export type Education = z.infer<typeof educationSchema>;
export type Certification = z.infer<typeof certificationSchema>;
export type Language = z.infer<typeof languageSchema>;
export type Award = z.infer<typeof awardSchema>;
export type Note = z.infer<typeof noteFrontMatterSchema> & { body: string };

export type SectionKind =
  | "profile"
  | "contact"
  | "experience"
  | "project"
  | "skill"
  | "education"
  | "certification"
  | "language"
  | "award"
  | "note";

/** A citable section: what citation chips and the citation validator need. */
export interface Section {
  id: string;
  kind: SectionKind;
  title: string;
}

export interface KnowledgeBase {
  profile: Profile;
  contact: Contact;
  experience: Experience[];
  skills: SkillGroup[];
  projects: Project[];
  education: Education[];
  certifications: Certification[];
  languages: Language[];
  awards: Award[];
  notes: Note[];
  /** Every section by ID, in file order. */
  sections: ReadonlyMap<string, Section>;
}
