import { redirect } from "next/navigation";
import { getViewer, tournamentConfigured } from "../../lib/tournament.js";
import { login } from "../actions.js";
import { Notice } from "../notice.js";

export default async function Login({ searchParams }) {
  const viewer = await getViewer();
  if (viewer) redirect(viewer.role === "organizer" ? "/organizer" : "/rounds");
  return <div className="page">
    <p className="kicker">Italian Tournament</p>
    <h1 className="page-title">Accedi</h1>
    <p className="lede">Area riservata a organizzatori e capitani. Il torneo è consultabile senza account.</p>
    <Notice query={await searchParams}/>
    {tournamentConfigured() ? <form action={login} className="form-panel sign-in-panel">
      <label>Email<input name="email" type="email" autoComplete="username" required/></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
      <button className="button">Accedi</button>
      <p>Se non hai un account, contatta l’organizzazione.</p>
    </form> : <p className="notice">Accesso non disponibile: il database del torneo non è ancora configurato.</p>}
  </div>;
}
