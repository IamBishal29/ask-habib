import type { PublicContact } from "@/lib/chat/contact";
import { cn } from "@/lib/utils";

/** Used by the header and the refusal card, so both always show the same details. */
export function ContactLinks({
  contact,
  className,
}: {
  contact: PublicContact;
  className?: string;
}) {
  const { email, phone, linkedin, github, website, location } = contact;
  const links = [
    { label: email, href: `mailto:${email}` },
    phone && { label: phone, href: `tel:${phone.replace(/[^\d+]/g, "")}` },
    linkedin && { label: "LinkedIn", href: linkedin },
    github && { label: "GitHub", href: github },
    website && { label: "Website", href: website },
  ].filter((link) => !!link);

  return (
    <ul className={cn("flex flex-wrap gap-x-4 gap-y-2 text-sm", className)}>
      {links.map(({ label, href }) => (
        <li key={href} className="wrap-anywhere">
          <a
            href={href}
            {...(href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}
            className="focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3"
          >
            {label}
          </a>
          {/* A printed "LinkedIn" is useless without its address. */}
          {href.startsWith("http") && <span className="hidden print:inline"> ({href})</span>}
        </li>
      ))}
      <li className="text-muted-foreground">{location}</li>
    </ul>
  );
}
