export const siteName = "AskHabib";

/** Builds the browser tab title for a page, e.g. "Resume · AskHabib". */
export function pageTitle(page?: string): string {
  const trimmed = page?.trim();
  return trimmed ? `${trimmed} · ${siteName}` : siteName;
}
