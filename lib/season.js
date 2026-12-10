// Season aggregates (MVPs, weapons, guild totals, records) built from the battle boards of finished fights.
// Everything except loadFinishedBoards is pure, so it can be tested without the Albion API.
import { getBattle } from "./albion.js";

const key = name => String(name ?? "").trim().toLowerCase();

// A fight with no published winner whose start time has passed is being played (or waiting to be closed).
export function isLive(match, now = Date.now()) {
  if (match.winner_id) return false;
  const start = Date.parse(match.scheduled_at ?? "");
  return Number.isFinite(start) && start <= now;
}

export const finishedRounds = matches =>
  [...new Set(matches.filter(match => match.winner_id).map(match => match.round))].sort((a, b) => b - a);

// Full boards (with players and kill events) of every finished fight, optionally for one round only.
// All boards load in parallel; a board that cannot be read is counted in `failed`, never guessed.
export async function loadFinishedBoards(matches, { round = null, load = getBattle } = {}) {
  const finished = matches.filter(match => match.winner_id && (!round || match.round === round));
  return Promise.all(finished.map(async match => {
    const results = await Promise.allSettled((match.boards ?? []).map(board => load(board.region, board.id)));
    return {
      match,
      battles: results.flatMap(result => result.status === "fulfilled" ? [result.value] : []),
      failed: results.filter(result => result.status === "rejected").length,
    };
  }));
}

// "T8_2H_CLEAVER_HELL@2" -> "2H_CLEAVER_HELL": the same weapon at any tier or enchantment.
export const weaponFamily = type => /^T\d_(.+?)(?:@\d)?$/.exec(String(type ?? ""))?.[1] ?? null;

// The main hand is the only slot that holds MAIN_ or 2H_ items.
export const mainWeapon = build => build?.find(type => /^T\d_(MAIN|2H)_/.test(type)) ?? null;

const TIER = / (?:del|dell['’]) ?(?:principiante|novizio|apprendista|sapiente|esperto|gran maestro|maestro|anziano)$/i;

// Italian name from the catalog, looked up without the enchantment and without the tier word.
export function weaponNamer(catalog = []) {
  const names = new Map(catalog.map(item => [item.id, item.name]));
  return type => {
    const name = names.get(String(type ?? "").split("@")[0]);
    return name ? name.replace(TIER, "") : null;
  };
}

const teamLookup = teams => {
  const byName = new Map(teams.map(team => [key(team.name), team]));
  return name => byName.get(key(name)) ?? null;
};

// Tournament players of one fight, merged across its boards (same Albion player id).
function fightPlayers(battles, teamOf) {
  const players = new Map();
  for (const battle of battles) {
    for (const player of battle.players ?? []) {
      const team = teamOf(player.guild);
      if (!team) continue;
      const id = player.id ?? player.name;
      const row = players.get(id) ?? { id, name: player.name, team, damage: null, healing: null, weapons: new Set() };
      if (Number.isFinite(player.damage)) row.damage = (row.damage ?? 0) + player.damage;
      if (Number.isFinite(player.healing)) row.healing = (row.healing ?? 0) + player.healing;
      const weapon = mainWeapon(player.build);
      if (weapon) row.weapons.add(weapon);
      players.set(id, row);
    }
  }
  return [...players.values()];
}

const topBy = (rows, field) => rows.reduce((best, row) =>
  (row[field] ?? 0) > 0 && (row[field] > (best?.[field] ?? 0)) ? row : best, null);

// One item per weapon family (the first tier seen), so a player who swapped tiers between boards counts once.
const byFamily = types => [...new Map([...types].reverse().map(type => [weaponFamily(type), type])).values()];

const mostCommon = counts => [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
const average = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

const duration = battle => {
  const ms = Date.parse(battle.end ?? "") - Date.parse(battle.start ?? "");
  return Number.isFinite(ms) && ms > 0 ? ms : null;
};

export function seasonStats(teams, fights, { limit = 8 } = {}) {
  const teamOf = teamLookup(teams);
  const season = new Map();
  const weapons = new Map();
  const totals = new Map(teams.map(team => [team.id, { team, kills: 0, deaths: 0, fame: 0, seen: false }]));
  const sides = [];
  let biggest = null, longest = null, richest = null;
  const battles = fights.flatMap(fight => fight.battles);

  for (const { match, battles: boards } of fights) {
    if (!boards.length) continue;
    const players = fightPlayers(boards, teamOf);
    const dps = topBy(players, "damage");
    const healer = topBy(players, "healing");
    for (const player of players) {
      const row = season.get(player.id) ?? {
        id: player.id, name: player.name, team: player.team, damage: null, healing: null,
        mvpDamage: 0, mvpHealing: 0, weapons: new Map(),
      };
      if (player.damage !== null) row.damage = (row.damage ?? 0) + player.damage;
      if (player.healing !== null) row.healing = (row.healing ?? 0) + player.healing;
      if (player === dps) row.mvpDamage++;
      if (player === healer) row.mvpHealing++;
      for (const weapon of player.weapons) row.weapons.set(weapon, (row.weapons.get(weapon) ?? 0) + 1);
      season.set(player.id, row);
      // Each player counts once per weapon they brought to the fight, whatever its tier.
      for (const weapon of byFamily(player.weapons)) {
        const family = weaponFamily(weapon);
        const entry = weapons.get(family) ?? { family, count: 0, types: new Map() };
        entry.count++;
        entry.types.set(weapon, (entry.types.get(weapon) ?? 0) + 1);
        weapons.set(family, entry);
      }
    }
    for (const team of teams) {
      const count = players.filter(player => player.team.id === team.id).length;
      if (count) sides.push(count);
    }

    for (const battle of boards) {
      for (const guild of battle.guildTotals ?? []) {
        const team = teamOf(guild.name);
        const row = team && totals.get(team.id);
        if (!row) continue;
        row.kills += Number(guild.kills ?? 0);
        row.deaths += Number(guild.deaths ?? 0);
        row.fame += Number(guild.fame ?? 0);
        row.seen = true;
      }
      for (const kill of battle.kills ?? []) {
        if (kill.fame > (richest?.fame ?? 0)) richest = { match, fame: kill.fame, killer: kill.killer, victim: kill.victim };
      }
    }
    const kills = boards.reduce((sum, battle) => sum + Number(battle.totalKills ?? 0), 0);
    if (kills > (biggest?.kills ?? 0)) biggest = { match, kills };
    const times = boards.map(duration);
    if (times.every(Boolean)) {
      const ms = times.reduce((sum, value) => sum + value, 0);
      if (ms > (longest?.ms ?? 0)) longest = { match, ms };
    }
  }

  const leaders = (field, mvp) => [...season.values()]
    .filter(row => row[field] > 0)
    .sort((a, b) => b[field] - a[field] || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(row => ({ id: row.id, name: row.name, team: row.team, value: row[field], mvps: row[mvp], weapon: mostCommon(row.weapons) }));

  return {
    fights: fights.filter(fight => fight.battles.length).length,
    boards: battles.length,
    events: battles.reduce((sum, battle) => sum + (battle.kills?.length ?? 0), 0),
    failed: fights.reduce((sum, fight) => sum + fight.failed, 0),
    partial: battles.some(battle => battle.eventsComplete === false),
    playersPerSide: sides.length ? Math.round(average(sides)) : null,
    dps: leaders("damage", "mvpDamage"),
    healers: leaders("healing", "mvpHealing"),
    weapons: [...weapons.values()]
      .sort((a, b) => b.count - a.count || a.family.localeCompare(b.family))
      .slice(0, limit)
      .map(({ family, count, types }) => ({ family, count, type: mostCommon(types) })),
    guildTotals: [...totals.values()]
      .sort((a, b) => b.seen - a.seen || b.kills - a.kills || a.team.name.localeCompare(b.team.name))
      .map(({ team, kills, deaths, fame, seen }) => seen ? { team, kills, deaths, fame } : { team, kills: null, deaths: null, fame: null }),
    records: { biggest, longest, richest },
  };
}

// Per guild: the four main weapons its players brought most often and how many players it fields per fight.
export function guildProfiles(teams, fights) {
  const teamOf = teamLookup(teams);
  const profiles = new Map(teams.map(team => [team.id, { weapons: new Map(), sides: [] }]));
  for (const { battles } of fights) {
    if (!battles.length) continue;
    const players = fightPlayers(battles, teamOf);
    for (const team of teams) {
      const own = players.filter(player => player.team.id === team.id);
      const profile = profiles.get(team.id);
      if (own.length) profile.sides.push(own.length);
      for (const player of own) for (const weapon of byFamily(player.weapons)) {
        const family = weaponFamily(weapon);
        const entry = profile.weapons.get(family) ?? { count: 0, types: new Map() };
        entry.count++;
        entry.types.set(weapon, (entry.types.get(weapon) ?? 0) + 1);
        profile.weapons.set(family, entry);
      }
    }
  }
  return new Map([...profiles].map(([id, { weapons, sides }]) => [id, {
    weapons: [...weapons.values()].sort((a, b) => b.count - a.count).slice(0, 4).map(entry => mostCommon(entry.types)),
    playersPerFight: sides.length ? Math.round(average(sides)) : null,
  }]));
}

// 1310000 -> "1,31m", 620000 -> "0,62m", 18900000 -> "18,9m", 45000 -> "45k". Italian decimal comma.
export function compact(value) {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const [scaled, unit] = abs >= 1e5 ? [value / 1e6, "m"] : abs >= 1e3 ? [value / 1e3, "k"] : [value, ""];
  const size = Math.abs(scaled);
  const digits = unit === "m" ? (size >= 100 ? 0 : size >= 10 ? 1 : 2) : unit === "k" ? (size >= 10 ? 0 : 1) : 0;
  return `${scaled.toFixed(digits).replace(".", ",")}${unit}`;
}

// 4860000 ms -> "1 h 21 min"
export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const minutes = Math.round(ms / 60000);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

export const ordinal = rank => `${rank}°`;
