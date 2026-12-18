export const siteName = "AskHabib";

/** The public, sanitized CV in `public/`. */
export const cvUrl = "/Syed_Ahasan_Habib_CV.pdf";

/** The static resume page: works without JavaScript and without the AI. */
export const resumeUrl = "/resume";

/** The page that compares a pasted job description with the resume. */
export const jdMatchUrl = "/jd-match";

/** Link to one section of the resume page, where each section's anchor is its knowledge-base ID. */
export function resumeSectionUrl(sectionId: string): string {
  return `${resumeUrl}#${encodeURIComponent(sectionId)}`;
}

/** Builds the browser tab title for a page, e.g. "Resume · AskHabib". */
export function pageTitle(page?: string): string {
  const trimmed = page?.trim();
  return trimmed ? `${trimmed} · ${siteName}` : siteName;
}

type Env = Record<string, string | undefined>;

/**
 * The public origin, for absolute canonical links. `SITE_URL` wins (a custom domain); on Vercel
 * the production domain is used, also by previews, so they never claim to be the real page.
 */
export function siteUrl(env: Env = process.env): URL {
  if (env.SITE_URL) return new URL(env.SITE_URL);
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(vercel ? `https://${vercel}` : "http://localhost:3000");
}

/** Only production may be indexed by search engines; previews and local builds may not. */
export function isIndexable(env: Env = process.env): boolean {
  return env.VERCEL_ENV === "production";
}
