"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";

import { Download, Expand, Mail, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  changePurchaseItemStatus,
  changePurchaseOrderStatus,
  createPurchaseOrder,
  createPurchasingRecord,
  emailWaybill,
} from "./actions";
import { formatDate } from "./format";
import { TrackedItemPicker } from "./TrackedItemPicker";
import type {
  ItemVerdict,
  Option,
  Purchase,
  PurchaseOrder,
  RequestedItem,
  Waybill,
} from "./types";

type Mode = "purchase-orders" | "purchases" | "waybills" | "item-verdicts";
type RecordRow = PurchaseOrder | Purchase | Waybill | ItemVerdict;
type Props = {
  mode: Mode;
  records: RecordRow[];
  clients: Option[];
  parties: Option[];
  items: RequestedItem[];
  waybills: Waybill[];
  purchaseOrders: PurchaseOrder[];
  currentUserId: string;
  canCreate: boolean;
  canChangePoStatus: boolean;
  canChangePurchaseItemStatus: boolean;
};

const titles: Record<Mode, { title: string; description: string }> = {
  "purchase-orders": {
    title: "Purchase Orders",
    description:
      "Record client purchase orders and follow urgency and fulfilment status.",
  },
  purchases: {
    title: "Purchases",
    description:
      "Record what was bought, the source, quantity, price and logistics.",
  },
  waybills: {
    title: "Waybills",
    description:
      "Generate and permanently record item quantities released for delivery.",
  },
  "item-verdicts": {
    title: "Item Verdicts",
    description:
      "Record accepted, rejected, returned and disposed quantities against a waybill.",
  },
};

export function PurchasingWorkspace(props: Props) {
  const copy = titles[props.mode];
  return (
    <main className="space-y-6 p-4 md:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">
            Procurement · Purchasing
          </p>
          <h1 className="font-heading text-3xl font-bold">{copy.title}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            {copy.description}
          </p>
        </div>
        {props.canCreate && <CreateRecordDialog {...props} />}
      </header>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {props.records.map((record) => (
          <RecordCard
            key={record.id}
            mode={props.mode}
            record={record}
            canChangePurchaseItemStatus={props.canChangePurchaseItemStatus}
          />
        ))}
      </div>
      {!props.records.length && (
        <div className="rounded-2xl border border-dashed p-12 text-center text-muted-foreground">
          No {copy.title.toLowerCase()} have been recorded.
        </div>
      )}
    </main>
  );
}

export function PurchaseOrderDetail({
  order,
  canChangeStatus,
  canPreviewDocument,
}: {
  order: PurchaseOrder;
  canChangeStatus: boolean;
  canPreviewDocument: boolean;
}) {
  return (
    <main className="space-y-6 p-4 md:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/dashboard/procurement/purchasing/purchase-orders"
            className="text-sm font-medium text-primary hover:underline"
          >
            Back to purchase orders
          </Link>
          <h1 className="mt-2 font-heading text-3xl font-bold">
            {order.reference}
          </h1>
          <p className="text-muted-foreground">
            {order.client_name} · {order.status.replaceAll("_", " ")}
          </p>
        </div>
        {canChangeStatus && <PoStatusDialog order={order} />}
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(18rem,35%)_1fr]">
        <section className="space-y-5 rounded-2xl border bg-card p-5 shadow-sm">
          <div>
            <h2 className="font-heading text-xl font-semibold">
              Purchase order information
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <Detail label="Client" value={order.client_name} />
              <Detail label="Client reference" value={order.client_reference} />
              <Detail
                label="Status"
                value={order.status.replaceAll("_", " ")}
              />
              <Detail label="Urgency" value={order.urgency} />
              <Detail label="Currency" value={order.currency} />
              <Detail
                label="Received"
                value={formatDate(order.received_at, true)}
              />
              <Detail label="Recorded by" value={order.created_by_name} />
            </dl>
          </div>
          {order.notes && (
            <div className="border-t pt-4 text-sm">
              <h3 className="font-medium">Notes</h3>
              <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                {order.notes}
              </p>
            </div>
          )}
          <div className="border-t pt-4">
            <h3 className="font-medium">Ordered items</h3>
            <div className="mt-3 space-y-2 text-sm">
              {order.items.map((line) => (
                <div key={line.id} className="rounded-xl bg-muted/50 p-3">
                  <div className="flex justify-between gap-3">
                    <span className="font-medium">{line.item_name}</span>
                    {line.unit_price && (
                      <strong>
                        {Number(line.unit_price).toLocaleString("en-NG", {
                          style: "currency",
                          currency: order.currency,
                        })}
                      </strong>
                    )}
                  </div>
                  <p className="text-muted-foreground">
                    {Number(line.quantity).toLocaleString("en-NG")} {line.unit}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <PurchaseOrderDocumentCard
          order={order}
          canPreview={canPreviewDocument}
        />
      </div>
    </main>
  );
}

export function WaybillDetail({
  waybill,
  canCommunicate,
}: {
  waybill: Waybill;
  canCommunicate: boolean;
}) {
  return (
    <main className="space-y-6 p-4 md:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/dashboard/procurement/purchasing/waybills"
            className="text-sm font-medium text-primary hover:underline"
          >
            Back to waybills
          </Link>
          <h1 className="mt-2 font-heading text-3xl font-bold">
            {waybill.reference}
          </h1>
          <p className="text-muted-foreground">
            {waybill.client_name} · {formatDate(waybill.waybill_date)}
          </p>
        </div>
        {canCommunicate && <WaybillEmailDialog waybill={waybill} />}
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(18rem,35%)_1fr]">
        <section className="space-y-5 rounded-2xl border bg-card p-5 shadow-sm">
          <div>
            <h2 className="font-heading text-xl font-semibold">
              Waybill information
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <Detail label="Client" value={waybill.client_name} />
              <Detail label="Delivered to" value={waybill.delivered_to} />
              <Detail
                label="Delivery address"
                value={waybill.delivery_address}
              />
              <Detail
                label="Delivery personnel"
                value={waybill.delivery_personnel}
              />
              <Detail
                label="Logistics"
                value={waybill.logistics_method || "Not set"}
              />
              <Detail label="Driver" value={waybill.driver_name || "Not set"} />
              <Detail
                label="Vehicle"
                value={waybill.vehicle_details || "Not set"}
              />
              <Detail
                label="Signatory"
                value={waybill.signatory_name || "Not set"}
              />
              <Detail label="Recorded by" value={waybill.created_by_name} />
            </dl>
          </div>
          {waybill.notes && (
            <div className="border-t pt-4 text-sm">
              <h3 className="font-medium">Notes</h3>
              <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                {waybill.notes}
              </p>
            </div>
          )}
          <div className="border-t pt-4">
            <h3 className="font-medium">Waybill items</h3>
            <div className="mt-3 space-y-2 text-sm">
              {waybill.items.map((line) => (
                <div key={line.id} className="rounded-xl bg-muted/50 p-3">
                  <p className="font-medium">{line.item_name}</p>
                  <p className="text-muted-foreground">
                    {Number(line.quantity).toLocaleString("en-NG")} {line.unit}
                  </p>
                  {line.description && (
                    <p className="mt-1 text-muted-foreground">
                      {line.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
        <WaybillDocumentCard
          waybill={waybill}
          canCommunicate={canCommunicate}
        />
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

function PurchaseOrderDocumentCard({
  order,
  canPreview,
}: {
  order: PurchaseOrder;
  canPreview: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (!order.has_attachment)
    return (
      <section className="flex min-h-96 items-center justify-center rounded-2xl border bg-card p-8 text-center text-muted-foreground">
        No Purchase Order document was uploaded.
      </section>
    );
  if (!canPreview)
    return (
      <section className="rounded-2xl border bg-card p-8 text-center text-muted-foreground">
        You do not have permission to preview this Purchase Order document.
      </section>
    );
  const preview = `/api/procurement/purchase-orders/${order.id}/attachment-preview`;
  const pdf = order.attachment_mime_type === "application/pdf";
  const media = (large = false) => (
    <div className={`relative w-full ${large ? "h-[78vh]" : "h-[70vh]"}`}>
      {!loaded && (
        <div className="absolute inset-0 animate-pulse rounded-md bg-primary/10" />
      )}
      {pdf ? (
        <iframe
          src={preview}
          title={order.attachment_filename}
          className="size-full rounded-xl border-0"
          onLoad={() => setLoaded(true)}
        />
      ) : (
        // The protected route returns the original private document bytes.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={preview}
          alt={order.attachment_filename}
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
          <h2 className="font-heading text-xl font-semibold">PO document</h2>
          <p className="truncate text-sm text-muted-foreground">
            {order.attachment_filename}
          </p>
        </div>
        <Button asChild size="icon" variant="outline">
          <Link
            href={`/api/procurement/purchase-orders/${order.id}/attachment`}
            download
            aria-label="Download Purchase Order document"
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
            <DialogTitle>{order.attachment_filename}</DialogTitle>
          </DialogHeader>
          {media(true)}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function WaybillDocumentCard({
  waybill,
  canCommunicate,
}: {
  waybill: Waybill;
  canCommunicate: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  if (!waybill.document_available)
    return (
      <section className="flex min-h-96 items-center justify-center rounded-2xl border bg-card p-8 text-center text-muted-foreground">
        Waybill document is not available.
      </section>
    );
  const print = `/api/procurement/waybills/${waybill.reference}/print`;
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-sm md:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-semibold">
            Waybill document
          </h2>
          <p className="text-sm text-muted-foreground">
            Generated document preview
          </p>
        </div>
        {canCommunicate && (
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link
                href={`/api/procurement/waybills/${waybill.reference}/download`}
                download
              >
                <Download /> Download
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={print} target="_blank" rel="noopener noreferrer">
                <Printer /> Print
              </Link>
            </Button>
          </div>
        )}
      </div>
      <div className="relative h-[70vh] w-full">
        {!loaded && (
          <div className="absolute inset-0 animate-pulse rounded-md bg-primary/10" />
        )}
        <iframe
          src={print}
          title={`${waybill.reference} document`}
          className="size-full rounded-xl border"
          onLoad={() => setLoaded(true)}
        />
      </div>
    </section>
  );
}

function WaybillEmailDialog({ waybill }: { waybill: Waybill }) {
  const [open, setOpen] = useState(false);
  const [destination, setDestination] = useState("");
  const [subject, setSubject] = useState(
    `Waybill ${waybill.reference} — HolanSL`,
  );
  const [message, setMessage] = useState(
    `Dear ${waybill.client_name},\n\nPlease find attached waybill ${waybill.reference}.\n\nKind regards,\nHolanSL`,
  );
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Mail /> Email
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Email waybill</DialogTitle>
          <DialogDescription>
            {waybill.reference}.pdf will be attached.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field
            label="Recipient email"
            value={destination}
            setValue={setDestination}
            type="email"
          />
          <Field label="Subject" value={subject} setValue={setSubject} />
          <div className="space-y-2">
            <Label>Message</Label>
            <Textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={pending || !destination || !subject || !message}
            aria-busy={pending}
            onClick={() =>
              start(async () => {
                const result = await emailWaybill({
                  id: waybill.reference,
                  destination,
                  subject,
                  message,
                  request_key: crypto.randomUUID(),
                });
                if (result.success) {
                  toast.success(result.message);
                  setOpen(false);
                } else toast.error(result.message);
              })
            }
          >
            {pending ? "Sending…" : "Send waybill"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RecordCard({
  mode,
  record,
  canChangePurchaseItemStatus,
}: {
  mode: Mode;
  record: RecordRow;
  canChangePurchaseItemStatus: boolean;
}) {
  if (mode === "purchase-orders") {
    const row = record as PurchaseOrder;
    return (
      <Card className="p-0">
        <Link
          className="flex flex-1 flex-col gap-3 rounded-xl py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          href={`/dashboard/procurement/purchasing/purchase-orders/${row.id}`}
        >
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <CardTitle>{row.reference}</CardTitle>
              <Badge text={row.status.replaceAll("_", " ")} />
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="font-medium">{row.client_name}</p>
            <p>Client ref: {row.client_reference}</p>
            <p>
              {row.items.length} item{row.items.length === 1 ? "" : "s"} ·{" "}
              {row.urgency}
            </p>
            <p className="text-muted-foreground">
              Received {formatDate(row.received_at, true)} by{" "}
              {row.created_by_name}
            </p>
            <p className="font-medium text-primary">Open purchase order</p>
          </CardContent>
        </Link>
      </Card>
    );
  }
  if (mode === "purchases") {
    const row = record as Purchase;
    return (
      <Card>
        <CardHeader>
          <CardTitle>{row.purchased_from_name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            {row.items.length} purchased item{row.items.length === 1 ? "" : "s"}
          </p>
          <div className="space-y-2">
            {row.items.map((line) => (
              <div
                key={line.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2"
              >
                <span>
                  {line.item_name} ·{" "}
                  {Number(line.quantity).toLocaleString("en-NG")} {line.unit}
                </span>
                <div className="flex items-center gap-2">
                  <Badge text={line.status} />
                  {canChangePurchaseItemStatus && (
                    <PurchaseItemStatusDialog purchase={row.id} line={line} />
                  )}
                </div>
              </div>
            ))}
          </div>
          <p>
            {row.purchase_order_reference
              ? `PO ${row.purchase_order_reference}`
              : "No linked PO"}
          </p>
          <p>
            {row.logistics_method.replaceAll("_", " ") ||
              "Logistics not recorded"}
          </p>
          <p className="text-muted-foreground">
            {formatDate(row.purchased_at, true)} · {row.created_by_name}
          </p>
        </CardContent>
      </Card>
    );
  }
  if (mode === "waybills") {
    const row = record as Waybill;
    return (
      <Card className="p-0">
        <Link
          className="flex flex-1 flex-col gap-3 rounded-xl py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          href={`/dashboard/procurement/purchasing/waybills/${row.reference}`}
        >
          <CardHeader>
            <CardTitle>{row.reference}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="font-medium">{row.delivered_to}</p>
            <p>
              {row.items.length} item{row.items.length === 1 ? "" : "s"} ·{" "}
              {formatDate(row.waybill_date)}
            </p>
            <p className="text-muted-foreground">
              Delivery personnel: {row.delivery_personnel}
            </p>
            <p className="font-medium text-primary">Open waybill</p>
          </CardContent>
        </Link>
      </Card>
    );
  }
  const row = record as ItemVerdict;
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <CardTitle>{row.item_name}</CardTitle>
          <Badge text={row.verdict} />
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>
          {Number(row.quantity).toLocaleString("en-NG")} {row.unit} ·{" "}
          {row.waybill_reference}
        </p>
        {row.reason && <p>{row.reason}</p>}
        <p className="text-muted-foreground">
          {formatDate(row.occurred_at, true)} · {row.created_by_name}
        </p>
      </CardContent>
    </Card>
  );
}

function Badge({ text }: { text: string }) {
  return (
    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold capitalize text-primary">
      {text.toLowerCase()}
    </span>
  );
}

function PoStatusDialog({ order }: { order: PurchaseOrder }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(order.status);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Update status
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update {order.reference}</DialogTitle>
          <DialogDescription>
            The reason and old/new status will be added to every linked item
            tracker.
          </DialogDescription>
        </DialogHeader>
        <SelectField
          label="Status"
          value={status}
          setValue={(value) => setStatus(value as PurchaseOrder["status"])}
          options={[
            "QUEUED",
            "ACTIVE",
            "FULFILLED",
            "ATTENTION_REQUIRED",
            "SUSPENDED",
          ].map((value) => ({ id: value, label: value.replaceAll("_", " ") }))}
        />
        <Field label="Reason (optional)" value={reason} setValue={setReason} />
        <DialogFooter>
          <Button
            disabled={pending || status === order.status}
            aria-busy={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await changePurchaseOrderStatus({
                  id: order.id,
                  status,
                  reason,
                });
                if (!result.success) {
                  toast.error(result.message);
                  return;
                }
                toast.success(result.message);
                setOpen(false);
              })
            }
          >
            {pending ? "Saving…" : "Save status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PurchaseItemStatusDialog({
  purchase,
  line,
}: {
  purchase: string;
  line: Purchase["items"][number];
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(line.status);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          Update
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update {line.item_name}</DialogTitle>
          <DialogDescription>
            The previous and new purchase status will be added to the item
            tracker.
          </DialogDescription>
        </DialogHeader>
        <SelectField
          label="Status"
          value={status}
          setValue={(value) =>
            setStatus(value as Purchase["items"][number]["status"])
          }
          options={["PAID", "TRANSIT", "RECEIVED", "RETURNED", "REFUNDED"].map(
            (value) => ({ id: value, label: value }),
          )}
        />
        <Field label="Reason (optional)" value={reason} setValue={setReason} />
        <DialogFooter>
          <Button
            disabled={pending || status === line.status}
            aria-busy={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await changePurchaseItemStatus({
                  purchase,
                  line: line.id,
                  status,
                  reason,
                });
                if (!result.success) {
                  toast.error(result.message);
                  return;
                }
                toast.success(result.message);
                setOpen(false);
              })
            }
          >
            {pending ? "Saving…" : "Save status"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateRecordDialog(props: Props) {
  const [open, setOpen] = useState(false);
  const [dialogContent, setDialogContent] = useState<HTMLDivElement | null>(
    null,
  );
  const [review, setReview] = useState(false);
  const [pending, startTransition] = useTransition();
  const [client, setClient] = useState("");
  const [party, setParty] = useState("");
  const [item, setItem] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [price, setPrice] = useState("");
  const [itemLines, setItemLines] = useState<
    Array<{ item: string; quantity: string; price: string }>
  >([]);
  const [reference, setReference] = useState("");
  const [urgency, setUrgency] = useState("NORMAL");
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState("");
  const [customMethod, setCustomMethod] = useState("");
  const [purchaseOrder, setPurchaseOrder] = useState("");
  const [supplier, setSupplier] = useState("");
  const [personnel, setPersonnel] = useState("");
  const [deliveredTo, setDeliveredTo] = useState("");
  const [address, setAddress] = useState("");
  const [waybillLine, setWaybillLine] = useState("");
  const [verdict, setVerdict] = useState("ACCEPTED");
  const [reason, setReason] = useState("");
  const [poDocument, setPoDocument] = useState<File | null>(null);
  const [recipientMode, setRecipientMode] = useState<"CLIENT" | "CUSTOM">(
    "CLIENT",
  );
  const lines = useMemo(
    () =>
      props.waybills
        .filter((waybill) => waybill.purchase_order_status !== "FULFILLED")
        .flatMap((waybill) =>
          waybill.items.map((line) => ({ ...line, waybill })),
        ),
    [props.waybills],
  );
  const selectedItem = props.items.find((row) => row.id === item);
  const selectedLine = lines.find((row) => row.id === waybillLine);
  const allItemLines = item
    ? [...itemLines, { item, quantity, price }]
    : itemLines;
  const chooseItem = (value: string) => {
    setItem(value);
    if (props.mode === "purchase-orders") {
      setPrice(
        props.items.find((row) => row.id === value)?.latest_quotation_price ??
          "",
      );
    }
  };
  const addAnotherItem = () => {
    if (
      !item ||
      Number(quantity) <= 0 ||
      itemLines.some((row) => row.item === item)
    )
      return;
    setItemLines((current) => [...current, { item, quantity, price }]);
    setItem("");
    setQuantity("1");
    setPrice("");
  };
  const valid =
    props.mode === "purchase-orders"
      ? Boolean(client && reference && allItemLines.length)
      : props.mode === "purchases"
        ? Boolean(
            party &&
            allItemLines.length &&
            allItemLines.every((row) => row.price !== ""),
          )
        : props.mode === "waybills"
          ? Boolean(
              client &&
              allItemLines.length &&
              personnel &&
              deliveredTo &&
              address &&
              Number(quantity) > 0,
            )
          : Boolean(
              waybillLine &&
              verdict &&
              Number(quantity) > 0 &&
              (!["REJECTED", "RETURNED", "DISPOSED"].includes(verdict) ||
                reason) &&
              (verdict !== "RETURNED" || supplier) &&
              (verdict !== "DISPOSED" || method),
            );
  const submit = () =>
    startTransition(async () => {
      let result;
      if (props.mode === "purchase-orders") {
        const values = payload() as Record<string, unknown>;
        const form = new FormData();
        for (const [key, value] of Object.entries(values))
          form.set(
            key,
            key === "items" ? JSON.stringify(value) : String(value ?? ""),
          );
        if (poDocument) form.set("attachment", poDocument);
        result = await createPurchaseOrder(form);
      } else
        result = await createPurchasingRecord(
          props.mode === "purchases"
            ? "purchase"
            : props.mode === "waybills"
              ? "waybill"
              : "verdict",
          payload(),
        );
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setOpen(false);
      setReview(false);
    });
  const payload = () => {
    if (props.mode === "purchase-orders")
      return {
        client,
        client_reference: reference,
        urgency,
        currency: "NGN",
        notes,
        items: allItemLines.map((line) => ({
          item: line.item,
          quantity: Number(line.quantity),
          unit_price: line.price ? Number(line.price) : null,
        })),
      };
    if (props.mode === "purchases")
      return {
        purchased_from: party,
        currency: "NGN",
        supplier_document_reference: reference,
        logistics_method: method,
        logistics_method_custom: method === "CUSTOM" ? customMethod : "",
        purchase_order: purchaseOrder || null,
        notes,
        items: allItemLines.map((line) => ({
          item: line.item,
          quantity: Number(line.quantity),
          unit_price: Number(line.price),
        })),
      };
    if (props.mode === "waybills")
      return {
        client,
        purchase_order: purchaseOrder || null,
        delivery_personnel: personnel,
        delivered_to: deliveredTo,
        delivery_address: address,
        logistics_method: method,
        notes,
        items: allItemLines.map((line) => ({
          item: line.item,
          quantity: Number(line.quantity),
          description:
            props.items.find((row) => row.id === line.item)
              ?.latest_quotation_description ||
            props.items.find((row) => row.id === line.item)?.name ||
            "",
        })),
      };
    return {
      waybill_item: waybillLine,
      verdict,
      quantity: Number(quantity),
      reason,
      client_recipient: deliveredTo,
      supplier: verdict === "RETURNED" ? supplier : null,
      disposal_method: verdict === "DISPOSED" ? method : "",
      authorised_by: verdict === "DISPOSED" ? props.currentUserId : null,
    };
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) setReview(false);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" /> Add{" "}
          {titles[props.mode].title.replace(/s$/, "")}
        </Button>
      </DialogTrigger>
      <DialogContent
        ref={setDialogContent}
        className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>
            {review
              ? "Review before saving"
              : `New ${titles[props.mode].title.replace(/s$/, "")}`}
          </DialogTitle>
          <DialogDescription>
            {review
              ? "Confirm the complete record below. Saving will add an activity to every affected item."
              : "Complete the fields, then review the record before saving."}
          </DialogDescription>
        </DialogHeader>
        {review ? (
          <Review
            payload={payload()}
            itemName={selectedItem?.name ?? selectedLine?.item_name ?? ""}
            documentName={poDocument?.name}
          />
        ) : (
          <div className="grid gap-4 py-2">
            {(props.mode === "purchase-orders" ||
              props.mode === "waybills") && (
              <SelectField
                label="Client"
                value={client}
                setValue={(value) => {
                  setClient(value);
                  if (props.mode === "waybills" && recipientMode === "CLIENT")
                    setDeliveredTo(
                      props.clients.find((row) => row.id === value)?.label ??
                        "",
                    );
                }}
                options={props.clients}
              />
            )}
            {props.mode === "purchases" && (
              <SelectField
                label="Purchased from"
                value={party}
                setValue={setParty}
                options={props.parties}
              />
            )}
            {props.mode !== "item-verdicts" && (
              <div className="space-y-2">
                <Label>Tracked item</Label>
                <TrackedItemPicker
                  dialogContent={dialogContent}
                  value={item}
                  items={props.items}
                  onSelect={chooseItem}
                />
              </div>
            )}
            {props.mode === "item-verdicts" && (
              <SelectField
                label="Waybill item"
                value={waybillLine}
                setValue={setWaybillLine}
                options={lines.map((row) => ({
                  id: row.id,
                  label: `${row.waybill.reference} · ${row.item_name} · ${Number(row.quantity).toLocaleString("en-NG")} ${row.unit}`,
                }))}
              />
            )}
            <Field
              label="Quantity"
              value={quantity}
              setValue={setQuantity}
              type="number"
            />
            {props.mode !== "item-verdicts" && (
              <div className="space-y-2 rounded-xl border p-3">
                {itemLines.map((line, index) => (
                  <div
                    key={line.item}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span>
                      {index + 1}.{" "}
                      {props.items.find((row) => row.id === line.item)?.name} ·{" "}
                      {Number(line.quantity).toLocaleString("en-NG")}{" "}
                      {props.items.find((row) => row.id === line.item)?.unit}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setItemLines((current) =>
                          current.filter((row) => row.item !== line.item),
                        )
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={
                    !item ||
                    Number(quantity) <= 0 ||
                    (props.mode === "purchases" && price === "")
                  }
                  onClick={addAnotherItem}
                >
                  Add item and enter another
                </Button>
              </div>
            )}
            {props.mode === "purchase-orders" && (
              <>
                <Field
                  label="Client PO reference"
                  value={reference}
                  setValue={setReference}
                />
                <SelectField
                  label="Urgency"
                  value={urgency}
                  setValue={setUrgency}
                  options={["LOW", "NORMAL", "HIGH", "URGENT", "CRITICAL"].map(
                    (value) => ({ id: value, label: value }),
                  )}
                />
                <Field
                  label="PO unit price (optional)"
                  value={price}
                  setValue={setPrice}
                  type="number"
                />
                <div className="space-y-2">
                  <Label>
                    PO document (optional, PDF or picture, max 5 MB)
                  </Label>
                  <Input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      setPoDocument(event.target.files?.[0] ?? null)
                    }
                  />
                  {poDocument && (
                    <p className="text-sm text-muted-foreground">
                      {poDocument.name} ·{" "}
                      {(poDocument.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  )}
                </div>
              </>
            )}
            {props.mode === "purchases" && (
              <>
                <Field
                  label="Unit price"
                  value={price}
                  setValue={setPrice}
                  type="number"
                />
                <Field
                  label="Supplier invoice or receipt reference (optional)"
                  value={reference}
                  setValue={setReference}
                />
                <SelectField
                  label="Linked Holan PO (optional)"
                  value={purchaseOrder}
                  setValue={setPurchaseOrder}
                  options={props.purchaseOrders.map((row) => ({
                    id: row.id,
                    label: `${row.reference} · ${row.client_name}`,
                  }))}
                />
                <SelectField
                  label="Logistics method (optional)"
                  value={method}
                  setValue={setMethod}
                  options={logisticsOptions}
                />
                {method === "CUSTOM" && (
                  <Field
                    label="Custom logistics method"
                    value={customMethod}
                    setValue={setCustomMethod}
                  />
                )}
              </>
            )}
            {props.mode === "waybills" && (
              <>
                <SelectField
                  label="Linked Holan PO (optional)"
                  value={purchaseOrder}
                  setValue={setPurchaseOrder}
                  options={props.purchaseOrders.map((row) => ({
                    id: row.id,
                    label: `${row.reference} · ${row.client_name}`,
                  }))}
                />
                <Field
                  label="Delivery personnel"
                  value={personnel}
                  setValue={setPersonnel}
                />
                <SelectField
                  label="Delivered to"
                  value={recipientMode}
                  setValue={(value) => {
                    const next = value as "CLIENT" | "CUSTOM";
                    setRecipientMode(next);
                    setDeliveredTo(
                      next === "CLIENT"
                        ? (props.clients.find((row) => row.id === client)
                            ?.label ?? "")
                        : "",
                    );
                  }}
                  options={[
                    { id: "CLIENT", label: "Same as client" },
                    { id: "CUSTOM", label: "Custom name" },
                  ]}
                />
                {recipientMode === "CUSTOM" && (
                  <Field
                    label="Custom recipient name"
                    value={deliveredTo}
                    setValue={setDeliveredTo}
                  />
                )}
                <Field
                  label="Delivery address"
                  value={address}
                  setValue={setAddress}
                />
                <SelectField
                  label="Logistics method (optional)"
                  value={method}
                  setValue={setMethod}
                  options={logisticsOptions}
                />
              </>
            )}
            {props.mode === "item-verdicts" && (
              <>
                <SelectField
                  label="Verdict"
                  value={verdict}
                  setValue={setVerdict}
                  options={[
                    { id: "ACCEPTED", label: "Accepted by client" },
                    { id: "REJECTED", label: "Rejected by client" },
                    { id: "RETURNED", label: "Returned to supplier" },
                    { id: "DISPOSED", label: "Disposed" },
                  ]}
                />
                <Field
                  label="Receiving client representative (optional)"
                  value={deliveredTo}
                  setValue={setDeliveredTo}
                />
                {verdict !== "ACCEPTED" && (
                  <Field label="Reason" value={reason} setValue={setReason} />
                )}
                {verdict === "RETURNED" && (
                  <SelectField
                    label="Supplier receiving return"
                    value={supplier}
                    setValue={setSupplier}
                    options={props.parties}
                  />
                )}
                {verdict === "DISPOSED" && (
                  <Field
                    label="Disposal method"
                    value={method}
                    setValue={setMethod}
                  />
                )}
              </>
            )}
            {props.mode !== "item-verdicts" && (
              <div className="space-y-2">
                <Label>Notes (optional)</Label>
                <Textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          {review && (
            <Button variant="outline" onClick={() => setReview(false)}>
              Edit
            </Button>
          )}
          {review ? (
            <Button disabled={pending} aria-busy={pending} onClick={submit}>
              {pending ? "Saving…" : "Confirm and save"}
            </Button>
          ) : (
            <Button disabled={!valid} onClick={() => setReview(true)}>
              Review
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Review({
  payload,
  itemName,
  documentName,
}: {
  payload: object;
  itemName: string;
  documentName?: string;
}) {
  return (
    <div className="space-y-3 rounded-2xl border bg-muted/30 p-5">
      <p className="font-semibold">{itemName}</p>
      {documentName && <p className="text-sm">PO document: {documentName}</p>}
      {Object.entries(payload)
        .filter(([key]) => key !== "items")
        .map(([key, value]) => (
          <div key={key} className="grid grid-cols-[9rem_1fr] gap-3 text-sm">
            <span className="capitalize text-muted-foreground">
              {key.replaceAll("_", " ")}
            </span>
            <span className="break-words">{String(value || "Not set")}</span>
          </div>
        ))}
    </div>
  );
}
function Field({
  label,
  value,
  setValue,
  type = "text",
}: {
  label: string;
  value: string;
  setValue: (value: string) => void;
  type?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        type={type}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
    </div>
  );
}
function SelectField({
  label,
  value,
  setValue,
  options,
}: {
  label: string;
  value: string;
  setValue: (value: string) => void;
  options: Option[];
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={setValue}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder={`Choose ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent className="bg-popover/95 backdrop-blur-md">
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
const logisticsOptions = [
  "PUBLIC_TRANSPORT",
  "LOGISTICS_COMPANY",
  "PICKUP",
  "HOLAN_VEHICLE",
  "COURIER",
  "ROAD_FREIGHT",
  "AIR_CARGO",
  "SEA_FREIGHT",
  "RAIL_FREIGHT",
  "SHIPMENT",
  "CUSTOM",
].map((value) => ({ id: value, label: value.replaceAll("_", " ") }));
