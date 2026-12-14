import type { KnowledgeBase } from "@/lib/knowledge";

/**
 * schema.org data that tells search engines who the page is about. Email and phone stay out:
 * people can read them on the page, and this format mostly helps scrapers collect them.
 */
export function personJsonLd({ profile, contact, skills, education }: KnowledgeBase): string {
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    alternateName: profile.displayName,
    jobTitle: profile.headline,
    address: {
      "@type": "PostalAddress",
      addressLocality: profile.location.city,
      addressCountry: profile.location.country,
    },
    sameAs: [contact.linkedin, contact.github, contact.website].filter(Boolean),
    alumniOf: education.map((e) => ({
      "@type": "EducationalOrganization",
      name: e.institution,
    })),
    knowsAbout: skills.flatMap((group) => group.items),
  };
  // Escaped, so text from the knowledge base cannot close the <script> tag.
  return JSON.stringify(person).replace(/</g, "\\u003c");
}
