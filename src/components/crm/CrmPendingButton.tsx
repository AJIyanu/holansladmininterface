"use client";

import { useContext, type ButtonHTMLAttributes, type ReactNode } from "react";
import { CrmFilterPending } from "./CrmFilterForm";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  pendingLabel?: string;
};

export function CrmPendingButton({
  children,
  pendingLabel = "Working…",
  disabled,
  ...props
}: Props) {
  const formStatus = useFormStatus();
  const filterPending = useContext(CrmFilterPending);
  const pending = formStatus.pending || filterPending;

  return (
    <button {...props} disabled={disabled || pending} aria-busy={pending}>
      {pending ? (
        <Loader2
          aria-hidden="true"
          className="mr-1 inline-block h-4 w-4 motion-safe:animate-spin"
        />
      ) : null}
      {pending ? pendingLabel : children}
    </button>
  );
}
