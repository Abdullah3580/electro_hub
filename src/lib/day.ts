/** yyyy-mm-dd of a timestamp in Bangladesh time (UTC+6, no DST). */
export const dhakaDay = (iso: string): string =>
  new Date(new Date(iso).getTime() + 6 * 3600_000).toISOString().slice(0, 10)
