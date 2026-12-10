import Link from "next/link";
import { Crown } from "lucide-react";
import { getTournament } from "@/lib/tournament";
import { getWeapons } from "@/lib/albion";
import { guildShort } from "@/lib/guild";
import {
  compact, finishedRounds, formatDuration, isLive, loadFinishedBoards, seasonStats, weaponNamer,
} from "@/lib/season";
import { Guild, GuildMark } from "@/app/ui/guild";
import { ItemSlot } from "@/app/ui/item-slot";
import "./stats.css";

export const metadata = { title: "Statistiche — Italian Tournament" };

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const fightName = (match, byId) =>
  `${guildShort(byId.get(match.home_id)?.name)} vs ${guildShort(byId.get(match.away_id)?.name)}, turno ${match.round}`;

function subtitle({ finished, round, stats, live }) {
  const scope = round ? ` del turno ${round}` : "";
  if (!finished) return `Nessuna partita conclusa${scope}: i totali compaiono quando una partita finisce.`;
  const fights = finished === 1 ? `della partita conclusa${scope}` : `delle ${finished} partite concluse${scope}`;
  const side = stats.playersPerSide ? `, circa ${plural(stats.playersPerSide, "giocatore", "giocatori")} per parte` : "";
  const failed = stats.failed ? ` ${plural(stats.failed, "board non è leggibile", "board non sono leggibili")} al momento.` : "";
  const partial = stats.partial ? " Danni e cure parziali: Albion non ha restituito tutte le uccisioni." : "";
  return `Totali ${fights}${side}.${live ? " La partita live si aggiunge quando finisce." : ""}${failed}${partial}`;
}

function PanelHead({ id, title, note, crown }) {
  return <div className="st-head">
    <div className="st-title-row">
      {crown && <Crown className="st-crown" size={20} strokeWidth={2} aria-hidden="true"/>}
      <h2 className="st-title" id={id}>{title}</h2>
    </div>
    {note && <p className="st-note">{note}</p>}
  </div>;
}

function Leaders({ rows, unit, weaponName, empty }) {
  if (!rows.length) return <p className="st-empty">{empty}</p>;
  return <ol className="st-list">{rows.map((row, index) => <li className="st-row st-leader" key={row.id}>
    <span className={`st-rank${index === 0 ? " is-first" : ""}`}>{index + 1}</span>
    <ItemSlot type={row.weapon} size={44} label={weaponName(row.weapon) ?? undefined}/>
    <div className="st-leader-text">
      <span className="st-leader-name"><GuildMark team={row.team} size={16}/><span>{row.name}</span></span>
      <span className={`st-mvps${row.mvps ? " is-mvp" : ""}`}>
        {row.mvps ? `MVP in ${plural(row.mvps, "partita", "partite")}` : "Ancora nessun MVP"}
      </span>
    </div>
    <div className="st-value"><strong>{compact(row.value)}</strong><span>{unit}</span></div>
  </li>)}</ol>;
}

function Record({ label, detail, value }) {
  return <li className="st-row st-record">
    <div className="st-record-text"><span className="st-record-label">{label}</span><span className="st-record-detail">{detail}</span></div>
    <strong className={`st-record-value${value ? "" : " is-empty"}`}>{value ?? "—"}</strong>
  </li>;
}

export default async function Stats({ searchParams }) {
  const [{ teams = [], matches = [], error }, query, catalog] = await Promise.all([getTournament(), searchParams, getWeapons()]);
  const rounds = finishedRounds(matches);
  const round = rounds.includes(Number(query?.round)) ? Number(query.round) : null;
  const fights = await loadFinishedBoards(matches, { round });
  const stats = seasonStats(teams, fights);
  const byId = new Map(teams.map(team => [team.id, team]));
  const weaponName = weaponNamer(catalog);
  const live = matches.some(match => isLive(match) && (!round || match.round === round));
  const period = round ? `del turno ${round}` : "della stagione";
  const noBoards = stats.boards
    ? stats.events ? "Nessun giocatore delle gilde del torneo nelle battle board collegate."
      : "Albion non ha ancora restituito le uccisioni delle board: riprova tra poco."
    : fights.length ? "Nessuna battle board collegata alle partite concluse." : "Nessuna partita conclusa.";
  const maxPicks = stats.weapons[0]?.count ?? 0;
  const { biggest, longest, richest } = stats.records;

  return <div className="page st-page">
    <div className="page-head st-page-head">
      <div className="page-head-text">
        <h1 className="page-title">Statistiche della stagione</h1>
        <p className="page-subtitle">{error ? "Impossibile caricare i dati del torneo." : subtitle({ finished: fights.length, round, stats, live })}</p>
      </div>
      {rounds.length > 0 && <nav className="segmented st-scope" aria-label="Periodo delle statistiche">
        <Link href="/stats" prefetch={false} aria-current={round ? undefined : "page"}>Tutta la stagione</Link>
        {rounds.map(value => <Link key={value} href={`/stats?round=${value}`} prefetch={false}
          aria-current={value === round ? "page" : undefined}>Turno {value}</Link>)}
      </nav>}
    </div>

    <div className="st-columns">
      <section className="panel st-panel" aria-labelledby="st-dps">
        <PanelHead crown id="st-dps" title="MVP DPS"
          note={`Danni ${period}. Chi fa più danni in una partita è il suo MVP DPS.`}/>
        <Leaders rows={stats.dps} unit="danni" weaponName={weaponName} empty={noBoards}/>
      </section>

      <section className="panel st-panel" aria-labelledby="st-heal">
        <PanelHead crown id="st-heal" title="MVP Healer"
          note={`Cure ${period}. Chi cura di più in una partita è il suo MVP Healer.`}/>
        <Leaders rows={stats.healers} unit="cure" weaponName={weaponName} empty={noBoards}/>
      </section>

      <section className="panel st-panel" aria-labelledby="st-weapons">
        <PanelHead id="st-weapons" title="Armi più usate" note="Giocatori per arma principale, tutte le gilde."/>
        {stats.weapons.length ? <ol className="st-list">{stats.weapons.map(weapon => {
          const name = weaponName(weapon.type) ?? weapon.family;
          return <li className="st-row st-weapon" key={weapon.family}>
            <ItemSlot type={weapon.type} size={44} label={name}/>
            <div className="st-weapon-text">
              <div className="st-weapon-line"><span className="st-weapon-name">{name}</span><strong className="st-picks">{weapon.count}</strong></div>
              <div className="st-track"><div className="st-bar" style={{ width: `${(weapon.count / maxPicks) * 100}%` }}/></div>
            </div>
          </li>;
        })}</ol> : <p className="st-empty">{noBoards}</p>}
      </section>

      <div className="st-side">
        <section className="panel st-panel" aria-labelledby="st-totals">
          <PanelHead id="st-totals" title="Totali gilde" note="Uccisioni, morti e fama delle uccisioni per gilda"/>
          {teams.length ? <table className="st-table">
            <thead><tr><th scope="col">Gilda</th><th scope="col">Uccisioni</th><th scope="col">Morti</th><th scope="col">Fama</th></tr></thead>
            <tbody>{stats.guildTotals.map(row => <tr key={row.team.id}>
              <th scope="row"><Guild team={row.team} size={24} short/></th>
              <td className="is-strong">{row.kills ?? "—"}</td><td>{row.deaths ?? "—"}</td><td>{compact(row.fame)}</td>
            </tr>)}</tbody>
          </table> : <p className="st-empty">Nessuna gilda iscritta.</p>}
        </section>

        <section className="panel st-panel st-records" aria-labelledby="st-records">
          <PanelHead id="st-records" title={`Record ${period}`}/>
          <ul className="st-list">
            <Record label="Partita più grande" detail={biggest ? fightName(biggest.match, byId) : "Nessuna battle board"}
              value={biggest && plural(biggest.kills, "uccisione", "uccisioni")}/>
            <Record label="Partita più lunga" detail={longest ? fightName(longest.match, byId) : "Nessuna battle board"}
              value={longest && formatDuration(longest.ms)}/>
            <Record label="Uccisione più ricca"
              detail={richest ? `${richest.killer ?? "—"} su ${richest.victim ?? "—"}, turno ${richest.match.round}` : "Nessuna battle board"}
              value={richest && `${compact(richest.fame)} fama`}/>
          </ul>
        </section>
      </div>
    </div>
  </div>;
}
