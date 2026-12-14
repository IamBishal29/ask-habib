import type { Metadata } from "next";

import { Resume } from "@/components/resume/resume";
import { SiteHeader } from "@/components/site-header";
import { publicContact } from "@/lib/chat/contact";
import { loadKnowledgeBase } from "@/lib/knowledge";
import { personJsonLd } from "@/lib/resume-seo";
import { pageTitle, resumeUrl } from "@/lib/site";

// Read once at module scope: a static page with no LLM call, so it works when the AI is down.
const kb = await loadKnowledgeBase();
const { name, headline, location } = kb.profile;
const title = pageTitle(`${name} – Resume`);
const description = `Resume of ${name}, ${headline} in ${location.city}, ${location.country}: experience, projects, skills, education and certifications.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: resumeUrl },
  openGraph: { type: "profile", title, description, url: resumeUrl },
};

export default function ResumePage() {
  return (
    <>
      <SiteHeader contact={publicContact(kb)} />
      <main>
        <Resume kb={kb} />
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: personJsonLd(kb) }} />
    </>
  );
}
