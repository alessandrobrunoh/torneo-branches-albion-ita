import { getBattleSummary } from "./albion.js";

const guildKey = name => name?.trim().toLowerCase();

export function boardScore(board, home, away) {
  const lookup = team => board.guildTotals.find(guild => guildKey(guild.name) === guildKey(team.name));
  const first = lookup(home);
  const second = lookup(away);
  if (!Number.isFinite(first?.kills) || !Number.isFinite(second?.kills)) return null;
  return { home: first.kills, away: second.kills };
}

export async function totalsForMatch(boards, home, away, load = getBattleSummary) {
  const summaries = (await Promise.allSettled(boards.map(board => load(board.region, board.id))))
    .flatMap(result => result.status === "fulfilled" ? [result.value] : []);
  const scores = home && away ? summaries.map(board => boardScore(board, home, away)) : [];
  const score = scores.length && scores.length === boards.length && scores.every(Boolean)
    ? scores.reduce((sum, board) => ({ home: sum.home + board.home, away: sum.away + board.away }), { home: 0, away: 0 })
    : null;
  return { summaries, score };
}

export function buildStandings(teams, matches, scores = new Map()) {
  const rows = new Map(teams.map(team => [team.id, {
    team, wins: 0, losses: 0, points: 0, killsFor: 0, killsAgainst: 0, missing: 0,
  }]));
  const headToHead = new Map();
  for (const match of matches) {
    const home = rows.get(match.home_id);
    const away = rows.get(match.away_id);
    if (!home || !away || ![match.home_id,match.away_id].includes(match.winner_id)) continue;
    const winner = match.winner_id === match.home_id ? home : away;
    const loser = winner === home ? away : home;
    winner.wins++;
    winner.points += 3;
    loser.losses++;
    headToHead.set([match.home_id,match.away_id].sort().join(":"), match.winner_id);
    const score = scores.get(match.id);
    if (score) {
      home.killsFor += score.home; home.killsAgainst += score.away;
      away.killsFor += score.away; away.killsAgainst += score.home;
    } else {
      home.missing++; away.missing++;
    }
  }
  const groups = Map.groupBy(rows.values(), row => row.points);
  const output = [];
  for (const points of [...groups.keys()].sort((a,b) => b-a)) {
    const group = groups.get(points);
    // Missing board totals do not count as zero or break a points tie.
    const byDifference = group.every(row => !row.missing) ? Map.groupBy(group, row => row.killsFor-row.killsAgainst) : new Map([[0,group]]);
    for (const diff of [...byDifference.keys()].sort((a,b) => b-a)) {
      const tied = byDifference.get(diff).sort((a,b) => a.team.name.localeCompare(b.team.name,"it"));
      const direct = group.every(row => !row.missing) && tied.length === 2 &&
        headToHead.get(tied.map(row => row.team.id).sort().join(":"));
      if (direct && tied[1].team.id === direct) tied.reverse();
      const start = output.length + 1;
      output.push(...tied.map((row,index) => ({
        ...row, rank: start + (direct ? index : 0), killDiff: row.missing ? null : row.killsFor-row.killsAgainst,
      })));
    }
  }
  return output;
}

export async function getStandings(teams, matches) {
  const byId = new Map(teams.map(team => [team.id, team]));
  const scores = new Map();
  await Promise.all(matches.filter(match => match.winner_id).map(async match => {
    const { score } = await totalsForMatch(match.boards, byId.get(match.home_id), byId.get(match.away_id));
    if (score) scores.set(match.id,score);
  }));
  return buildStandings(teams, matches, scores);
}
