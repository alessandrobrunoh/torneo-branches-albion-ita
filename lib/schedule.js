// Pure schedule helpers for the overview and the rounds page. Dates are always read in Europe/Rome.
const ZONE = "Europe/Rome";
const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: ZONE });
const shortFormat = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: ZONE });
const timeFormat = new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: ZONE });
const weekdayFormat = new Intl.DateTimeFormat("it-IT", { weekday: "long", timeZone: ZONE });
const longFormat = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: ZONE });

const toDate = value => value instanceof Date ? value : new Date(value);
const time = value => value ? toDate(value).getTime() : Infinity;

// "2026-12-10" in Rome, so two instants on the same evening compare equal.
export const romeDay = value => dayFormat.format(toDate(value));
// "dom 6 dic"
export const shortDate = value => value ? shortFormat.format(toDate(value)) : null;
// "21:00"
export const clock = value => value ? timeFormat.format(toDate(value)) : null;
// "sabato"
export const weekday = value => weekdayFormat.format(toDate(value));
// "domenica 13 dicembre"
export const longDate = value => value ? longFormat.format(toDate(value)) : null;
export const isToday = (value, now = Date.now()) => Boolean(value) && romeDay(value) === romeDay(now);
// Calendar days from today to `value` in Rome: 0 today, 1 tomorrow, -1 yesterday.
export function daysFrom(value, now = Date.now()) {
  const utc = day => Date.UTC(...day.split("-").map((part, index) => Number(part) - (index === 1 ? 1 : 0)));
  return Math.round((utc(romeDay(value)) - utc(romeDay(now))) / 86400000);
}

// Rosters close at the start of the fight day (see confirmRoster): the last moment is 23:59 the day before.
export function rosterDeadline(scheduledAt) {
  if (!scheduledAt) return null;
  const [year, month, day] = romeDay(scheduledAt).split("-").map(Number);
  // Noon UTC of the previous calendar day is that same day in Rome.
  return new Date(Date.UTC(year, month - 1, day - 1, 12));
}

export const byKickoff = (a, b) => time(a.scheduled_at) - time(b.scheduled_at) || a.round - b.round;

// "final" with a published winner, "live" when today's fight already started, otherwise "scheduled".
export function matchStatus(match, now = Date.now()) {
  if (match.winner_id) return "final";
  if (match.scheduled_at && isToday(match.scheduled_at, now) && time(match.scheduled_at) <= toDate(now).getTime()) return "live";
  return "scheduled";
}

// Live fight first, then the next one to play, then the last result.
export function featuredMatch(matches, now = Date.now()) {
  const sorted = [...matches].sort(byKickoff);
  const today = romeDay(now);
  return sorted.find(match => matchStatus(match, now) === "live")
    ?? sorted.find(match => !match.winner_id && match.scheduled_at && romeDay(match.scheduled_at) >= today)
    ?? sorted.find(match => !match.winner_id && !match.scheduled_at)
    ?? sorted.findLast(match => match.winner_id)
    ?? sorted.at(-1)
    ?? null;
}

// The first round that still has a fight without a winner; the last round once everything is decided.
export function currentRound(matches) {
  const rounds = [...new Set(matches.map(match => match.round))].sort((a, b) => a - b);
  return rounds.find(round => matches.some(match => match.round === round && !match.winner_id)) ?? rounds.at(-1) ?? null;
}

export const roundMatches = (matches, round) => matches.filter(match => match.round === round).sort(byKickoff);

// Date of the round: its first scheduled fight.
export const roundStart = (matches, round) => roundMatches(matches, round).find(match => match.scheduled_at)?.scheduled_at ?? null;

// "past" | "current" | "future" for the colored track above each round.
export function roundPhase(round, current) {
  if (current == null) return "future";
  return round < current ? "past" : round === current ? "current" : "future";
}

// Guilds that do not play in a round.
export function restingTeams(teams, matches, round) {
  const playing = new Set(roundMatches(matches, round).flatMap(match => [match.home_id, match.away_id]));
  return playing.size ? teams.filter(team => !playing.has(team.id)) : [];
}

// Overview headline: "Il turno 4 è stasera", "Il turno 5 è domani", "Il turno 5 si gioca domenica 13 dicembre"…
export function overviewTitle(matches, now = Date.now()) {
  if (!matches.length) return "Il torneo sta per iniziare";
  if (matches.every(match => match.winner_id)) return "Il torneo è concluso";
  const round = currentRound(matches);
  const fights = roundMatches(matches, round);
  if (fights.some(match => match.scheduled_at && isToday(match.scheduled_at, now))) return `Il turno ${round} è stasera`;
  const next = fights.find(match => !match.winner_id && match.scheduled_at && daysFrom(match.scheduled_at, now) > 0);
  if (next) {
    return daysFrom(next.scheduled_at, now) === 1 ? `Il turno ${round} è domani` : `Il turno ${round} si gioca ${longDate(next.scheduled_at)}`;
  }
  return fights.some(match => match.winner_id) ? `Il turno ${round} è in corso` : `Il turno ${round} è in programma`;
}

// 1-based position of a fight inside its round, by kickoff.
export const fightIndex = (matches, match) => roundMatches(matches, match.round).findIndex(item => item.id === match.id) + 1;

const ORDINALS = ["prima", "seconda", "terza", "quarta", "quinta", "sesta"];
export const ordinal = n => ORDINALS[n - 1] ?? `${n}ª`;

const WORDS = ["zero", "una", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci",
  "undici", "dodici", "tredici", "quattordici", "quindici", "sedici", "diciassette", "diciotto", "diciannove", "venti"];
export const numberWord = n => WORDS[n] ?? String(n);

// "2 vittorie, 1 sconfitta"
export function recordLabel(wins = 0, losses = 0) {
  if (!wins && !losses) return "Nessuna partita giocata";
  return `${wins} ${wins === 1 ? "vittoria" : "vittorie"}, ${losses} ${losses === 1 ? "sconfitta" : "sconfitte"}`;
}

export const boardsLabel = count => count ? `${count} board` : "Nessuna board";

// "+16", "0", "-4" or an em dash when the kill totals are missing.
export const signed = value => value == null ? "—" : value > 0 ? `+${value}` : String(value);
