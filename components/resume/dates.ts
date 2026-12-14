const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "2021-04" -> "Apr 2021"; "2021" stays "2021". No `Date`, so no time-zone surprises. */
export function formatMonth(value: string): string {
  const [year, month] = value.split("-");
  return month ? `${MONTHS[Number(month) - 1]} ${year}` : value;
}

export function formatPeriod(start: string, end: string): string {
  return `${formatMonth(start)} – ${end === "present" ? "Present" : formatMonth(end)}`;
}
