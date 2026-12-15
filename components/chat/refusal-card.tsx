import { Download } from "lucide-react";

import { ContactLinks } from "@/components/contact-links";
import { buttonVariants } from "@/components/ui/button";
import type { Refusal } from "@/lib/chat/events";
import { cn } from "@/lib/utils";

/** Shown under a refusal: how to get the answer from Habib himself. */
export function RefusalCard({ refusal: { contact, cvUrl } }: { refusal: Refusal }) {
  return (
    <section aria-label="Contact Habib" className="bg-card space-y-3 rounded-xl border p-4 text-sm">
      <p className="font-medium">Ask Habib directly</p>
      <ContactLinks contact={contact} />
      <a href={cvUrl} download className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
        <Download aria-hidden />
        Download CV (PDF)
      </a>
    </section>
  );
}
