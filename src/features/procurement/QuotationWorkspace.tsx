"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { PendingLink } from "@/components/ui/pending-link";
import { format } from "date-fns";
import { toast } from "sonner";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Expand,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  createClientQuotation,
  createSupplierQuote,
  editSupplierQuote,
  editClientQuotation,
  emailClientQuotation,
  issueClientQuotation,
  removeClientQuotationDocument,
  removeSupplierQuoteItemImage,
} from "./actions";
import { TrackedItemPicker } from "./TrackedItemPicker";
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
            className="relative rounded-2xl border bg-card p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md"
          >
            <PendingLink
              href={`/dashboard/procurement/supplier-quotations/${quote.id}`}
              className="absolute inset-0 rounded-2xl"
              aria-label={`View supplier quotation from ${quote.supplier_name}`}
            />
            <div className="pointer-events-none flex items-start justify-between gap-4">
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
            <div className="pointer-events-none mt-4 space-y-2">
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
            <div className="pointer-events-none mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <span>Recorded by {quote.created_by_name}</span>
              <div className="pointer-events-auto relative z-10 flex items-center gap-2">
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

export function SupplierQuoteDetail({
  quote,
  suppliers,
  items,
  canEdit,
  canDownloadImages,
  canPreviewImages,
  canDeleteImages,
}: {
  quote: SupplierQuote;
  suppliers: Option[];
  items: RequestedItem[];
  canEdit: boolean;
  canDownloadImages: boolean;
  canPreviewImages: boolean;
  canDeleteImages: boolean;
}) {
  const images = quote.items.flatMap((line) =>
    line.images.map((image) => ({ ...image, itemName: line.item_name })),
  );
  return (
    <main className="space-y-6 p-4 md:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <PendingLink
            href="/dashboard/procurement/supplier-quotations"
            className="inline-flex items-center gap-2 text-sm font-medium text-primary"
          >
            <ArrowLeft className="size-4" /> Back to supplier quotes
          </PendingLink>
          <h1 className="mt-3 font-heading text-3xl font-bold">
            {quote.supplier_reference || "Supplier quotation"}
          </h1>
          <p className="text-muted-foreground">{quote.supplier_name}</p>
        </div>
        {canEdit && (
          <SupplierQuoteForm
            suppliers={suppliers}
            items={items}
            quotation={quote}
          />
        )}
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(18rem,35%)_1fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 className="font-heading text-xl font-semibold">
              Quotation information
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <Detail label="Supplier" value={quote.supplier_name} />
              <Detail
                label="Supplier reference"
                value={quote.supplier_reference || "Not provided"}
              />
              <Detail
                label="Quotation date"
                value={date(quote.quotation_date)}
              />
              <Detail label="Expires" value={date(quote.expires_on)} />
              <Detail label="Currency" value={quote.currency} />
              <Detail
                label="Received through"
                value={
                  quote.received_via === "CUSTOM"
                    ? quote.received_via_custom
                    : quote.received_via.replaceAll("_", " ")
                }
              />
              <Detail label="Recorded by" value={quote.created_by_name} />
              <Detail
                label="Recorded"
                value={formatDateTime(quote.created_at)}
              />
              <Detail
                label="Last updated"
                value={formatDateTime(quote.updated_at)}
              />
            </dl>
            {quote.supplier_contacts.length > 0 && (
              <div className="mt-5 border-t pt-4">
                <h3 className="font-medium">Supplier contacts</h3>
                <div className="mt-2 space-y-2 text-sm">
                  {quote.supplier_contacts.map((contact) => (
                    <p
                      key={contact.id}
                      className="break-words text-muted-foreground"
                    >
                      <span className="font-medium text-foreground">
                        {contact.label ||
                          contact.method_type.replaceAll("_", " ")}
                        {contact.is_primary ? " · Primary" : ""}:
                      </span>{" "}
                      {contact.value}
                    </p>
                  ))}
                </div>
              </div>
            )}
            {quote.notes && (
              <div className="mt-5 border-t pt-4 text-sm">
                <h3 className="font-medium">Notes</h3>
                <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                  {quote.notes}
                </p>
              </div>
            )}
            <div className="mt-5 space-y-3 border-t pt-4">
              <h3 className="font-medium">Quoted items</h3>
              {quote.items.map((line) => (
                <div
                  key={line.id}
                  className="rounded-xl bg-muted/50 p-3 text-sm"
                >
                  <div className="flex justify-between gap-3">
                    <span className="font-medium">{line.item_name}</span>
                    <strong>{money(line.total, quote.currency)}</strong>
                  </div>
                  <p className="text-muted-foreground">
                    {formatQuantity(line.quantity, line.unit)} at{" "}
                    {money(line.unit_price, quote.currency)} each
                  </p>
                </div>
              ))}
            </div>
          </section>
          <SupplierImageCarousel
            quoteId={quote.id}
            images={images}
            canDownload={canDownloadImages}
            canPreview={canPreviewImages}
            canDelete={canDeleteImages}
          />
        </div>
        <SupplierDocumentCard quote={quote} />
      </div>
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-words font-medium">{value}</dd>
    </div>
  );
}

function SupplierDocumentCard({ quote }: { quote: SupplierQuote }) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const preview = `/api/procurement/supplier-quotes/${quote.id}/attachment-preview`;
  if (!quote.has_attachment)
    return (
      <section className="flex min-h-96 items-center justify-center rounded-2xl border bg-card p-8 text-center text-muted-foreground">
        No quotation document was uploaded.
      </section>
    );
  const pdf = quote.attachment_mime_type === "application/pdf";
  const media = (large = false) => (
    <div className={`relative w-full ${large ? "h-[78vh]" : "h-[70vh]"}`}>
      {!loaded && <Skeleton className="absolute inset-0" />}
      {pdf ? (
        <iframe
          src={preview}
          title={quote.attachment_filename}
          className="size-full rounded-xl border-0"
          onLoad={() => setLoaded(true)}
        />
      ) : (
        // The protected route returns the original private document bytes.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={preview}
          alt={quote.attachment_filename}
          className="size-full object-contain"
          onLoad={() => setLoaded(true)}
        />
      )}
    </div>
  );
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-sm md:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-heading text-xl font-semibold">
            Supplier document
          </h2>
          <p className="truncate text-sm text-muted-foreground">
            {quote.attachment_filename}
          </p>
        </div>
        <Button asChild size="icon" variant="outline">
          <Link
            href={`/api/procurement/supplier-quotes/${quote.id}/attachment`}
            download
            aria-label="Download supplier quotation document"
          >
            <Download />
          </Link>
        </Button>
      </div>
      <Button
        type="button"
        variant="ghost"
        className="group relative block h-auto w-full cursor-zoom-in overflow-hidden rounded-xl bg-muted/30 p-0"
        onClick={() => setOpen(true)}
      >
        {media()}
        <span className="absolute bottom-4 right-4 rounded-full bg-background/90 p-3 shadow">
          <Expand className="size-5" />
        </span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="h-[94vh] max-w-[96vw] p-4 md:p-6">
          <DialogHeader>
            <DialogTitle>{quote.attachment_filename}</DialogTitle>
          </DialogHeader>
          {media(true)}
        </DialogContent>
      </Dialog>
    </section>
  );
}

type DetailImage = SupplierQuote["items"][number]["images"][number] & {
  itemName: string;
};

function SupplierImageCarousel({
  quoteId,
  images,
  canDownload,
  canPreview,
  canDelete,
}: {
  quoteId: string;
  images: DetailImage[];
  canDownload: boolean;
  canPreview: boolean;
  canDelete: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [pending, start] = useTransition();
  if (!images.length)
    return (
      <section className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">
        <h2 className="font-heading text-xl font-semibold text-foreground">
          Supplier item images
        </h2>
        <p className="mt-3">No supplier item images were uploaded.</p>
      </section>
    );
  if (!canPreview)
    return (
      <section className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">
        <h2 className="font-heading text-xl font-semibold text-foreground">
          Supplier item images
        </h2>
        <p className="mt-3">
          You do not have permission to preview these images.
        </p>
      </section>
    );
  const image = images[Math.min(index, images.length - 1)];
  const src = `/api/procurement/supplier-quote-item-images/${image.id}/preview`;
  const picture = (large = false) => (
    <div className={`relative w-full ${large ? "h-[76vh]" : "aspect-[4/3]"}`}>
      {!loaded && <Skeleton className="absolute inset-0" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={image.caption || `${image.itemName} from supplier`}
        className="size-full object-contain"
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
  const move = (next: number) => {
    setLoaded(false);
    setIndex((next + images.length) % images.length);
  };
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-semibold">
            Supplier item images
          </h2>
          <p className="text-sm text-muted-foreground">
            {image.itemName} · {index + 1} of {images.length}
          </p>
        </div>
        <div className="flex gap-2">
          {canDownload && (
            <Button asChild size="icon" variant="outline">
              <Link
                href={`/api/procurement/supplier-quote-item-images/${image.id}/download`}
                download
                aria-label="Download supplier item image"
              >
                <Download />
              </Link>
            </Button>
          )}
          {canDelete && (
            <Button
              size="icon"
              variant="destructive"
              disabled={pending}
              aria-label="Remove supplier item image"
              onClick={() =>
                start(async () => {
                  const result = await removeSupplierQuoteItemImage(
                    quoteId,
                    image.id,
                  );
                  if (result.success) toast.success(result.message);
                  else toast.error(result.message);
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
            </Button>
          )}
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        className="mt-4 block h-auto w-full cursor-zoom-in overflow-hidden rounded-xl bg-muted/30 p-0"
        onClick={() => setOpen(true)}
      >
        {picture()}
      </Button>
      <div className="mt-3 flex items-center gap-2">
        <Button size="icon" variant="outline" onClick={() => move(index - 1)}>
          <ChevronLeft />
        </Button>
        <div className="flex flex-1 gap-2 overflow-x-auto py-1">
          {images.map((row, rowIndex) => (
            <Button
              key={row.id}
              type="button"
              variant={rowIndex === index ? "default" : "outline"}
              className="h-auto shrink-0 px-3 py-2"
              onClick={() => move(rowIndex)}
            >
              {rowIndex + 1}
            </Button>
          ))}
        </div>
        <Button size="icon" variant="outline" onClick={() => move(index + 1)}>
          <ChevronRight />
        </Button>
      </div>
      <p className="mt-3 text-sm font-medium">
        {image.caption || image.filename}
      </p>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="h-[94vh] max-w-[96vw] p-4 md:p-6">
          <DialogHeader>
            <DialogTitle>{image.itemName}</DialogTitle>
            <DialogDescription>
              {image.caption || image.filename}
            </DialogDescription>
          </DialogHeader>
          {picture(true)}
        </DialogContent>
      </Dialog>
    </section>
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
  const [lineImages, setLineImages] = useState<Record<string, File[]>>({});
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
                    <Field label="Item images from supplier">
                      <Input
                        name={`item_images.${line.item}`}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        disabled={!line.item}
                        onChange={(event) => {
                          const files = Array.from(event.target.files ?? []);
                          const existing =
                            quotation?.items.find(
                              (row) => row.item === line.item,
                            )?.images.length ?? 0;
                          if (existing + files.length > 5) {
                            event.target.value = "";
                            toast.error(
                              "Each quoted item can have at most 5 images.",
                            );
                            return;
                          }
                          if (
                            files.some((file) => file.size > 5 * 1024 * 1024)
                          ) {
                            event.target.value = "";
                            toast.error(
                              "Each supplier item image must be 5 MB or smaller.",
                            );
                            return;
                          }
                          setLineImages((current) => ({
                            ...current,
                            [line.item]: files,
                          }));
                        }}
                      />
                      <Input
                        name={`item_image_caption.${line.item}`}
                        placeholder="Optional image caption"
                        disabled={!line.item}
                      />
                      {!!line.item &&
                        quotation?.items
                          .find((row) => row.item === line.item)
                          ?.images.map((image) => (
                            <div
                              key={image.id}
                              className="flex items-center gap-2 rounded-lg bg-muted/50 p-2 text-xs"
                            >
                              <LocalImagePreview
                                src={`/api/procurement/supplier-quote-item-images/${image.id}/preview`}
                                alt={image.caption || image.filename}
                              />
                              <span className="truncate">{image.filename}</span>
                            </div>
                          ))}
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
              <div key={line.item} className="space-y-2 rounded-xl border p-3">
                <p>
                  {chosen(line.item)?.name}:{" "}
                  {money(
                    String(Number(line.quantity) * Number(line.unit_price)),
                  )}
                </p>
                {!!lineImages[line.item]?.length && (
                  <div className="flex gap-2 overflow-x-auto">
                    {lineImages[line.item].map((file) => (
                      <LocalFilePreview
                        key={`${file.name}-${file.size}`}
                        file={file}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </Review>
        )}
      </DialogContent>
    </Dialog>
  );
}

function LocalImagePreview({ src, alt }: { src: string; alt: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className="size-12 rounded-md object-cover" />
  );
}

function LocalFilePreview({ file }: { file: File }) {
  const [src] = useState(() => URL.createObjectURL(file));
  useEffect(() => {
    return () => URL.revokeObjectURL(src);
  }, [src]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={file.name}
      className="size-20 shrink-0 rounded-lg object-cover"
    />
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
                    <TrackedItemPicker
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
