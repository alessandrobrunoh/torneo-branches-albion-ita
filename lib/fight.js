// Pure aggregations for the fight page: everything is computed from getBattle() data,
// for two sides identified by guild name (tournament guilds match Albion guilds by name).
import weaponCatalog from "./weapons.json" with { type: "json" };

const key = name => String(name ?? "").trim().toLowerCase();
export const sameGuild = (a, b) => Boolean(key(a)) && key(a) === key(b);
// 0 for the first side, 1 for the second, -1 for any other guild.
export const sideOf = (guild, sides) => sides.findIndex(side => sameGuild(guild, side));

// "T8_2H_CLEAVER_HELL@3" -> "2H_CLEAVER_HELL"
export const itemFamily = type => /^T\d_(.+?)(?:@\d)?$/.exec(type ?? "")?.[1] ?? type ?? null;

// Catalog names carry the tier ("Spada affettatrice dell'anziano"); the design shows the weapon only.
const TIER = /\s+(?:della|dell'|del)\s*(?:gran\s+)?(?:principiante|novizio|apprendista|sapiente|esperto|maestro|anziano)$/i;
export const stripTier = name => String(name).replace(TIER, "");
const NAMES = new Map();
for (const weapon of weaponCatalog) if (!NAMES.has(weapon.family)) NAMES.set(weapon.family, stripTier(weapon.name));
export const weaponName = type => NAMES.get(itemFamily(type)) ?? null;

// Role from the main hand: a broad reading of the usual Albion ZvZ roles.
const ROLE_RULES = [
  ["healer", /HOLYSTAFF|NATURESTAFF|WILDSTAFF|DIVINESTAFF/],
  ["support", /ARCANE|ENIGMATIC/],
  ["tank", /MACE|HAMMER|FLAIL|RAM_KEEPER|IRONGAUNTLETS|ROCKSTAFF|IRONCLADEDSTAFF/],
  ["ranged", /BOW|CROSSBOW|FIRE|FROST|GLACIAL|ICE|CURSEDSTAFF|SKULLORB|DEMONICSTAFF|INFERNOSTAFF/],
];
export const ROLES = ["tank", "healer", "support", "melee", "ranged"];
export function weaponRole(type) {
  const family = itemFamily(type);
  if (!family || !/^(MAIN|2H)_/.test(family)) return null;
  return ROLE_RULES.find(([, rule]) => rule.test(family))?.[0] ?? "melee";
}

const time = value => {
  const ms = Date.parse(value ?? "");
  return Number.isFinite(ms) ? ms : null;
};

// Kill totals of each side on one board, from the official guild totals. null when a side is missing.
export function boardSides(board, sides) {
  const totals = sides.map(side => board.guildTotals?.find(guild => sameGuild(guild.name, side)));
  if (!totals.every(total => Number.isFinite(total?.kills))) return null;
  return { a: totals[0].kills, b: totals[1].kills };
}

// Kills over time: per board, kills of each side in equal time bins of whole minutes,
// as narrow as possible while the whole chart stays within maxBins bars (the design: 2 minutes for ~1 hour).
export function timeline(boards, sides, { maxBins = 30, minBinMinutes = 1 } = {}) {
  const spans = boards.map(board => {
    const times = (board.kills ?? []).map(kill => time(kill.time)).filter(Number.isFinite);
    const start = time(board.start) ?? (times.length ? Math.min(...times) : null);
    const end = time(board.end) ?? (times.length ? Math.max(...times) : null);
    return { start, end: Math.max(end ?? start, start) };
  });
  const minutes = spans.reduce((sum, span) => sum + (span.start == null ? 0 : (span.end - span.start) / 60000), 0);
  const binMs = Math.max(minBinMinutes, Math.ceil(minutes / maxBins)) * 60000;
  let max = 0;
  const rows = boards.map((board, index) => {
    const { start, end } = spans[index];
    const count = start == null ? 1 : Math.max(1, Math.ceil((end - start) / binMs));
    const bins = Array.from({ length: count }, () => ({ a: 0, b: 0 }));
    for (const kill of board.kills ?? []) {
      const side = sideOf(kill.killerGuild, sides);
      const at = time(kill.time);
      if (side < 0 || at == null || start == null) continue;
      const bin = bins[Math.min(count - 1, Math.max(0, Math.floor((at - start) / binMs)))];
      bin[side ? "b" : "a"]++;
    }
    for (const bin of bins) max = Math.max(max, bin.a, bin.b);
    return {
      id: board.id, start: start == null ? null : new Date(start).toISOString(),
      end: end == null ? null : new Date(end).toISOString(), bins, score: boardSides(board, sides),
    };
  });
  return { binMs, max, boards: rows };
}

// One row per player across boards (same name = same player): stats summed, last known gear kept.
export function mergePlayers(boards) {
  const players = new Map();
  for (const board of boards) for (const player of board.players ?? []) {
    const id = key(player.name);
    if (!id) continue;
    const row = players.get(id) ?? {
      name: player.name, guild: player.guild, kills: 0, deaths: 0, damage: null, healing: null,
      itemPower: null, gear: null, build: null, ipSum: 0, ipCount: 0,
    };
    row.kills += player.kills ?? 0;
    row.deaths += player.deaths ?? 0;
    if (Number.isFinite(player.damage)) row.damage = (row.damage ?? 0) + player.damage;
    if (Number.isFinite(player.healing)) row.healing = (row.healing ?? 0) + player.healing;
    if (Number.isFinite(player.itemPower)) { row.ipSum += player.itemPower; row.ipCount++; }
    if (player.gear?.length) row.gear = player.gear;
    if (player.build?.length) row.build = player.build;
    row.guild ??= player.guild;
    players.set(id, row);
  }
  return [...players.values()].map(({ ipSum, ipCount, ...row }) => ({
    ...row, itemPower: ipCount ? Math.round(ipSum / ipCount) : null,
  }));
}

export const mainHand = player => player?.gear?.[0] ?? player?.build?.find(type => /_(MAIN|2H)_/.test(type)) ?? null;

const sum = values => {
  const known = values.filter(Number.isFinite);
  return known.length ? known.reduce((total, value) => total + value, 0) : null;
};

// Head to head totals: [first side, second side] per metric, null where nothing is known.
export function headToHead(boards, players, sides) {
  const guildSum = (side, field) => sum(boards.map(board =>
    board.guildTotals?.find(guild => sameGuild(guild.name, sides[side]))?.[field]));
  const roster = side => players.filter(player => sideOf(player.guild, sides) === side);
  const pair = read => [0, 1].map(read);
  return {
    kills: pair(side => guildSum(side, "kills")),
    deaths: pair(side => guildSum(side, "deaths")),
    players: pair(side => roster(side).length || null),
    damage: pair(side => sum(roster(side).map(player => player.damage))),
    healing: pair(side => sum(roster(side).map(player => player.healing))),
    itemPower: pair(side => {
      const known = roster(side).map(player => player.itemPower).filter(Number.isFinite);
      return known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null;
    }),
  };
}

const best = (players, field) => players.reduce((top, player) =>
  (player[field] ?? 0) > (top?.[field] ?? 0) ? player : top, null);

// MVP DPS and healer across both sides, then the best of the other side for each.
// Without data the empty cards still name a side: DPS on the first, healer on the second (as in the design).
export function mvps(players, sides) {
  const inSide = side => players.filter(player => sideOf(player.guild, sides) === side);
  const both = players.filter(player => sideOf(player.guild, sides) >= 0);
  const pick = (field, fallback) => {
    const top = best(both, field);
    const side = top ? sideOf(top.guild, sides) : fallback;
    return { top, side, other: top ? best(inSide(1 - side), field) : null, otherSide: 1 - side };
  };
  return { dps: pick("damage", 0), healer: pick("healing", 1) };
}

// Kills by the killer's main weapon, split by guild, most kills first.
export function deadliestWeapons(kills, limit = 7) {
  const groups = new Map();
  for (const kill of kills) {
    const family = itemFamily(kill.killerWeapon);
    if (!family) continue;
    const id = `${family}|${key(kill.killerGuild)}`;
    const row = groups.get(id) ?? { family, type: kill.killerWeapon, guild: kill.killerGuild, kills: 0 };
    row.kills++;
    groups.set(id, row);
  }
  return [...groups.values()].sort((a, b) => b.kills - a.kills || a.family.localeCompare(b.family)).slice(0, limit);
}

// Roster composition by role, with the distinct main-hand weapons of each role.
export function composition(players) {
  const roles = new Map(ROLES.map(role => [role, { role, count: 0, types: new Map() }]));
  for (const player of players) {
    const weapon = mainHand(player);
    const row = roles.get(weaponRole(weapon));
    if (!row) continue;
    row.count++;
    if (!row.types.has(itemFamily(weapon))) row.types.set(itemFamily(weapon), weapon);
  }
  return [...roles.values()].map(row => ({ ...row, types: [...row.types.values()] }));
}

// "412k", "2,1m", "740": compact numbers as in the design, with the Italian decimal comma.
export function compact(value) {
  if (!Number.isFinite(value)) return "–";
  const abs = Math.abs(value);
  if (abs < 1000) return String(Math.round(value));
  if (Math.round(abs / 1000) < 1000) return `${Math.round(value / 1000)}k`;
  return `${(value / 1e6).toFixed(1).replace(".", ",")}m`;
}
