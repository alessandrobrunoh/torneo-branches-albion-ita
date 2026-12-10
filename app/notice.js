export function Notice({ query }) {
  if (typeof query?.error === "string") return <p className="notice error" role="alert">{query.error}</p>;
  if (typeof query?.status === "string") return <p className="notice" role="status">{query.status}</p>;
  return null;
}
