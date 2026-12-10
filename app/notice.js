import { CircleAlert, CircleCheck } from "lucide-react";

// Result of a server action, shown as the kit's toast. Errors stay; confirmations fade out.
export function Notice({ query }) {
  const error = typeof query?.error === "string" ? query.error : null;
  const status = typeof query?.status === "string" ? query.status : null;
  if (!error && !status) return null;
  const Icon = error ? CircleAlert : CircleCheck;
  return <p className={`toast ${error ? "is-error" : "is-status"}`} role={error ? "alert" : "status"}>
    <Icon className="toast-icon" size={20} strokeWidth={2} aria-hidden="true"/>
    <span>{error ?? status}</span>
  </p>;
}
