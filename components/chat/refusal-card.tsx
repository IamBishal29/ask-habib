import { Download } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import type { Refusal } from "@/lib/chat/events";

/** Shown under a refusal: how to get the answer from Habib himself. */
export function RefusalCard({ refusal: { contact, cvUrl } }: { refusal: Refusal }) {
  const links = [
    { label: contact.email, href: `mailto:${contact.email}` },
    contact.phone && { label: contact.phone, href: `tel:${contact.phone.replace(/[^\d+]/g, "")}` },
    contact.linkedin && { label: "LinkedIn", href: contact.linkedin },
    contact.github && { label: "GitHub", href: contact.github },
    contact.website && { label: "Website", href: contact.website },
  ].filter((link) => !!link);

  return (
    <section aria-label="Contact Habib" className="bg-card space-y-3 rounded-xl border p-4 text-sm">
      <p className="font-medium">Ask Habib directly</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        {links.map(({ label, href }) => (
          <li key={href} className="wrap-anywhere">
            <a
              href={href}
              className="focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
      <a href={cvUrl} download className={buttonVariants({ variant: "outline", size: "lg" })}>
        <Download aria-hidden />
        Download CV (PDF)
      </a>
    </section>
  );
}
