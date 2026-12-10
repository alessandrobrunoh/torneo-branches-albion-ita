import Link from "next/link";
import { getTournament } from "@/lib/tournament";
import { GuildMark } from "@/app/ui/guild";
import { guildShort } from "@/lib/guild";
import "./rules.css";

export const metadata = { title: "Regolamento — Italian Tournament" };

const RULES = [
  ["Formato", "Cinque gilde, girone all’italiana. Ogni gilda affronta tutte le altre una volta: dieci partite in cinque turni. In ogni turno si giocano due partite e una gilda riposa."],
  ["Vincere una partita", "Vince la gilda con più uccisioni su tutte le battle board della partita. A parità decide la fama totale. I capitani segnalano l’esito, l’organizzazione lo pubblica."],
  ["Punti", "Una vittoria vale 3 punti, una sconfitta 0. A parità in classifica conta la differenza uccisioni, poi lo scontro diretto fra le due gilde."],
  ["Battle board", "Uno scontro lungo può produrre più battle board. L’organizzazione collega ogni board alla partita e i totali vengono sommati."],
  ["Roster", "Ogni gilda porta da 10 a 20 giocatori per partita. Il capitano conferma il roster entro le 23:59 del giorno precedente, ora italiana. Un giocatore gioca per una sola gilda."],
  ["MVP", "Ogni partita indica un MVP DPS, chi infligge più danni, e un MVP Healer, chi cura di più. I valori vengono dalle uccisioni registrate nelle battle board."],
];

const LEGEND = [["played", "Giocata"], ["current", "In corso"], ["upcoming", "Da giocare"]];

export default async function Rules() {
  const { teams, matches } = await getTournament();
  const pairs = new Map(matches.map(match => [[match.home_id, match.away_id].sort().join(":"), match]));
  const current = Math.min(...matches.filter(match => !match.winner_id).map(match => match.round));
  const state = match => match.winner_id ? "played" : match.round === current ? "current" : "upcoming";

  return <div className="page rules-page">
    <div className="page-head">
      <div className="page-head-text">
        <h1 className="page-title">Come funziona il torneo</h1>
        <p className="page-subtitle">Regole brevi per i capitani e per chi segue il torneo.</p>
      </div>
    </div>
    <div className="rules-row">
      <div className="rules-list">
        {RULES.map(([title, body]) => <section className="rules-item" key={title}>
          <h2 className="rules-item-title">{title}</h2>
          <p className="rules-item-body">{body}</p>
        </section>)}
      </div>
      <section className="panel rules-panel" aria-labelledby="rules-matrix-title">
        <div className="rules-panel-head">
          <h2 className="rules-panel-title" id="rules-matrix-title">Chi incontra chi</h2>
          <p className="rules-panel-note">Il turno in cui si affronta ogni coppia</p>
        </div>
        {teams.length ? <>
          <div className="rules-matrix">
            <table className="rules-table" aria-label="Turno di ogni coppia di gilde">
              <colgroup><col className="rules-col-label"/>{teams.map(team => <col key={team.id}/>)}</colgroup>
              <tbody><tr className="rules-head">
                <td className="rules-corner"/>
                {teams.map(team => <th scope="col" key={team.id} title={team.name}>
                  <GuildMark team={team} size={28}/><span className="sr-only">{team.name}</span>
                </th>)}
              </tr>
              {teams.map(team => <tr key={team.id}>
                <th scope="row" className="rules-row-label" title={team.name}>
                  <GuildMark team={team} size={28}/><span className="rules-row-name">{guildShort(team.name)}</span>
                </th>
                {teams.map(other => {
                  if (other.id === team.id) return <td key={other.id} className="rules-cell is-self"/>;
                  const match = pairs.get([team.id, other.id].sort().join(":"));
                  if (!match) return <td key={other.id} className="rules-cell is-none"><span aria-label="Non programmata">—</span></td>;
                  return <td key={other.id} className={`rules-cell is-${state(match)}`}>
                    <Link href={`/fights/${match.id}`} prefetch={false}
                      aria-label={`${team.name} contro ${other.name}, turno ${match.round}`}>T{match.round}</Link>
                  </td>;
                })}
              </tr>)}</tbody>
            </table>
          </div>
          <ul className="rules-legend">
            {LEGEND.map(([kind, label]) => <li key={kind}><span className={`rules-swatch is-${kind}`} aria-hidden="true"/>{label}</li>)}
          </ul>
        </> : <p className="muted">Gli accoppiamenti appariranno con il calendario.</p>}
      </section>
    </div>
  </div>;
}
