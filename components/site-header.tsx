"use client";

import { BriefcaseBusiness, Download, Mail } from "lucide-react";
import Link from "next/link";

import { ContactLinks } from "@/components/contact-links";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import type { PublicContact } from "@/lib/chat/contact";
import { cvUrl, jdMatchUrl, resumeUrl, siteName } from "@/lib/site";
import { cn } from "@/lib/utils";

interface SiteHeaderProps {
  contact: PublicContact;
  /** Makes the site name the page's main heading, for pages without one of their own. */
  isHeading?: boolean;
}

export function SiteHeader({ contact, isHeading = false }: SiteHeaderProps) {
  const Name = isHeading ? "h1" : "p";
  return (
    <header className="flex items-center gap-1 border-b px-4 py-2 max-sm:px-3 print:hidden">
      <Name className="mr-auto text-lg font-semibold tracking-tight">
        <Link
          href="/"
          className="focus-visible:ring-ring/50 rounded-sm outline-none focus-visible:ring-3"
        >
          {siteName}
        </Link>
      </Name>
      <Link href={resumeUrl} className={buttonVariants({ variant: "ghost", size: "lg" })}>
        Resume
      </Link>
      <Link href={jdMatchUrl} className={buttonVariants({ variant: "ghost", size: "lg" })}>
        <BriefcaseBusiness aria-hidden />
        <span className="max-sm:sr-only">Job match</span>
      </Link>
      <Popover>
        <PopoverTrigger render={<Button variant="ghost" size="lg" />}>
          <Mail aria-hidden />
          <span className="max-sm:sr-only">Contact</span>
        </PopoverTrigger>
        <PopoverContent align="end" className="gap-3 p-4">
          <PopoverTitle>Contact Habib</PopoverTitle>
          <ContactLinks contact={contact} className="flex-col" />
        </PopoverContent>
      </Popover>
      <a
        href={cvUrl}
        download
        aria-label="Download CV (PDF)"
        className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
      >
        <Download aria-hidden className="max-sm:hidden" />
        CV
      </a>
      <ThemeToggle />
    </header>
  );
}
