import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { QueuedInvoiceRequests } from "@/components/sales-invoice/QueuedInvoiceRequests";
import type { InvoiceRequest } from "@/features/procurement/types";
import { getCurrentUser } from "@/lib/auth-server";
import { hasPermission } from "@/lib/permissions";
import { serverFetch } from "@/lib/server-fetch";

export default async function QueuedRequestsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "procurement.invoicerequest.approve")) notFound();
  const data = await serverFetch<{ count: number; results: InvoiceRequest[] }>(
    "/procurement/invoice-requests/?status=QUEUED&ordering=created_at",
  );
  if (!data.count) redirect("/dashboard/ledger/ledgers/sales");
  return (
    <main className="space-y-6 p-4 md:p-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            Accounts · Sales Ledger
          </p>
          <h1 className="font-heading text-3xl font-bold">
            Queued invoice requests
          </h1>
          <p className="text-muted-foreground">
            Review requests across all clients.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard/ledger/ledgers/sales">
            Back to Sales Ledger
          </Link>
        </Button>
      </header>
      <QueuedInvoiceRequests requests={data.results} />
    </main>
  );
}
