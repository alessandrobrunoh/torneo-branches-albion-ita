import weaponCatalog from "./weapons.json" with { type: "json" };

const REGIONS = {
  eu: 'https://gameinfo-ams.albiononline.com/api/gameinfo',
  us: 'https://gameinfo.albiononline.com/api/gameinfo',
  asia: 'https://gameinfo-sgp.albiononline.com/api/gameinfo',
};

export function normalizeRegion(region = 'eu') {
  const key = String(region).toLowerCase();
  if (!Object.hasOwn(REGIONS, key)) throw new TypeError('region must be eu, us, or asia');
  return key;
}

async function requestJson(url, revalidate) {
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
    ...(revalidate ? { next: { revalidate } } : {}),
  });
  if (!response.ok) throw new Error(`Albion API returned ${response.status}`);
  return response.json();
}

function battleUrl(region, path) {
  return `${REGIONS[normalizeRegion(region)]}${path}`;
}

export async function getBattles(region = 'eu', { limit = 20, offset = 0 } = {}) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset), sort: 'recent' });
  const raw = await requestJson(battleUrl(region, `/battles?${query}`), 60);
  if (!Array.isArray(raw)) throw new Error('Invalid Albion battles response');
  return raw.map((battle) => ({
    id: String(battle.id),
    start: battle.startTime ?? battle.start ?? null,
    end: battle.endTime ?? battle.end ?? null,
    totalKills: Number(battle.totalKills ?? 0),
  }));
}

async function battleData(region, id) {
  const path = String(id);
  if (!/^\d{1,15}$/.test(path)) throw new TypeError('Invalid Albion battle ID');
  const data = await requestJson(battleUrl(region, `/battles/${path}`), 120);
  if (String(data?.id) !== path || !data.players) throw new Error('Invalid Albion battle response');
  return data;
}

// Main hand, off hand, head, armor, shoes, cape: the six slots of a build row.
const GEAR_SLOTS = ['MainHand', 'OffHand', 'Head', 'Armor', 'Shoes', 'Cape'];

function summarize(data) {
  return {
    id: String(data.id),
    start: data.startTime ?? null, end: data.endTime ?? null,
    totalKills: Number(data.totalKills ?? 0),
    guildTotals: Object.values(data.guilds ?? {}).map(guild => ({
      name: guild.name, kills: guild.kills, deaths: guild.deaths, fame: guild.killFame,
    })),
  };
}

export async function getBattleSummary(region, id) {
  return { ...summarize(await battleData(region, id)), region: normalizeRegion(region) };
}

export async function getBattle(region, id) {
  const data = await battleData(region, id);
  const summary = summarize(data);
  const path = summary.id;

  // GameInfo serves battle totals separately from its paginated event feed.
  const pageSize = 51;
  const expected = summary.totalKills;
  const offsets = Array.from({ length: Math.min(Math.ceil(expected / pageSize), 20) }, (_, i) => i * pageSize);
  const events = new Map();
  let eventErrors = false;
  for (let from = 0; from < offsets.length; from += 4) {
    const batch = await Promise.allSettled(offsets.slice(from, from + 4).map(offset =>
      requestJson(battleUrl(region, `/events/battle/${path}?offset=${offset}&limit=${pageSize}`))
    ));
    for (const result of batch) {
      if (result.status !== 'fulfilled' || !Array.isArray(result.value)) {
        eventErrors = true;
        continue;
      }
      for (const event of result.value) {
        if (event.EventId && String(event.BattleId) === path) events.set(event.EventId, event);
      }
    }
  }
  const sortedEvents = [...events.values()].sort((a, b) => Date.parse(a.TimeStamp) - Date.parse(b.TimeStamp));
  const kills = sortedEvents.map((kill) => ({
    id: String(kill.EventId),
    time: kill.TimeStamp ?? null,
    killer: kill.Killer?.Name ?? null,
    victim: kill.Victim?.Name ?? null,
    killerGuild: kill.Killer?.GuildName ?? null,
    victimGuild: kill.Victim?.GuildName ?? null,
    killerWeapon: kill.Killer?.Equipment?.MainHand?.Type ?? null,
    victimWeapon: kill.Victim?.Equipment?.MainHand?.Type ?? null,
    fame: Number(kill.TotalVictimKillFame ?? 0),
    ip: kill.Victim?.AverageItemPower ?? null,
  }));
  const builds = new Map();
  // Same equipment, one fixed slot per position (null when empty), for build rows in the UI.
  const gear = new Map();
  const itemPower = new Map();
  // Damage and healing are only reported per kill event: the sums cover damage dealt in kills,
  // and are partial when the event feed is incomplete (see eventsComplete).
  const damage = new Map();
  const healing = new Map();
  for (const event of sortedEvents) {
    for (const player of [event.Killer, event.Victim, ...(event.Participants ?? [])]) {
      if (!player?.Id) continue;
      if (player.AverageItemPower > 0) itemPower.set(player.Id, player.AverageItemPower);
      if (!player.Equipment?.MainHand?.Type) continue;
      builds.set(player.Id, Object.values(player.Equipment).flatMap(item => item?.Type ? [item.Type] : []));
      gear.set(player.Id, GEAR_SLOTS.map(slot => player.Equipment[slot]?.Type ?? null));
    }
    for (const participant of event.Participants ?? []) {
      if (!participant?.Id) continue;
      damage.set(participant.Id, (damage.get(participant.Id) ?? 0) + Number(participant.DamageDone ?? 0));
      healing.set(participant.Id, (healing.get(participant.Id) ?? 0) + Number(participant.SupportHealingDone ?? 0));
    }
  }
  const players = Object.entries(data.players).map(([id, player]) => {
    const key = player.id ?? id;
    return {
      id: key, name: player.name, guild: player.guildName || null,
      kills: player.kills, deaths: player.deaths, fame: player.killFame,
      damage: sortedEvents.length ? Math.round(damage.get(key) ?? 0) : null,
      healing: sortedEvents.length ? Math.round(healing.get(key) ?? 0) : null,
      itemPower: itemPower.has(key) ? Math.round(itemPower.get(key)) : null,
      build: builds.get(key) ?? null,
      gear: gear.get(key) ?? null,
    };
  });
  return {
    ...summary, region: normalizeRegion(region), kills,
    eventsComplete: !eventErrors && kills.length === expected,
    players,
    guilds: [...new Set(players.map(player => player.guild).filter(Boolean))],
  };
}

export async function getWeapons() {
  return weaponCatalog;
}
