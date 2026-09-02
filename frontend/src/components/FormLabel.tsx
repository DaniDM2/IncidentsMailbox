import type { ReactNode } from "react";

type FormLabelProps = {
  label: string;
  required?: boolean;
  children: ReactNode;
};

export function RequiredMark() {
  return (
    <span className="text-[var(--bad)]" aria-hidden="true">
      *
    </span>
  );
}

export function FormLabel({ label, required = false, children }: FormLabelProps) {
  return (
    <label className="flex flex-col gap-1.5 text-sm text-[var(--ink)]">
      <span>
        {label}
        {required ? <> <RequiredMark /></> : null}
      </span>
      {children}
    </label>
  );
}
