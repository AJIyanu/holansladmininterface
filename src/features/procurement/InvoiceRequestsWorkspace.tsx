"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Download, Mail, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createInvoiceRequest, emailInvoiceRequest } from "./actions";
import type { InvoiceRequest, InvoiceRequestEligible } from "./types";

export function InvoiceRequestsWorkspace({
  requests,
  eligible,
}: {
  requests: InvoiceRequest[];
  eligible: InvoiceRequestEligible[];
}) {
  return (
    <main className="space-y-6 p-4 md:p-6 lg:p-8">
      <header>
        <p className="text-sm font-medium text-primary">Finance Requests</p>
        <h1 className="font-heading text-3xl font-bold">Invoice Requests</h1>
        <p className="mt-2 text-muted-foreground">
          Request invoices for delivered and accepted items, then follow Account
          approval.
        </p>
      </header>
      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold">Delivered items</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {eligible.map((item) => (
            <article key={item.item} className="rounded-2xl border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{item.description}</h3>
                  <p className="text-sm text-muted-foreground">
                    {item.client_name} · {item.item_code}
                  </p>
                </div>
                {item.request_status ? (
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
                    {item.request_status}
                  </span>
                ) : (
                  <RequestDialog item={item} />
                )}
              </div>
              <p className="mt-3 text-sm">
                Accepted: {Number(item.quantity).toLocaleString("en-NG")}{" "}
                {item.unit} · {item.currency}{" "}
                {Number(item.unit_price).toLocaleString("en-NG", {
                  minimumFractionDigits: 2,
                })}
              </p>
              <p className="text-sm text-muted-foreground">
                PO {item.purchase_order_reference} · Waybill{" "}
                {item.waybill_reference}
              </p>
            </article>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="font-heading text-xl font-semibold">Request history</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {requests.map((row) => (
            <article key={row.id} className="rounded-2xl border bg-card p-5">
              <div className="flex justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{row.description}</h3>
                  <p className="text-sm text-muted-foreground">
                    {row.client_name} · {row.item_code}
                  </p>
                </div>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {row.status}
                </span>
              </div>
              <p className="mt-3 text-sm">
                {Number(row.quantity).toLocaleString("en-NG")} {row.unit} ·{" "}
                {row.currency}{" "}
                {Number(row.unit_price).toLocaleString("en-NG", {
                  minimumFractionDigits: 2,
                })}
              </p>
              {row.status === "CANCELLED" && (
                <p className="mt-2 text-sm text-destructive">
                  {row.decision_reason}
                </p>
              )}
              {row.status === "APPROVED" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="outline" asChild>
                    <Link
                      prefetch={false}
                      href={`/api/procurement/invoice-requests/${row.id}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View {row.invoice_reference}
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link
                      prefetch={false}
                      href={`/api/procurement/invoice-requests/${row.id}/pdf`}
                      download={`${row.invoice_reference}.pdf`}
                    >
                      <Download className="size-4" /> PDF
                    </Link>
                  </Button>
                  <EmailDialog request={row} />
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

function RequestDialog({ item }: { item: InvoiceRequestEligible }) {
  const [open, setOpen] = useState(false);
  const [review, setReview] = useState(false);
  const [pending, start] = useTransition();
  const [description, setDescription] = useState(item.description);
  const [quantity, setQuantity] = useState(item.quantity);
  const [unitPrice, setUnitPrice] = useState(item.unit_price);
  const [notes, setNotes] = useState("");
  const save = () =>
    start(async () => {
      const result = await createInvoiceRequest({
        item: item.item,
        description,
        quantity,
        unit: item.unit,
        unit_price: unitPrice,
        currency: item.currency,
        notes,
      });
      if (result.success) {
        toast.success(result.message);
        setOpen(false);
      } else toast.error(result.message);
    });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Receipt className="size-4" /> Request invoice
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {review ? "Review invoice request" : "Request invoice"}
          </DialogTitle>
        </DialogHeader>
        {review ? (
          <div className="space-y-3">
            <p>{item.client_name}</p>
            <p>{description}</p>
            <p>
              {quantity} {item.unit} × {item.currency} {unitPrice}
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setReview(false)}>
                Edit
              </Button>
              <Button disabled={pending} aria-busy={pending} onClick={save}>
                {pending ? "Creating request…" : "Confirm request"}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
            <Input
              type="number"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
            />
            <Textarea
              placeholder="Notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <DialogFooter>
              <Button onClick={() => setReview(true)}>Review</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function EmailDialog({ request }: { request: InvoiceRequest }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Mail className="size-4" /> Email
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Email {request.invoice_reference}</DialogTitle>
        </DialogHeader>
        <Input
          type="email"
          placeholder="client@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <DialogFooter>
          <Button
            disabled={pending || !email}
            aria-busy={pending}
            onClick={() =>
              start(async () => {
                const r = await emailInvoiceRequest({
                  id: request.id,
                  version: request.invoice_version,
                  destination: email,
                });
                if (r.success) {
                  toast.success(r.message);
                  setOpen(false);
                } else {
                  toast.error(r.message);
                }
              })
            }
          >
            {pending ? "Sending…" : "Send invoice"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
