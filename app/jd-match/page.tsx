import type { Metadata } from "next";

import { JdMatch } from "@/components/jd-match/jd-match";
import { SiteHeader } from "@/components/site-header";
import { publicContact } from "@/lib/chat/contact";
import { loadKnowledgeBase } from "@/lib/knowledge";
import { jdMatchUrl, pageTitle } from "@/lib/site";

// Read once at module scope, so the page stays static. Only the comparison needs the AI.
const contact = publicContact(await loadKnowledgeBase());

export const metadata: Metadata = {
  title: pageTitle("Job match"),
  description:
    "Paste a job description and see which requirements Syed Ahasan Habib's resume supports, with a source for each match, and which it does not.",
  alternates: { canonical: jdMatchUrl },
};

export default function JdMatchPage() {
  return (
    <>
      <SiteHeader contact={contact} />
      <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            Does Habib fit your job?
          </h1>
          <p className="text-muted-foreground">
            Paste a job description. You get the requirements his resume supports, with the source
            for each, and the ones it does not.
          </p>
        </div>
        <JdMatch contact={contact} />
      </main>
    </>
  );
}
