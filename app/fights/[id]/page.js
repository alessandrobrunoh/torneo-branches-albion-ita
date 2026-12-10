import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getBattle, getBattleSummary } from "@/lib/albion";
import { boardSides, mergePlayers } from "@/lib/fight";
import { guildShort } from "@/lib/guild";
import { getViewer, getTournament } from "@/lib/tournament";
import { GuildMark } from "@/app/ui/guild";
import { Notice } from "@/app/notice";
import { day, range, plural } from "./format.js";
import { FightActions } from "./manage.js";
import { Summary, Kills, Players } from "./views.js";
import "../fight.css";

const REGIONS = ["eu", "us", "asia"];
const TABS = [["summary", "Riepilogo"], ["kills", "Uccisioni"], ["builds", "Giocatori e build"]];
// External battles have no tournament guilds: the two guilds with most kills take the guild colors.
const SIDE_COLORS = ["var(--g-wolves)", "var(--g-ravens)"];
const boardKey = board => `${board.region}:${board.id}`;
const one = value => Array.isArray(value) ? value[0] : value;

function Hero({ teams, score, winnerId, results, note }) {
  const side = (team, index) => {
    const dim = Boolean(winnerId) && team.id !== winnerId;
    return <div className={`fight-hero-side ${index ? "is-away" : ""} ${dim ? "is-dim" : ""}`}>
      <GuildMark team={team} size={64}/>
      <div className="fight-hero-text">
        <h2 className="fight-hero-name">{team.name}</h2>
        <p className={`fight-hero-result ${winnerId === team.id ? "is-winner" : ""}`}>{results[index]}</p>
      </div>
    </div>;
  };
  const lead = index => winnerId ? teams[index].id === winnerId
    : (index ? score.b >= score.a : score.a >= score.b);
  const scoreClass = index => !score ? "is-empty" : lead(index) ? "is-lead" : "";
  return <section className="fight-hero" aria-label="Punteggio">
    {side(teams[0], 0)}
    <div className="fight-hero-score">
      <p className="fight-score-line">
        <span className={`fight-score-value ${scoreClass(0)}`}>{score?.a ?? "–"}</span>
        <span className="fight-score-dash" aria-label="a">–</span>
        <span className={`fight-score-value ${scoreClass(1)}`}>{score?.b ?? "–"}</span>
      </p>
      <p className="fight-score-note">{note}</p>
    </div>
    {side(teams[1], 1)}
  </section>;
}

export default async function FightDetail({ params, searchParams }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const tab = TABS.some(([key]) => key === one(query.tab)) ? one(query.tab) : "summary";
  const external = /^\d{1,15}$/.test(id);
  const region = REGIONS.includes(one(query.region)) ? one(query.region) : "eu";
  if (!external && !/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [viewer, tournament] = external ? [null, null] : await Promise.all([getViewer(), getTournament()]);
  const match = tournament?.matches.find(match => match.id === id);
  if (!external && !match) {
    if (tournament.error) return <div className="page"><p className="toast is-error" role="alert">Dati del torneo non disponibili. Riprova tra poco.</p></div>;
    notFound();
  }

  const boards = external ? [{ region, id }] : match.boards;
  const selected = boards.find(board => boardKey(board) === one(query.board));
  const selectedBoards = selected ? [selected] : boards;
  // Summaries (fast, cached) give every board's time range and the match score;
  // full boards (kill events, players) are loaded only for the selection.
  const [summaryResults, detailResults] = await Promise.all([
    Promise.allSettled(boards.map(board => getBattleSummary(board.region, board.id))),
    Promise.allSettled(selectedBoards.map(board => getBattle(board.region, board.id))),
  ]);
  const summaries = summaryResults.map(result => result.status === "fulfilled" ? result.value : null);
  const details = detailResults.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
  const loaded = summaries.filter(Boolean);

  let teams;
  if (external) {
    const top = [...(loaded[0]?.guildTotals ?? [])].filter(guild => guild.name).sort((a, b) => b.kills - a.kills);
    teams = [0, 1].map(index => ({ id: `side-${index}`, name: top[index]?.name ?? "Gilda sconosciuta", color: SIDE_COLORS[index] }));
  } else {
    teams = [match.home_id, match.away_id].map(teamId => tournament.teams.find(team => team.id === teamId));
  }
  const sides = teams.map(team => team.name);

  const boardScores = loaded.map(summary => boardSides(summary, sides));
  const score = loaded.length && loaded.length === boards.length && boardScores.every(Boolean)
    ? boardScores.reduce((sum, board) => ({ a: sum.a + board.a, b: sum.b + board.b }), { a: 0, b: 0 }) : null;
  // Fight length: from the first board's start to the last board's end, or the sum of the boards
  // when they are hours apart (a board linked from another evening).
  const spans = loaded.map(board => [Date.parse(board.start), Date.parse(board.end)]).filter(span => span.every(Number.isFinite));
  const total = spans.reduce((sum, [start, end]) => sum + Math.max(0, end - start), 0);
  const spread = spans.length ? Math.max(...spans.map(span => span[1])) - Math.min(...spans.map(span => span[0])) : 0;
  const minutes = spans.length ? Math.max(1, Math.round((spread <= 3 * 3600000 ? spread : total) / 60000)) : null;
  const note = !boards.length ? "Nessuna battle board collegata"
    : `${external ? "Uccisioni delle prime due gilde" : `Uccisioni in ${plural(boards.length, "board", "board")}`}${minutes ? `, ${plural(minutes, "minuto", "minuti")}` : ""}`;

  const winnerId = match?.winner_id ?? null;
  const results = external
    ? teams.map(team => {
      const deaths = loaded[0]?.guildTotals.find(guild => guild.name === team.name)?.deaths;
      return Number.isFinite(deaths) ? plural(deaths, "morte", "morti") : "";
    })
    : teams.map(team => !winnerId ? (match.report_conflict ? "Esiti discordanti" : "Esito da pubblicare")
      : team.id === winnerId ? "Vincitrice, +3 punti" : "0 punti");

  const href = (changes = {}) => {
    const next = { tab, board: selected ? boardKey(selected) : null, ...changes };
    const search = new URLSearchParams();
    if (external) search.set("region", region);
    if (next.tab && next.tab !== "summary") search.set("tab", next.tab);
    if (!external && next.board) search.set("board", next.board);
    for (const key of ["feed", "show", "all"]) if (next[key]) search.set(key, next[key]);
    const text = search.toString();
    return `/fights/${id}${text ? `?${text}` : ""}`;
  };
  const roundDay = match && day(match.scheduled_at);
  const back = external
    ? { href: `/battles?region=${region}`, label: "Tutte le battaglie" }
    : { href: "/rounds", label: `Turno ${match.round}${roundDay ? `, ${roundDay}` : ""}` };
  const missing = details.length < selectedBoards.length;
  const players = mergePlayers(details);
  const partial = details.some(board => !board.eventsComplete);
  const labels = new Map(boards.map((board, index) => [boardKey(board), `Board ${index + 1}`]));
  const viewBoards = details.map(board => ({ ...board, label: labels.get(boardKey(board)) ?? `Board #${board.id}` }));
  const shared = { teams, sides, boards: viewBoards, players, partial, linked: boards.length > 0 };

  const openMatches = (tournament?.matches ?? []).filter(item => !item.winner_id).map(item => {
    const [home, away] = [item.home_id, item.away_id].map(teamId => tournament.teams.find(team => team.id === teamId));
    return { value: item.id, label: `Turno ${item.round}: ${guildShort(home?.name)} vs ${guildShort(away?.name)}` };
  });

  return <div className="page fight-page">
    <Notice query={query}/>
    <div className="fight-crumb">
      <Link className="fight-back" href={back.href}>
        <ArrowLeft size={18} strokeWidth={2} aria-hidden="true"/>{back.label}
      </Link>
      <span className="header-spacer"/>
      {match && <FightActions viewer={viewer} match={match} teams={teams} openMatches={openMatches}/>}
    </div>

    <Hero teams={teams} score={score} winnerId={winnerId} results={results} note={note}/>

    <div className="tabs fight-views">
      <nav className="fight-tablist" aria-label="Sezioni della partita">
        {TABS.map(([key, label]) => <Link key={key} className="tab" href={href({ tab: key })} prefetch={false} scroll={false}
          aria-current={tab === key ? "page" : undefined}>{label}</Link>)}
      </nav>
      <span className="header-spacer"/>
      {!external && boards.length > 0 && <nav className="segmented fight-boards" aria-label="Battle board">
        <Link href={href({ board: null })} prefetch={false} scroll={false} aria-current={!selected ? "page" : undefined}>Tutte le board</Link>
        {boards.map((board, index) => {
          const summary = summaries[index];
          return <Link key={boardKey(board)} href={href({ board: boardKey(board) })} prefetch={false} scroll={false}
            aria-current={selected === board ? "page" : undefined}>
            Board {index + 1}{summary && <small>{range(summary.start, summary.end)}</small>}
          </Link>;
        })}
      </nav>}
    </div>

    {missing && <p className="fight-alert" role="status">Una o più battle board non sono disponibili ora: i dati mostrati sono incompleti. Riprova fra poco.</p>}
    {tab === "summary" && <Summary {...shared}/>}
    {tab === "kills" && <Kills {...shared} feed={one(query.feed)} show={Number(one(query.show))} href={href}/>}
    {tab === "builds" && <Players {...shared} all={one(query.all) === "1"} href={href}/>}
  </div>;
}
