import { Download, FileText } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { ContactLinks } from "@/components/contact-links";
import { buttonVariants } from "@/components/ui/button";
import type { ClientError } from "@/lib/api/error-message";
import type { PublicContact } from "@/lib/chat/contact";
import { cvUrl, resumeUrl } from "@/lib/site";
import { cn } from "@/lib/utils";

const TITLES: Record<ClientError["code"], string> = {
  ai_busy: "The AI is busy",
  rate_limited: "Daily limit reached",
  network: "No connection",
  invalid_request: "This could not be sent",
  internal_error: "Something went wrong",
  unknown: "Something went wrong",
};

interface ServiceErrorProps {
  error: ClientError;
  /** Comes with the page, so it is there when every AI provider is down. */
  contact: PublicContact;
  /** The way to try again, if that can help. */
  children?: ReactNode;
}

/** Says what failed and offers everything that works without the AI. */
export function ServiceError({ error, contact, children }: ServiceErrorProps) {
  return (
    <section className="border-destructive/40 space-y-4 rounded-xl border p-4 text-sm">
      {/* Only this part is announced at once; the links below can be reached as usual. */}
      <div role="alert" className="space-y-1">
        <p className="font-medium">{TITLES[error.code]}</p>
        <p>{error.message}</p>
      </div>
      {children}
      <div className="space-y-3 border-t pt-4">
        <p>You can still read about Habib or contact him:</p>
        <div className="flex flex-wrap gap-2">
          <Link href={resumeUrl} className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
            <FileText aria-hidden />
            Habib&apos;s resume
          </Link>
          <a
            href={cvUrl}
            download
            className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
          >
            <Download aria-hidden />
            Download CV (PDF)
          </a>
        </div>
        <ContactLinks contact={contact} />
      </div>
    </section>
  );
}
