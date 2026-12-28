const OFFSET = String.raw` ?(?<offset>Z|UTC|GMT|[+-]\d{2}(?::?\d{2})?)`;
const TIME = String.raw`(?<time>\d{2}:\d{2}(?::\d{2})?)(?:[.,](?<fraction>\d+))?`;
/** ISO 8601 and RFC 3339, also with a space and without seconds. */
const ISO = new RegExp(
    String.raw`^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})[T ]${TIME}${OFFSET}$`,
    "i",
);
/** RFC 2822 and HTTP dates, such as "Mon, 28 Dec 2026 15:13:00 GMT". */
const RFC_2822 = new RegExp(
    String.raw`^(?:[a-z]{3}, )?(?<day>\d{1,2}) (?<month>[a-z]{3}) (?<year>\d{4}) ${TIME}${OFFSET}$`,
    "i",
);
const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
/** Larger numbers are milliseconds. In seconds this is the year 5138, in milliseconds 1973. */
const MAX_SECONDS = 1e11;

function parseDatetime(text: string): number {
    const parts = (ISO.exec(text) ?? RFC_2822.exec(text))?.groups;
    if (!parts) {
        return NaN;
    }
    const { year, time, fraction = "0", offset = "" } = parts;
    const day = parts.day?.padStart(2, "0");
    const month = /^\d/.test(parts.month ?? "")
        ? parts.month
        : String(MONTHS.indexOf(parts.month?.toLowerCase() ?? "") + 1).padStart(
              2,
              "0",
          );
    const date = `${year}-${month}-${day}`;
    // Date.parse turns days like February 30th into the next month.
    const midnight = new Date(`${date}T00:00:00Z`);
    if (
        Number.isNaN(midnight.getTime()) ||
        midnight.toISOString().slice(0, 10) !== date
    ) {
        return NaN;
    }
    const zone = /^[a-z]/i.test(offset)
        ? "Z"
        : `${offset.slice(0, 3)}:${offset.slice(3).replace(":", "") || "00"}`;
    const seconds = time?.length === 5 ? `${time}:00` : time;
    return Date.parse(`${date}T${seconds}.${fraction.slice(0, 3)}${zone}`);
}

/**
 * Unix milliseconds from a datetime with an offset, or from a Unix timestamp in seconds or
 * milliseconds. NaN if it is something else. A datetime without an offset is not accepted, because
 * the time zone would be a guess.
 */
export function parseTimestamp(value: string | number): number {
    if (typeof value === "string" && !/^\d+(\.\d+)?$/.test(value.trim())) {
        return parseDatetime(value.trim());
    }
    const number = Number(value);
    return number < MAX_SECONDS ? number * 1000 : number;
}
