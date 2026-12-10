// Formatting shared by the fight views: Europe/Rome times and Italian numbers as in the design.
const rome = options => new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", ...options });
const DAY = rome({ weekday: "short", day: "numeric", month: "short" });
const HM = rome({ hour: "2-digit", minute: "2-digit" });
const HMS = rome({ hour: "2-digit", minute: "2-digit", second: "2-digit" });
const INTEGER = new Intl.NumberFormat("it-IT", { useGrouping: "always", maximumFractionDigits: 0 });

const valid = value => value && Number.isFinite(Date.parse(value));
export const day = value => valid(value) ? DAY.format(new Date(value)) : null;
export const hm = value => valid(value) ? HM.format(new Date(value)) : "–";
export const hms = value => valid(value) ? HMS.format(new Date(value)) : "–";
export const integer = value => Number.isFinite(value) ? INTEGER.format(value) : "–";
export const range = (start, end) => `${hm(start)}–${hm(end)}`;
export const plural = (count, one, many) => `${integer(count)} ${count === 1 ? one : many}`;
export { compact } from "@/lib/fight";
