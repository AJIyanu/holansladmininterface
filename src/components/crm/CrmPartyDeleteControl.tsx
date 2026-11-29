"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  confirmCrmPartyDeletionAction,
  previewCrmPartyDeletionAction,
} from "@/features/crm/actions";
import { CRM_ROUTES } from "@/features/crm/routes";
import type {
  CrmDeletionReference,
  CrmPartyDeletionImpact,
} from "@/features/crm/types";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

function ReferenceList({
  title,
  items,
}: {
  title: string;
  items: CrmDeletionReference[];
}) {
  if (!items.length) return null;

  return (
    <div className="rounded-lg border border-border bg-muted/40 p-3">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
        {items.map((item) => (
          <li key={`${item.model}-${item.field}`}>
            {item.model} via {item.field}: {item.count} record
            {item.count === 1 ? "" : "s"}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CrmPartyDeleteControl({
  partyId,
  displayName,
  compact = false,
}: {
  partyId: string;
  displayName: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [impact, setImpact] = useState<CrmPartyDeletionImpact | null>(null);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [removeAffiliations, setRemoveAffiliations] = useState(false);
  const [pending, startTransition] = useTransition();

  function openPreview() {
    if (pending) return;
    setOpen(true);
    setError("");
    setImpact(null);
    setConfirmation("");
    setRemoveAffiliations(false);
    startTransition(async () => {
      const response = await previewCrmPartyDeletionAction(partyId);
      if (response.ok) setImpact(response.impact);
      else setError(response.message);
    });
  }

  const unresolvedAffiliations = Boolean(impact?.affiliations.length);
  const canConfirm = Boolean(
    impact &&
    !impact.blockers.length &&
    (!unresolvedAffiliations ||
      (impact.can_remove_affiliations && removeAffiliations)) &&
    confirmation === displayName,
  );

  function confirmDelete() {
    if (!canConfirm || pending) return;
    setError("");
    startTransition(async () => {
      const response = await confirmCrmPartyDeletionAction(
        partyId,
        removeAffiliations,
      );
      if (!response.ok) {
        setError(response.message);
        return;
      }
      toast.success(
        `${displayName} deleted; ${response.result.deleted_count} database record(s) affected.`,
      );
      setOpen(false);
      startTransition(() => {
        router.push(CRM_ROUTES.parties);
        router.refresh();
      });
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openPreview}
        disabled={pending}
        aria-busy={pending}
        className={
          compact
            ? "inline-flex items-center gap-1 rounded-lg border border-destructive/30 px-3 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-60"
            : "inline-flex items-center gap-2 rounded-lg border border-destructive/30 px-4 py-2 text-sm font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-60"
        }
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Trash2 className="h-4 w-4" />
        )}
        {pending ? (impact ? "Deleting…" : "Checking…") : "Delete Party"}
      </button>

      <AlertDialog
        open={open}
        onOpenChange={(value) => !pending && setOpen(value)}
      >
        <AlertDialogContent className="max-h-[85vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Confirm permanent Party deletion
            </AlertDialogTitle>
            <AlertDialogDescription>
              Review every known database effect before deleting {displayName}.
              Protected business and historical records cannot be force-deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {pending && !impact ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Inspecting
              relationships…
            </div>
          ) : null}

          {error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          {impact ? (
            <div className="space-y-3">
              <ReferenceList
                title="Records deleted by cascade"
                items={impact.cascade}
              />
              <ReferenceList
                title="References set to null"
                items={impact.set_null}
              />
              <ReferenceList
                title="Affiliations requiring explicit cleanup"
                items={impact.affiliations}
              />
              <ReferenceList
                title="Protected blockers"
                items={impact.blockers}
              />

              {impact.blockers.length ? (
                <p className="flex gap-2 rounded-lg border border-warning-border bg-warning-surface p-3 text-sm text-warning-content">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  Deletion is blocked. Resolve these records or merge the
                  duplicate Party.
                </p>
              ) : null}

              {unresolvedAffiliations && !impact.can_remove_affiliations ? (
                <p className="rounded-lg border border-warning-border bg-warning-surface p-3 text-sm text-warning-content">
                  This Party has an affiliation. A superuser must confirm that
                  the link was created by mistake before it can be removed.
                </p>
              ) : null}

              {unresolvedAffiliations && impact.can_remove_affiliations ? (
                <label className="flex items-start gap-2 rounded-lg border border-destructive/30 p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={removeAffiliations}
                    onChange={(event) =>
                      setRemoveAffiliations(event.target.checked)
                    }
                    className="mt-1"
                  />
                  <span>
                    I confirm these affiliations were created by mistake and may
                    be permanently removed.
                  </span>
                </label>
              ) : null}

              {!impact.blockers.length &&
              (!unresolvedAffiliations || impact.can_remove_affiliations) ? (
                <label className="block text-sm font-medium text-foreground">
                  Type <strong>{displayName}</strong> to confirm
                  <input
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3"
                    autoComplete="off"
                  />
                </label>
              ) : null}
            </div>
          ) : null}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={!canConfirm || pending}
              aria-busy={pending}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending && impact ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {pending && impact ? "Deleting…" : "Permanently delete"}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
