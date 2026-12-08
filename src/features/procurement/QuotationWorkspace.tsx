"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { PendingLink } from "@/components/ui/pending-link";
import { format } from "date-fns";
import { toast } from "sonner";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Download, Mail, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createClientQuotation,
  createSupplierQuote,
  editSupplierQuote,
  editClientQuotation,
  emailClientQuotation,
  issueClientQuotation,
  removeClientQuotationDocument,
} from "./actions";
import type {
  ClientQuotation,
  Option,
  RequestedItem,
  SupplierQuote,
} from "./types";
import { QuotationTemplate } from "@/templates/QuotationTemplate";
import { formatQuantity } from "./format";

const money = (value: string, currency = "NGN") =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(
    Number(value),
  );
const date = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(
        new Date(`${value}T00:00:00`),
      )
    : "No expiry";

export function SupplierQuotesWorkspace({
  quotes,
  suppliers,
  items,
  canCreate,
  canEdit,
}: {
  quotes: SupplierQuote[];
  suppliers: Option[];
  items: RequestedItem[];
  canCreate: boolean;
  canEdit: boolean;
}) {
  return (
    <WorkspaceHeader
      title="Supplier Quotes & Prices"
      description="Prices and quotation documents received from suppliers."
      action={
        canCreate ? (
          <SupplierQuoteForm suppliers={suppliers} items={items} />
        ) : null
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        {quotes.map((quote) => (
          <article
            key={quote.id}
            className="rounded-2xl border bg-card p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-heading text-lg font-bold">
                  {quote.supplier_name}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {quote.supplier_reference || "No supplier reference"} ·{" "}
                  {date(quote.quotation_date)}
                </p>
              </div>
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                {quote.received_via.replaceAll("_", " ")}
              </span>
            </div>
            <div className="mt-4 space-y-2">
              {quote.items.map((line) => (
                <div
                  key={line.id}
                  className="flex justify-between gap-3 rounded-xl bg-muted/50 p-3"
                >
                  <div>
                    <p className="font-medium">{line.item_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatQuantity(line.quantity, line.unit)}
                      {line.tax_enabled
                        ? ` · ${Number(line.tax_rate).toLocaleString("en-NG")}% tax`
                        : ""}
                    </p>
                  </div>
                  <p className="font-semibold">
                    {money(line.total, quote.currency)}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <span>Recorded by {quote.created_by_name}</span>
              <div className="flex items-center gap-2">
                {quote.has_attachment && (
                  <Link
                    prefetch={false}
                    download
                    className="font-medium text-primary hover:underline"
                    href={`/api/procurement/supplier-quotes/${quote.id}/attachment`}
                  >
                    Download attachment
                  </Link>
                )}
                {canEdit && (
                  <SupplierQuoteForm
                    suppliers={suppliers}
                    items={items}
                    quotation={quote}
                  />
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      {!quotes.length && (
        <Empty text="No supplier prices have been recorded." />
      )}
    </WorkspaceHeader>
  );
}

function SupplierQuoteForm({
  suppliers,
  items,
  quotation,
}: {
  suppliers: Option[];
  items: RequestedItem[];
  quotation?: SupplierQuote;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [review, setReview] = useState(false);
  const [pending, start] = useTransition();
  const [supplier, setSupplier] = useState(quotation?.supplier ?? "");
  const [channel, setChannel] = useState(quotation?.received_via ?? "EMAIL");
  const [lines, setLines] = useState(
    quotation?.items.map((line) => ({
      item: line.item,
      quantity: line.quantity,
      unit_price: line.unit_price,
      tax_enabled: line.tax_enabled,
      tax_rate: line.tax_rate,
      note: line.note,
    })) ?? [
      {
        item: "",
        quantity: "1",
        unit_price: "",
        tax_enabled: false,
        tax_rate: "7.5",
        note: "",
      },
    ],
  );
  const chosen = (id: string) => items.find((item) => item.id === id);
  function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    if (!data.get("expires_on")) data.delete("expires_on");
    const attachment = data.get("attachment");
    if (attachment instanceof File && !attachment.size)
      data.delete("attachment");
    data.set("supplier", supplier);
    data.set("received_via", channel);
    data.set("items", JSON.stringify(lines));
    start(async () => {
      const result = quotation
        ? await editSupplierQuote(quotation.id, data)
        : await createSupplierQuote(data);
      if (result.success) {
        setReview(false);
        setOpen(false);
        toast.success(result.message);
      } else toast.error(result.message);
    });
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) setReview(false);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={quotation ? "outline" : "default"}>
          {quotation ? <Pencil /> : <Plus />}{" "}
          {quotation ? "Edit" : "Add price/quote"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto backdrop-blur-md">
        <form
          ref={formRef}
          onSubmit={(event) => {
            event.preventDefault();
            setReview(true);
          }}
        >
          <div hidden={review}>
            {!review && (
              <DialogHeader>
                <DialogTitle>
                  {quotation
                    ? "Edit supplier price or quotation"
                    : "Add supplier price or quotation"}
                </DialogTitle>
                <DialogDescription>
                  Attach one supplier response to one or more tracked items.
                </DialogDescription>
              </DialogHeader>
            )}
            <div className="grid gap-5 py-5 md:grid-cols-2">
              <Field label="Supplier">
                <Select value={supplier} onValueChange={setSupplier}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select supplier" />
                  </SelectTrigger>
                  <SelectContent className="backdrop-blur-md">
                    {suppliers.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <PendingLink
                  className="mt-2 block text-xs font-medium text-primary hover:underline"
                  href="/dashboard/crm/suppliers"
                >
                  Create a new supplier in CRM
                </PendingLink>
              </Field>
              <Field label="Received through">
                <Select value={channel} onValueChange={setChannel}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="backdrop-blur-md">
                    {[
                      "EMAIL",
                      "WHATSAPP",
                      "CALL",
                      "PHYSICAL",
                      "PORTAL",
                      "CUSTOM",
                    ].map((x) => (
                      <SelectItem key={x} value={x}>
                        {x.replaceAll("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {channel === "CUSTOM" && (
                <Field label="Describe where it was received">
                  <Input
                    name="received_via_custom"
                    required
                    defaultValue={quotation?.received_via_custom}
                  />
                </Field>
              )}
              <Field label="Supplier reference">
                <Input
                  name="supplier_reference"
                  defaultValue={quotation?.supplier_reference}
                />
              </Field>
              <Field label="Quotation date">
                <QuotationDateField
                  name="quotation_date"
                  today
                  initial={quotation?.quotation_date}
                />
              </Field>
              <Field label="Expiry date">
                <QuotationDateField
                  name="expires_on"
                  initial={quotation?.expires_on ?? undefined}
                />
              </Field>
              <Field label="Quotation image or PDF">
                <Input
                  name="attachment"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                />
              </Field>
            </div>
            <div className="space-y-4">
              {lines.map((line, index) => (
                <section key={index} className="rounded-2xl border p-4">
                  <div className="mb-3 flex justify-between">
                    <h3 className="font-semibold">Item {index + 1}</h3>
                    {lines.length > 1 && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() =>
                          setLines(lines.filter((_, i) => i !== index))
                        }
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Tracked item">
                      <Select
                        value={line.item}
                        onValueChange={(value) =>
                          setLines(
                            lines.map((row, i) =>
                              i === index
                                ? {
                                    ...row,
                                    item: value,
                                    quantity: chosen(value)?.quantity ?? "1",
                                  }
                                : row,
                            ),
                          )
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select item" />
                        </SelectTrigger>
                        <SelectContent className="backdrop-blur-md">
                          {quotation?.items
                            .filter(
                              (line) =>
                                !items.some((item) => item.id === line.item),
                            )
                            .map((line) => (
                              <SelectItem key={line.item} value={line.item}>
                                {line.item_name}
                              </SelectItem>
                            ))}
                          {items.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                              {item.name} · {item.client_name} · {item.code}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Quantity">
                      <Input
                        value={line.quantity}
                        type="number"
                        min="0.0001"
                        step="0.0001"
                        onChange={(e) =>
                          setLines(
                            lines.map((row, i) =>
                              i === index
                                ? { ...row, quantity: e.target.value }
                                : row,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label="Unit price">
                      <Input
                        value={line.unit_price}
                        type="number"
                        min="0"
                        step="0.01"
                        onChange={(e) =>
                          setLines(
                            lines.map((row, i) =>
                              i === index
                                ? { ...row, unit_price: e.target.value }
                                : row,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label="Note">
                      <Input
                        value={line.note}
                        onChange={(e) =>
                          setLines(
                            lines.map((row, i) =>
                              i === index
                                ? { ...row, note: e.target.value }
                                : row,
                            ),
                          )
                        }
                      />
                    </Field>
                  </div>
                  <label className="mt-4 flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={line.tax_enabled}
                      onCheckedChange={(value) =>
                        setLines(
                          lines.map((row, i) =>
                            i === index
                              ? { ...row, tax_enabled: value === true }
                              : row,
                          ),
                        )
                      }
                    />{" "}
                    Add tax at 7.5%
                  </label>
                </section>
              ))}
            </div>
            <Button
              className="mt-4"
              type="button"
              variant="outline"
              onClick={() =>
                setLines([
                  ...lines,
                  {
                    item: "",
                    quantity: "1",
                    unit_price: "",
                    tax_enabled: false,
                    tax_rate: "7.5",
                    note: "",
                  },
                ])
              }
            >
              <Plus /> Add another item
            </Button>
            <Field label="General note">
              <Textarea name="notes" defaultValue={quotation?.notes} />
            </Field>
            <DialogFooter className="mt-5">
              <Button
                type="submit"
                disabled={
                  !supplier ||
                  lines.some((line) => !line.item || line.unit_price === "")
                }
              >
                Review
              </Button>
            </DialogFooter>
          </div>
        </form>
        {review && (
          <Review
            title="Review supplier quotation"
            onEdit={() => setReview(false)}
            onConfirm={() => formRef.current && submit(formRef.current)}
            pending={pending}
          >
            <p>
              {suppliers.find((x) => x.id === supplier)?.label} · {lines.length}{" "}
              item(s)
            </p>
            {lines.map((line) => (
              <p key={line.item}>
                {chosen(line.item)?.name}:{" "}
                {money(String(Number(line.quantity) * Number(line.unit_price)))}
              </p>
            ))}
          </Review>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ClientQuotationsWorkspace({
  quotations,
  clients,
  items,
  canCreate,
}: {
  quotations: ClientQuotation[];
  clients: Option[];
  items: RequestedItem[];
  canCreate: boolean;
}) {
  return (
    <WorkspaceHeader
      title="Client Quotations"
      description="Create, issue and communicate quotations for tracked client items."
      action={
        canCreate ? (
          <ClientQuotationForm clients={clients} items={items} />
        ) : null
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        {quotations.map((quote) => (
          <PendingLink
            key={quote.id}
            href={`/dashboard/procurement/quotations/${quote.reference}`}
            className="rounded-2xl border bg-card p-5 shadow-sm"
          >
            <div className="flex justify-between gap-4">
              <div>
                <h2 className="font-heading text-lg font-bold">
                  {quote.reference}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {quote.client_name} · expires {date(quote.expires_on)}
                </p>
              </div>
              <span className="h-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                {quote.status}
              </span>
            </div>
            <div className="my-4 space-y-2">
              {quote.items.map((line) => (
                <div
                  key={line.id}
                  className="flex justify-between rounded-xl bg-muted/50 p-3"
                >
                  <span>{line.item_name}</span>
                  <strong>{money(line.amount, quote.currency)}</strong>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <strong className="text-lg">
                {money(quote.totals.total, quote.currency)}
              </strong>
              <span className="text-sm font-medium text-primary">
                View quotation
              </span>
            </div>
          </PendingLink>
        ))}
      </div>
      {!quotations.length && (
        <Empty text="No client quotations have been created." />
      )}
    </WorkspaceHeader>
  );
}

export function ClientQuotationDetail({
  quotation,
  clients,
  items,
  canIssue,
  canCommunicate,
  canEdit,
  canRemove,
}: {
  quotation: ClientQuotation;
  clients: Option[];
  items: RequestedItem[];
  canIssue: boolean;
  canCommunicate: boolean;
  canEdit: boolean;
  canRemove: boolean;
}) {
  return (
    <main className="space-y-6 p-4 md:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <PendingLink
            href="/dashboard/procurement/quotations"
            className="text-sm font-medium text-primary hover:underline"
          >
            Back to client quotations
          </PendingLink>
          <h1 className="mt-2 font-heading text-3xl font-bold">
            {quotation.reference}
          </h1>
          <p className="text-muted-foreground">
            {quotation.client_name} · {quotation.status}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && ["DRAFT", "ISSUED"].includes(quotation.status) && (
            <ClientQuotationForm
              clients={clients}
              items={items}
              quotation={quotation}
            />
          )}
          {canIssue &&
            (quotation.status === "DRAFT" ||
              (quotation.status === "ISSUED" &&
                !quotation.document_available)) && (
              <IssueButton
                id={quotation.reference}
                label={
                  quotation.status === "ISSUED"
                    ? "Generate missing PDF"
                    : "Issue quotation"
                }
              />
            )}
          {canCommunicate && quotation.document_available && (
            <>
              <Button asChild variant="outline">
                <Link
                  prefetch={false}
                  download
                  href={`/api/procurement/client-quotations/${quotation.reference}/download`}
                >
                  <Download /> Download PDF
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link
                  prefetch={false}
                  href={`/api/procurement/client-quotations/${quotation.reference}/print`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Printer /> Print
                </Link>
              </Button>
              <QuotationEmail quotation={quotation} />
            </>
          )}
          {canRemove && quotation.document_available && (
            <RemoveQuotationDocument quotation={quotation} />
          )}
        </div>
      </header>
      <QuotationTemplate quotation={quotation} />
      <section className="rounded-2xl border bg-card p-5">
        <h2 className="font-heading text-xl font-semibold">
          Document revisions
        </h2>
        <div className="mt-4 space-y-3">
          {quotation.revisions.map((revision) => (
            <div
              key={revision.id}
              className="rounded-xl bg-muted/50 p-3 text-sm"
            >
              <p className="font-medium">
                Revision {revision.version} · {revision.document_filename}
              </p>
              <p className="text-muted-foreground">
                Issued by {revision.issued_by_name} ·{" "}
                {formatDateTime(revision.issued_at)}
              </p>
              {revision.removed_at && (
                <p className="text-destructive">
                  PDF removed by {revision.removed_by_name} ·{" "}
                  {formatDateTime(revision.removed_at)}
                </p>
              )}
            </div>
          ))}
          {!quotation.revisions.length && (
            <p className="text-sm text-muted-foreground">
              No issued revisions yet.
            </p>
          )}
        </div>
      </section>
      <section className="rounded-2xl border bg-card p-5">
        <h2 className="font-heading text-xl font-semibold">
          Document communication history
        </h2>
        <div className="mt-4 space-y-3">
          {quotation.communications.map((entry) => (
            <div key={entry.id} className="rounded-xl bg-muted/50 p-3 text-sm">
              <p className="font-medium">
                {entry.method === "PRINT"
                  ? "Opened for printing"
                  : entry.method === "EMAIL"
                    ? `Emailed to ${entry.destination}`
                    : "Downloaded as PDF"}
              </p>
              <p className="text-muted-foreground">
                {entry.created_by_name} · {formatDateTime(entry.created_at)}
              </p>
            </div>
          ))}
          {!quotation.communications.length && (
            <p className="text-sm text-muted-foreground">
              This issued document has not been downloaded, printed or emailed.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

function QuotationEmail({ quotation }: { quotation: ClientQuotation }) {
  const [open, setOpen] = useState(false);
  const [review, setReview] = useState<{
    destination: string;
    subject: string;
    message: string;
  } | null>(null);
  const [pending, start] = useTransition();
  const defaults = {
    destination: quotation.recipient_email,
    subject: `Quotation ${quotation.reference} — HolanSL`,
    message: `Dear ${quotation.client_name},\n\nPlease find attached quotation ${quotation.reference}.\n\nKind regards,\nHolanSL`,
  };
  function send() {
    if (!review) return;
    start(async () => {
      const result = await emailClientQuotation({
        id: quotation.reference,
        ...review,
        request_key: crypto.randomUUID(),
      });
      if (result.success) {
        toast.success(result.message);
        setOpen(false);
        setReview(null);
      } else toast.error(result.message);
    });
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Mail /> Email
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Email quotation</DialogTitle>
          <DialogDescription>
            {quotation.reference}.pdf will be attached.
          </DialogDescription>
        </DialogHeader>
        {review ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-muted/50 p-4 text-sm">
              <p>
                <strong>To:</strong> {review.destination}
              </p>
              <p>
                <strong>Subject:</strong> {review.subject}
              </p>
              <p className="mt-3 whitespace-pre-wrap">{review.message}</p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setReview(null)}>
                Edit
              </Button>
              <Button disabled={pending} aria-busy={pending} onClick={send}>
                {pending ? "Sending…" : "Confirm and send"}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              const values = new FormData(event.currentTarget);
              setReview({
                destination: String(values.get("destination")),
                subject: String(values.get("subject")),
                message: String(values.get("message")),
              });
            }}
          >
            <Field label="To">
              <Input
                name="destination"
                type="email"
                required
                defaultValue={defaults.destination}
              />
            </Field>
            <Field label="Subject">
              <Input name="subject" required defaultValue={defaults.subject} />
            </Field>
            <Field label="Message">
              <Textarea
                name="message"
                required
                rows={8}
                defaultValue={defaults.message}
              />
            </Field>
            <DialogFooter>
              <Button type="submit">Review email</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RemoveQuotationDocument({
  quotation,
}: {
  quotation: ClientQuotation;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive">
          <Trash2 /> Remove PDF
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove quotation PDF?</DialogTitle>
          <DialogDescription>
            The stored PDF for {quotation.reference} Revision{" "}
            {quotation.version} will be deleted. Its snapshot, pricing, revision
            history and tracker activities will remain.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={pending}
            aria-busy={pending}
            onClick={() =>
              start(async () => {
                const result = await removeClientQuotationDocument(
                  quotation.reference,
                );
                if (result.success) {
                  toast.success(result.message);
                  setOpen(false);
                } else toast.error(result.message);
              })
            }
          >
            {pending ? "Removing…" : "Confirm removal"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(new Date(value));
}

function ClientQuotationForm({
  clients,
  items,
  quotation,
}: {
  clients: Option[];
  items: RequestedItem[];
  quotation?: ClientQuotation;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [dialogContent, setDialogContent] = useState<HTMLDivElement | null>(
    null,
  );
  const [open, setOpen] = useState(false);
  const [review, setReview] = useState(false);
  const [pending, start] = useTransition();
  const [client, setClient] = useState(quotation?.client ?? "");
  const [tax, setTax] = useState(quotation?.tax_enabled ?? false);
  const [discountType, setDiscountType] = useState<
    "NONE" | "PERCENT" | "AMOUNT"
  >(quotation?.discount_type ?? "NONE");
  const [lines, setLines] = useState(
    quotation?.items.map((line) => ({
      item: line.item,
      description: line.description,
      quantity: line.quantity,
      unit_price: line.unit_price,
    })) ?? [{ item: "", description: "", quantity: "1", unit_price: "" }],
  );
  const eligible = [...items].sort(
    (a, b) => Number(b.client === client) - Number(a.client === client),
  );
  function submit(form: HTMLFormElement) {
    const data = Object.fromEntries(new FormData(form));
    start(async () => {
      const values = {
        ...data,
        client,
        tax_enabled: tax,
        tax_rate: 7.5,
        discount_type: discountType,
        discount_value: discountType === "NONE" ? 0 : data.discount_value,
        items: lines,
      };
      const result = quotation
        ? await editClientQuotation({ reference: quotation.reference, values })
        : await createClientQuotation(values);
      if (result.success) {
        setReview(false);
        setOpen(false);
        toast.success(result.message);
      } else toast.error(result.message);
    });
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) setReview(false);
      }}
    >
      <DialogTrigger asChild>
        <Button variant={quotation ? "outline" : "default"}>
          {quotation ? <Pencil /> : <Plus />}{" "}
          {quotation
            ? quotation.status === "ISSUED"
              ? "Revise quotation"
              : "Edit quotation"
            : "Create quotation"}
        </Button>
      </DialogTrigger>
      <DialogContent
        ref={setDialogContent}
        className="max-h-[90vh] max-w-4xl overflow-y-auto backdrop-blur-md"
      >
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            const values = new FormData(e.currentTarget);
            if (!values.get("expires_on")) {
              toast.error("Choose an expiry date.");
              return;
            }
            if (
              String(values.get("expires_on")) <
              String(values.get("quotation_date"))
            ) {
              toast.error("Expiry cannot be before the quotation date.");
              return;
            }
            setReview(true);
          }}
        >
          <div hidden={review}>
            {!review && (
              <DialogHeader>
                <DialogTitle>
                  {quotation
                    ? quotation.status === "ISSUED"
                      ? "Revise client quotation"
                      : "Edit client quotation"
                    : "Create client quotation"}
                </DialogTitle>
                <DialogDescription>
                  Add one or more tracked items to this quotation.
                </DialogDescription>
              </DialogHeader>
            )}
            <div className="grid gap-4 py-5 md:grid-cols-2">
              <Field label="Client">
                <Select
                  value={client}
                  onValueChange={(value) => {
                    setClient(value);
                    if (!quotation)
                      setLines([
                        {
                          item: "",
                          description: "",
                          quantity: "1",
                          unit_price: "",
                        },
                      ]);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select client" />
                  </SelectTrigger>
                  <SelectContent className="backdrop-blur-md">
                    {clients.map((x) => (
                      <SelectItem key={x.id} value={x.id}>
                        {x.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Quotation date">
                <QuotationDateField
                  name="quotation_date"
                  today
                  initial={quotation?.quotation_date}
                />
              </Field>
              <Field label="Expiry date">
                <QuotationDateField
                  name="expires_on"
                  required
                  initial={quotation?.expires_on}
                />
              </Field>
              <Field label="Recipient email">
                <Input
                  name="recipient_email"
                  type="email"
                  defaultValue={quotation?.recipient_email}
                />
              </Field>
            </div>
            {lines.map((line, index) => (
              <section key={index} className="mb-4 rounded-2xl border p-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Tracked item">
                    <QuotationItemPicker
                      dialogContent={dialogContent}
                      value={line.item}
                      items={eligible}
                      onSelect={(value) => {
                        const item = items.find((x) => x.id === value);
                        setLines(
                          lines.map((row, i) =>
                            i === index
                              ? {
                                  ...row,
                                  item: value,
                                  description: item?.name || "",
                                  quantity: item?.quantity || "1",
                                }
                              : row,
                          ),
                        );
                      }}
                    />
                  </Field>
                  <Field label="Custom item name on quote (optional)">
                    <Input
                      value={line.description}
                      onChange={(e) =>
                        setLines(
                          lines.map((row, i) =>
                            i === index
                              ? { ...row, description: e.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                  </Field>
                  <Field label="Quantity">
                    <Input
                      type="number"
                      value={line.quantity}
                      onChange={(e) =>
                        setLines(
                          lines.map((row, i) =>
                            i === index
                              ? { ...row, quantity: e.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                  </Field>
                  <Field label="Unit price">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={line.unit_price}
                      onChange={(e) =>
                        setLines(
                          lines.map((row, i) =>
                            i === index
                              ? { ...row, unit_price: e.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                  </Field>
                </div>
              </section>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setLines([
                  ...lines,
                  { item: "", description: "", quantity: "1", unit_price: "" },
                ])
              }
            >
              <Plus /> Add item
            </Button>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={tax}
                  onCheckedChange={(v) => setTax(v === true)}
                />{" "}
                Add tax (7.5%)
              </label>
              <Field label="Discount">
                <div className="flex gap-2">
                  <Select
                    value={discountType}
                    onValueChange={(v: "NONE" | "PERCENT" | "AMOUNT") =>
                      setDiscountType(v)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="backdrop-blur-md">
                      <SelectItem value="NONE">No discount</SelectItem>
                      <SelectItem value="PERCENT">Percentage</SelectItem>
                      <SelectItem value="AMOUNT">Amount</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    name="discount_value"
                    type="number"
                    defaultValue={quotation?.discount_value ?? "0"}
                    disabled={discountType === "NONE"}
                  />
                </div>
              </Field>
              <Field label="Notes">
                <Textarea name="notes" defaultValue={quotation?.notes} />
              </Field>
              <Field label="Terms">
                <Textarea name="terms" defaultValue={quotation?.terms} />
              </Field>
            </div>
            <input type="hidden" name="currency" value="NGN" />
            <DialogFooter className="mt-5">
              <Button
                type="submit"
                disabled={
                  !client ||
                  lines.some(
                    (x) => !x.item || !x.description || x.unit_price === "",
                  )
                }
              >
                Review
              </Button>
            </DialogFooter>
          </div>
        </form>
        {review && (
          <Review
            title="Review client quotation"
            onEdit={() => setReview(false)}
            onConfirm={() => formRef.current && submit(formRef.current)}
            pending={pending}
          >
            <p>
              {clients.find((x) => x.id === client)?.label} · {lines.length}{" "}
              item(s)
            </p>
            {lines.map((line) => (
              <p key={line.item}>
                {items.find((x) => x.id === line.item)?.name}:{" "}
                {money(String(Number(line.quantity) * Number(line.unit_price)))}
              </p>
            ))}
          </Review>
        )}
      </DialogContent>
    </Dialog>
  );
}

function IssueButton({
  id,
  label = "Issue quotation",
}: {
  id: string;
  label?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      disabled={pending}
      aria-busy={pending}
      onClick={() =>
        start(async () => {
          const result = await issueClientQuotation(id);
          if (!result.success) alert(result.message);
        })
      }
    >
      {pending ? "Working…" : label}
    </Button>
  );
}
function WorkspaceHeader({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="space-y-6 p-4 md:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">
            Procurement · Sourcing & Quotations
          </p>
          <h1 className="font-heading text-3xl font-bold">{title}</h1>
          <p className="mt-2 text-muted-foreground">{description}</p>
        </div>
        {action}
      </header>
      {children}
    </main>
  );
}
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed p-12 text-center text-muted-foreground">
      {text}
    </div>
  );
}
function Review({
  title,
  children,
  onEdit,
  onConfirm,
  pending,
}: {
  title: string;
  children: React.ReactNode;
  onEdit: () => void;
  onConfirm: () => void;
  pending: boolean;
}) {
  return (
    <section className="space-y-6" aria-label={title}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          Confirm the details before saving.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4 rounded-xl border bg-muted/60 p-5 text-sm [&>p]:break-words">
        {children}
      </div>
      <DialogFooter className="gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onEdit}
        >
          Edit
        </Button>
        <Button
          type="button"
          disabled={pending}
          aria-busy={pending}
          onClick={onConfirm}
        >
          {pending ? "Saving…" : "Confirm and save"}
        </Button>
      </DialogFooter>
    </section>
  );
}

function QuotationDateField({
  name,
  today = false,
  required = false,
  initial,
}: {
  name: string;
  today?: boolean;
  required?: boolean;
  initial?: string;
}) {
  const [selected, setSelected] = useState<Date | undefined>(() =>
    initial ? new Date(`${initial}T00:00:00`) : today ? new Date() : undefined,
  );
  const [open, setOpen] = useState(false);
  return (
    <>
      <input
        name={name}
        type="hidden"
        value={selected ? format(selected, "yyyy-MM-dd") : ""}
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            aria-label={
              name === "quotation_date" ? "Quotation date" : "Expiry date"
            }
            className="w-full justify-start"
          >
            {selected ? format(selected, "PPP") : "Choose date"}
            {required && " *"}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[var(--radix-popover-trigger-width)] p-0"
          align="start"
        >
          <Calendar
            mode="single"
            className="w-full"
            required={today || required}
            selected={selected}
            onSelect={(value: Date | undefined) => {
              setSelected(value);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </>
  );
}

function QuotationItemPicker({
  dialogContent,
  value,
  items,
  onSelect,
}: {
  dialogContent: HTMLDivElement | null;
  value: string;
  items: RequestedItem[];
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selected = items.find((item) => item.id === value);
  const filtered = items.filter((item) =>
    `${item.name} ${item.code} ${item.description}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-auto w-full justify-start whitespace-normal text-left"
          aria-label="Select tracked item"
        >
          {selected
            ? `${selected.name} · ${selected.code}`
            : "Search and select item"}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        portalContainer={dialogContent}
        collisionBoundary={dialogContent}
        collisionPadding={8}
        className="flex max-h-[var(--radix-popover-content-available-height)] w-[min(28rem,85vw)] flex-col p-2"
        align="start"
      >
        <Input
          className="shrink-0"
          aria-label="Search tracked items"
          placeholder="Search by name, code or description"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className="mt-2 max-h-64 min-h-0 overflow-y-auto overscroll-contain">
          {filtered.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant={item.id === value ? "secondary" : "ghost"}
              className="h-auto w-full justify-start whitespace-normal text-left"
              onClick={() => {
                onSelect(item.id);
                setOpen(false);
                setSearch("");
              }}
            >
              {item.name} · {item.client_name} · {item.code}
            </Button>
          ))}
          {!filtered.length && (
            <p className="p-2 text-sm text-muted-foreground">
              No matching items.
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
