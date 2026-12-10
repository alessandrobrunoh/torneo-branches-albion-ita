import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, LockKeyhole, Mail, Shield, User } from "lucide-react";
import { getTournament, getViewer } from "@/lib/tournament";
import { createAccount, createMatch, createTeam } from "@/app/actions";
import { Notice } from "@/app/notice";
import { Guild, GuildMark } from "@/app/ui/guild";
import { StatusBadge } from "@/app/ui/badge";
import { Field } from "@/app/ui/field";
import { Select } from "@/app/ui/select";
import { Dialog } from "@/app/ui/dialog";
import { guildShort } from "@/lib/guild";
import "./organizer.css";

export const metadata = { title: "Organizzazione — Italian Tournament", robots: { index: false } };

// The five guild colours of the design palette.
const COLORS = [
  ["#C84B3B", "Rosso"], ["#4F80C2", "Blu"], ["#2A9D96", "Verde acqua"], ["#86A040", "Verde oliva"], ["#9469C0", "Viola"],
];
const ROUNDS = [1, 2, 3, 4, 5].map(round => ({ value: String(round), label: `Turno ${round}` }));
const ROLES = [{ value: "captain", label: "Capitano" }, { value: "organizer", label: "Organizzatore" }];

const day = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Rome" });
const hour = new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });

function status(match, byId) {
  if (match.winner_id) return <StatusBadge kind="final">Vince {guildShort(byId.get(match.winner_id)?.name)}</StatusBadge>;
  if (match.report_conflict) return <span className="org-state is-alert">Esiti discordanti</span>;
  if (match.report_winner_id) return <span className="org-state is-pending">Da convalidare</span>;
  return <span className="org-state">In attesa</span>;
}

function Actions({ label, disabled }) {
  return <div className="dialog-actions">
    <button type="button" className="btn btn-ghost" data-dialog-close>Annulla</button>
    <button className="btn btn-primary" disabled={disabled}>{label}</button>
  </div>;
}

export default async function Organizer({ searchParams }) {
  const viewer = await getViewer();
  if (viewer?.role !== "organizer") redirect("/login");
  const { teams, matches, error } = await getTournament();
  const byId = new Map(teams.map(team => [team.id, team]));
  const teamOptions = teams.map(team => ({ value: team.id, label: team.name }));
  const used = new Set(teams.map(team => team.color?.toUpperCase()));
  const freeColor = COLORS.find(([hex]) => !used.has(hex))?.[0] ?? COLORS[0][0];
  const full = teams.length >= 5;

  return <div className="page org-page">
    <Notice query={await searchParams}/>
    <div className="page-head">
      <div className="page-head-text">
        <h1 className="page-title">Organizzazione</h1>
        <p className="page-subtitle">Squadre, account e calendario del torneo. Accesso come {viewer.email}.</p>
      </div>
      <div className="org-actions">
        <Dialog trigger="Squadra" icon="plus" variant="secondary" title="Registra una squadra"
          text={full ? "Il torneo ha già cinque squadre: non se ne possono aggiungere altre."
            : "Usa il nome esatto della gilda in Albion: serve per riconoscerla nelle battle board."}>
          {full ? <div className="dialog-actions">
            <button type="button" className="btn btn-secondary" data-dialog-close>Chiudi</button>
          </div> : <form action={createTeam}>
            <Field label="Nome della gilda" icon={Shield} name="name" required maxLength={80} placeholder="Come appare in Albion"/>
            <Field label="Capitano" icon={User} name="captain" maxLength={80} placeholder="Nome del personaggio"/>
            <Select name="color" label="Colore" defaultValue={freeColor}
              options={COLORS.map(([hex, label]) => ({ value: hex, label: used.has(hex) ? `${label} · in uso` : label }))}
              help="Il colore del marchio della gilda in tutto il sito."/>
            <Actions label="Registra squadra"/>
          </form>}
        </Dialog>
        <Dialog trigger="Account" icon="users" variant="secondary" title="Crea un account"
          text="Comunica le credenziali in privato. I capitani vedono solo la propria squadra.">
          <form action={createAccount}>
            <Field label="Email" icon={Mail} name="email" type="email" required autoComplete="off" placeholder="nome@esempio.it"/>
            <Field label="Password iniziale" icon={LockKeyhole} name="password" type="password" required minLength={12}
              autoComplete="new-password" help="Almeno 12 caratteri."/>
            <div className="org-pair">
              <Select name="role" label="Ruolo" options={ROLES} defaultValue="captain" required/>
              <Select name="team_id" label="Squadra" options={teamOptions} help="Solo per i capitani."/>
            </div>
            <Actions label="Crea account"/>
          </form>
        </Dialog>
        <Dialog trigger="Partita" icon="plus" title="Programma una partita"
          text={teams.length < 2 ? "Registra almeno due squadre per programmare una partita."
            : "Ogni squadra gioca una sola partita per turno e affronta ogni avversaria una volta."}>
          <form action={createMatch}>
            <Select name="round" label="Turno" options={ROUNDS} defaultValue="1" required/>
            <div className="org-pair">
              <Select name="home_id" label="Prima squadra" options={teamOptions} required disabled={teams.length < 2}/>
              <Select name="away_id" label="Seconda squadra" options={teamOptions} required disabled={teams.length < 2}/>
            </div>
            <Field label="Data e ora" name="scheduled_at" type="datetime-local"
              help="Ora italiana."/>
            <Actions label="Programma partita" disabled={teams.length < 2}/>
          </form>
        </Dialog>
      </div>
    </div>

    {error && <div className="empty-state" role="alert"><h2>Dati non disponibili</h2><p>Impossibile caricare i dati del torneo. Riprova fra poco.</p></div>}

    <div className="org-grid">
      <section className="panel org-panel org-matches" aria-labelledby="org-matches-title">
        <div className="org-panel-head">
          <h2 className="section-title" id="org-matches-title">Partite</h2>
          <span className="org-note">{matches.length} di 10 programmate</span>
        </div>
        {matches.length ? <table className="org-table">
          <thead><tr>
            <th scope="col" className="org-col-round">Turno</th>
            <th scope="col">Partita</th>
            <th scope="col" className="org-col-date">Data</th>
            <th scope="col" className="org-col-state">Stato</th>
            <th scope="col" className="org-col-go"><span className="sr-only">Apri</span></th>
          </tr></thead>
          <tbody>{matches.map(match => {
            const home = byId.get(match.home_id);
            const away = byId.get(match.away_id);
            return <tr key={match.id}>
              <td className="org-col-round"><span className="org-round">T{match.round}</span></td>
              <td>
                <Link className="org-fight" href={`/fights/${match.id}`} prefetch={false}>
                  <Guild team={home} size={24} short dim={Boolean(match.winner_id) && match.winner_id !== home?.id}/>
                  <span className="org-vs">vs</span>
                  <Guild team={away} size={24} short dim={Boolean(match.winner_id) && match.winner_id !== away?.id}/>
                </Link>
              </td>
              <td className="org-col-date">{match.scheduled_at
                ? <><span>{day.format(new Date(match.scheduled_at))}</span> <span className="muted">{hour.format(new Date(match.scheduled_at))}</span></>
                : <span className="muted">Da definire</span>}</td>
              <td className="org-col-state">{status(match, byId)}</td>
              <td className="org-col-go"><ChevronRight size={18} strokeWidth={2} aria-hidden="true"/></td>
            </tr>;
          })}</tbody>
        </table> : <p className="org-empty">Registra le squadre e programma la prima partita per collegare le board.</p>}
      </section>

      <section className="panel org-panel org-teams" aria-labelledby="org-teams-title">
        <div className="org-panel-head">
          <h2 className="section-title" id="org-teams-title">Squadre</h2>
          <span className="org-note">{teams.length} di 5</span>
        </div>
        {teams.length ? <table className="org-table">
          <thead><tr><th scope="col">Gilda</th><th scope="col">Capitano</th><th scope="col" className="org-col-num">Partite</th></tr></thead>
          <tbody>{teams.map(team => <tr key={team.id}>
            <td><span className="guild"><GuildMark team={team}/><span className="guild-name">{team.name}</span></span></td>
            <td className="org-captain">{team.captain || <span className="muted">—</span>}</td>
            <td className="org-col-num">{matches.filter(match => [match.home_id, match.away_id].includes(team.id)).length}</td>
          </tr>)}</tbody>
        </table> : <p className="org-empty">Nessuna squadra registrata. Inizia da “Squadra”.</p>}
      </section>
    </div>
  </div>;
}
