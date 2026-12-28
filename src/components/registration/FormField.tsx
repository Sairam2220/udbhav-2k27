import type { ReactNode } from "react";

interface FieldShellProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  /** Render the label visually hidden (still announced to screen readers). */
  hideLabel?: boolean;
  className?: string;
  children: ReactNode;
}

export function FieldShell({
  label,
  htmlFor,
  error,
  hint,
  required,
  hideLabel = false,
  className = "",
  children,
}: FieldShellProps) {
  return (
    <div className={className}>
      {hideLabel ? (
        <span className="sr-only">{label}</span>
      ) : (
        <label
          htmlFor={htmlFor}
          className="mb-2 block text-[13px] font-medium tracking-wide text-sage-bright/90"
        >
          {label}
          {required ? <span className="ml-1 text-emerald-400">*</span> : null}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-rose-300">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-sage-dim">{hint}</p>
      ) : null}
    </div>
  );
}

const inputBase =
  "w-full rounded-xl border bg-[#052419]/80 px-4 py-3 text-sm text-sage-bright placeholder:text-sage-dim/70 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-emerald-400/50 disabled:cursor-not-allowed disabled:opacity-60";

function borderClass(error?: string) {
  return error
    ? "border-rose-400/50 focus:border-rose-400"
    : "border-emerald-400/18 hover:border-emerald-400/35 focus:border-emerald-400/60";
}

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  type?: string;
  inputMode?: "text" | "email" | "tel" | "numeric";
  autoComplete?: string;
  required?: boolean;
  className?: string;
  maxLength?: number;
}

export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  placeholder,
  type = "text",
  inputMode,
  autoComplete,
  required,
  className,
  maxLength,
}: TextFieldProps) {
  return (
    <FieldShell
      label={label}
      htmlFor={id}
      error={error}
      hint={hint}
      required={required}
      className={className}
    >
      <input
        id={id}
        name={id}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        className={`${inputBase} ${borderClass(error)}`}
      />
    </FieldShell>
  );
}

interface SelectFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  placeholder?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  disabled?: boolean;
}

export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = "Select…",
  error,
  hint,
  required,
  className,
  disabled,
}: SelectFieldProps) {
  return (
    <FieldShell
      label={label}
      htmlFor={id}
      error={error}
      hint={hint}
      required={required}
      className={className}
    >
      <select
        id={id}
        name={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        className={`${inputBase} ${borderClass(error)} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2393aba0%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><polyline points=%226 9 12 15 18 9%22/></svg>')] bg-[right_0.9rem_center] bg-no-repeat pr-10`}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((opt) => (
          <option
            key={opt}
            value={opt}
            className="bg-[#052419] text-sage-bright"
          >
            {opt}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

interface RadioGroupProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  error?: string;
  /** Render the label visually hidden (still announced to screen readers). */
  hideLabel?: boolean;
  className?: string;
}

export function RadioGroup({
  label,
  value,
  onChange,
  options,
  error,
  hideLabel = false,
  className = "",
}: RadioGroupProps) {
  return (
    <FieldShell
      label={label}
      error={error}
      hideLabel={hideLabel}
      className={className}
    >
      <div className="flex flex-wrap gap-2.5">
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              aria-pressed={active}
              className={`rounded-xl border px-4 py-2.5 text-sm font-medium transition-all duration-200 ${
                active
                  ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-100 shadow-[0_0_20px_-6px_rgba(16,185,129,0.7)]"
                  : "border-emerald-400/18 bg-[#052419]/70 text-sage-muted hover:border-emerald-400/40 hover:text-sage-bright"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </FieldShell>
  );
}
