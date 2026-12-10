import { publishWinner, reportWinner } from "@/app/actions";
import { guildShort } from "@/lib/guild";
import { Dialog } from "@/app/ui/dialog";
import { Select } from "@/app/ui/select";
import { AddBoardForm } from "./add-board.js";

const REGIONS = [{ value: "eu", label: "Europa" }, { value: "us", label: "Americhe" }, { value: "asia", label: "Asia" }];

function ResultDialog({ trigger, title, text, action, submit, match, teams, defaultValue }) {
  return <Dialog trigger={trigger} icon="pencil" variant="secondary" title={title} text={text}>
    <form action={action}>
      <input type="hidden" name="match_id" value={match.id}/>
      <Select name="winner_id" label="Gilda vincitrice" required defaultValue={defaultValue ?? ""}
        options={teams.map(team => ({ value: team.id, label: team.name }))}/>
      <div className="dialog-actions">
        <button type="button" className="btn btn-ghost" data-dialog-close>Annulla</button>
        <button className="btn btn-primary">{submit}</button>
      </div>
    </form>
  </Dialog>;
}

// Crumb row buttons: the organizer edits the result and links boards, a captain reports the result.
export function FightActions({ viewer, match, teams, openMatches }) {
  const vs = `${guildShort(teams[0].name)} vs ${guildShort(teams[1].name)}`;
  if (viewer?.role === "organizer") {
    const reported = match.report_conflict ? " Le squadre hanno segnalato esiti diversi."
      : match.report_winner_id && !match.winner_id ? ` Esito segnalato: ${teams.find(team => team.id === match.report_winner_id)?.name ?? "—"}.` : "";
    return <div className="fight-actions">
      <ResultDialog trigger="Modifica esito" title="Modifica l’esito" action={publishWinner} submit="Pubblica esito"
        text={`Scegli la vincitrice di ${vs}: l’esito pubblicato aggiorna subito la classifica.${reported}`}
        match={match} teams={teams} defaultValue={match.winner_id ?? (match.report_conflict ? "" : match.report_winner_id)}/>
      {!match.winner_id && <Dialog trigger="Aggiungi battle board" icon="plus" title="Aggiungi una battle board"
        text={`Incolla il link della board. Gilde, uccisioni e giocatori vengono letti da lì e aggiunti a ${vs}.`}>
        <AddBoardForm matchId={match.id} matches={openMatches} regions={REGIONS}
          defaultRegion={match.boards.at(-1)?.region ?? "eu"}/>
      </Dialog>}
    </div>;
  }
  const captain = viewer?.role === "captain" && teams.some(team => team.id === viewer.teamId);
  if (!captain || match.winner_id) return null;
  return <div className="fight-actions">
    <ResultDialog trigger="Segnala esito" title="Segnala l’esito" action={reportWinner} submit="Invia segnalazione"
      text={match.report_conflict ? "Le squadre hanno segnalato esiti diversi: l’organizzazione verificherà le battle board."
        : `Indica la vincitrice di ${vs}. L’organizzazione la conferma prima di pubblicarla.`}
      match={match} teams={teams} defaultValue={match.report_conflict ? "" : match.report_winner_id}/>
  </div>;
}
