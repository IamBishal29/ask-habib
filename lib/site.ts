export const siteName = "AskHabib";

/** The public, sanitized CV in `public/`. */
export const cvUrl = "/Syed_Ahasan_Habib_CV.pdf";

/** Builds the browser tab title for a page, e.g. "Resume · AskHabib". */
export function pageTitle(page?: string): string {
  const trimmed = page?.trim();
  return trimmed ? `${trimmed} · ${siteName}` : siteName;
}
