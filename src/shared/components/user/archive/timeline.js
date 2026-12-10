// Shared time range for the Archive's cone and grid.
export const START_YEAR = new Date().getFullYear(); // the archive's timeline always starts at now
export const END_YEAR = 2100;                        // the latest year a story can be set in
export const FIRST_YEAR = 2025;                      // the earliest stories in the archive
export const SPAN = Math.max(1, END_YEAR - START_YEAR);

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const yearToT = (year) => clamp((year - START_YEAR) / SPAN, 0, 1);
export const tToYear = (t) => Math.round(START_YEAR + clamp(t, 0, 1) * SPAN);
export const decadeOf = (year) => Math.floor(year / 10) * 10;
export const isReached = (story) => Boolean(story.year && story.year < START_YEAR);

/** Labels under the timeline: now, then the quarter centuries that fit */
export const TICKS = [START_YEAR, ...[2050, 2075, 2100].filter((y) => y > START_YEAR + 8 && y <= END_YEAR)];
