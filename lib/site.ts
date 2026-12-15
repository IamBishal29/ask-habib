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
