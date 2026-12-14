"use client";

import { Download, Mail } from "lucide-react";

import { ContactLinks } from "@/components/contact-links";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import type { PublicContact } from "@/lib/chat/contact";
import { cvUrl, siteName } from "@/lib/site";

export function SiteHeader({ contact }: { contact: PublicContact }) {
  return (
    <header className="flex items-center gap-1 border-b px-4 py-2">
      <h1 className="mr-auto text-lg font-semibold tracking-tight">{siteName}</h1>
      <Popover>
        <PopoverTrigger render={<Button variant="ghost" size="lg" />}>
          <Mail aria-hidden />
          Contact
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
        className={buttonVariants({ variant: "outline", size: "lg" })}
      >
        <Download aria-hidden />
        CV
      </a>
      <ThemeToggle />
    </header>
  );
}
