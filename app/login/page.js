import { redirect } from "next/navigation";
import { CircleAlert, LockKeyhole, Mail } from "lucide-react";
import { getViewer, tournamentConfigured } from "@/lib/tournament";
import { login } from "@/app/actions";
import { Notice } from "@/app/notice";
import { Field } from "@/app/ui/field";
import "./login.css";

export const metadata = { title: "Accedi — Italian Tournament" };

export default async function Login({ searchParams }) {
  const viewer = await getViewer();
  if (viewer) redirect(viewer.role === "organizer" ? "/organizer" : "/rounds");
  const configured = tournamentConfigured();
  return <div className="page login-page">
    <Notice query={await searchParams}/>
    <section className="panel login-panel" aria-labelledby="login-title">
      <div className="login-head">
        <h1 className="login-title" id="login-title">Accedi</h1>
        <p className="login-text">Area riservata a organizzatori e capitani. Il torneo è consultabile senza account.</p>
      </div>
      {configured ? <form action={login} className="login-form">
        <Field label="Email" icon={Mail} name="email" type="email" autoComplete="username" placeholder="nome@esempio.it" required/>
        <Field label="Password" icon={LockKeyhole} name="password" type="password" autoComplete="current-password" required/>
        <div className="login-actions">
          <p className="login-help">Non hai un account? Contatta l’organizzazione.</p>
          <button className="btn btn-primary">Accedi</button>
        </div>
      </form> : <p className="login-off" role="status">
        <CircleAlert size={20} strokeWidth={2} aria-hidden="true"/>
        <span>Accesso non disponibile: il database del torneo non è ancora configurato.</span>
      </p>}
    </section>
  </div>;
}
