"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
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
import { decideInvoiceRequest } from "@/features/procurement/actions";
import type { InvoiceRequest } from "@/features/procurement/types";

export function QueuedInvoiceRequests({
  requests,
}: {
  requests: InvoiceRequest[];
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {requests.map((request) => (
        <article key={request.id} className="rounded-2xl border bg-card p-5">
          <h2 className="font-semibold">{request.client_name}</h2>
          <p>{request.description}</p>
          <p className="text-sm text-muted-foreground">
            {request.quantity} {request.unit} · {request.currency}{" "}
            {request.unit_price} · PO {request.purchase_order_reference}
          </p>
          <div className="mt-4 flex gap-2">
            <Review request={request} />
            <Cancel request={request} />
          </div>
        </article>
      ))}
    </div>
  );
}
function Review({ request }: { request: InvoiceRequest }) {
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  const [description, setDescription] = useState(request.description);
  const [quantity, setQuantity] = useState(request.quantity);
  const [price, setPrice] = useState(request.unit_price);
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const approve = () =>
    start(async () => {
      const r = await decideInvoiceRequest({
        id: request.id,
        action: "approve",
        values: {
          currency: request.currency,
          billed_to: request.client_name,
          billing_address: address,
          recipient_email: email,
          notes: request.notes,
          discount_percent: "0",
          items: [
            { description, quantity, unit: request.unit, unit_price: price },
          ],
        },
      });
      if (r.success) {
        toast.success(r.message);
        setOpen(false);
      } else {
        toast.error(r.message);
      }
    });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Review request</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Review invoice for {request.client_name}</DialogTitle>
        </DialogHeader>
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
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <Textarea
          placeholder="Billing address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
        <Input
          type="email"
          placeholder="Recipient email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <DialogFooter>
          <Button disabled={busy} onClick={approve}>
            Approve and create invoice
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
function Cancel({ request }: { request: InvoiceRequest }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Cancel</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel invoice request</DialogTitle>
        </DialogHeader>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for cancellation"
        />
        <DialogFooter>
          <Button
            variant="destructive"
            disabled={busy || reason.trim().length < 2}
            onClick={() =>
              start(async () => {
                const r = await decideInvoiceRequest({
                  id: request.id,
                  action: "cancel",
                  values: { reason },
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
            Confirm cancellation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
