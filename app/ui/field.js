import { useId } from "react";

// Text field from the kit. Labels stay visible; help says what to enter, errors how to fix it.
// `icon` is a lucide-react component, e.g. <Field icon={Link} …/>.
export function Field({ label, icon: Icon, help, error, as = "input", className = "", id, ...props }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const Control = as;
  const describedBy = [error && `${fieldId}-error`, help && `${fieldId}-help`].filter(Boolean).join(" ") || undefined;
  return <div className={`field ${className}`}>
    {label && <label className="field-label" htmlFor={fieldId}>{label}</label>}
    <span className={`field-box ${as === "textarea" ? "is-multiline" : ""} ${error ? "is-error" : ""}`}>
      {Icon && <Icon className="field-icon" size={18} strokeWidth={2} aria-hidden="true"/>}
      <Control id={fieldId} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...props}/>
    </span>
    {error && <span className="field-help is-error" id={`${fieldId}-error`}>{error}</span>}
    {help && <span className="field-help" id={`${fieldId}-help`}>{help}</span>}
  </div>;
}
