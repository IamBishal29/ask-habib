import type { Contact, KnowledgeBase } from "@/lib/knowledge";

/** Contact details shown on the site: in the header and with a refusal. */
export interface PublicContact extends Omit<Contact, "id"> {
  /** City and country only, never a street address. */
  location: string;
}

/** Listed one by one, so a new knowledge-base field is never published by accident. */
export function publicContact({ contact, profile }: KnowledgeBase): PublicContact {
  const { email, phone, linkedin, github, website } = contact;
  const { city, country } = profile.location;
  return { email, phone, linkedin, github, website, location: `${city}, ${country}` };
}
