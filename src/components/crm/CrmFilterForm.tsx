"use client";

import { createContext, useTransition } from "react";
import type { ComponentProps } from "react";
import { useRouter } from "next/navigation";

export const CrmFilterPending = createContext(false);

export function CrmFilterForm({
  action,
  children,
  ...props
}: Omit<ComponentProps<"form">, "onSubmit"> & { action: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <CrmFilterPending.Provider value={pending}>
      <form
        {...props}
        action={action}
        aria-busy={pending}
        onSubmit={(event) => {
          event.preventDefault();
          if (pending) return;

          const params = new URLSearchParams();
          for (const [name, value] of new FormData(event.currentTarget)) {
            if (typeof value === "string") params.append(name, value);
          }
          startTransition(() => router.push(`${action}?${params}`));
        }}
      >
        {children}
      </form>
    </CrmFilterPending.Provider>
  );
}
