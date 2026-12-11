"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth-server";
import { hasPermission } from "@/lib/permissions";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";
import { itemEditSchema, itemRequestSchema } from "./schema";
import type { ItemRequest } from "./types";

type Result<T = undefined> = {
  success: boolean;
  message: string;
  data?: T;
};

function errorResult<T = undefined>(error: unknown): Result<T> {
  if (error instanceof ServerFetchError) {
    if (error.status === 401 || error.status === 403)
      return {
        success: false,
        message: "Your session or permission has changed. Refresh the page.",
      };
    if (error.status === 400 && error.responseBody) {
      const values = Object.values(
        error.responseBody as Record<string, unknown>,
      )
        .flat()
        .filter((value): value is string => typeof value === "string");
      if (values.length) return { success: false, message: values.join(" ") };
    }
  }
  return { success: false, message: "Unable to save this change. Try again." };
}

export async function createInvoiceRequest(input: unknown): Promise<Result> {
  const schema = z.object({
    item: z.string().uuid(),
    description: z.string().min(1),
    quantity: z.coerce.number().positive(),
    unit: z.string().min(1),
    unit_price: z.coerce.number().min(0),
    currency: z.enum(["NGN", "USD", "GBP"]),
    notes: z.string().default(""),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Review the invoice request." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.invoicerequest.create"))
    return { success: false, message: "You cannot request invoices." };
  try {
    await serverFetch("/procurement/invoice-requests/", {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });
    revalidatePath("/dashboard/procurement/finance-requests");
    return {
      success: true,
      message: "Invoice request queued for Account review.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function decideInvoiceRequest(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      id: z.string().uuid(),
      action: z.enum(["approve", "cancel"]),
      values: z.unknown(),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Review this decision." };
  const user = await getCurrentUser();
  const permission =
    parsed.data.action === "approve"
      ? "procurement.invoicerequest.approve"
      : "procurement.invoicerequest.cancel";
  if (!user || !hasPermission(user, permission))
    return { success: false, message: "You cannot make this decision." };
  try {
    await serverFetch(
      `/procurement/invoice-requests/${parsed.data.id}/${parsed.data.action}/`,
      { method: "POST", body: JSON.stringify(parsed.data.values) },
    );
    revalidatePath("/dashboard/ledger/ledgers/sales");
    revalidatePath("/dashboard/ledger/ledgers/sales/queued-requests");
    revalidatePath("/dashboard/procurement/finance-requests");
    return {
      success: true,
      message:
        parsed.data.action === "approve"
          ? "Invoice created and confirmed."
          : "Invoice request cancelled.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function emailInvoiceRequest(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      id: z.string().uuid(),
      version: z.number().int().positive(),
      destination: z.string().email(),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Enter a valid email address." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.invoicerequest.email"))
    return { success: false, message: "You cannot email this invoice." };
  try {
    await serverFetch(
      `/procurement/invoice-requests/${parsed.data.id}/email/`,
      {
        method: "POST",
        body: JSON.stringify({
          request_key: crypto.randomUUID(),
          version: parsed.data.version,
          destination: parsed.data.destination,
        }),
      },
    );
    return {
      success: true,
      message: "Invoice accepted by the email provider.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function createItemRequest(
  input: unknown,
): Promise<Result<ItemRequest>> {
  const parsed = itemRequestSchema.safeParse(input);
  if (!parsed.success)
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Review the request details.",
    };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.itemrequest.create"))
    return { success: false, message: "You cannot register item requests." };
  try {
    const data = await serverFetch<ItemRequest>("/procurement/item-requests/", {
      method: "POST",
      body: JSON.stringify({
        ...parsed.data,
        items: parsed.data.items.map((item) => ({
          ...item,
          deadline: item.deadline || null,
          quantity: String(item.quantity),
        })),
      }),
    });
    revalidatePath("/dashboard/procurement/requesttracks/requests");
    revalidatePath("/dashboard/procurement/requesttracks/items");
    return { success: true, message: "Item request registered.", data };
  } catch (error) {
    return errorResult(error);
  }
}

export async function reorderRequestedItem(
  sourceItem: string,
  input: unknown,
): Promise<Result<ItemRequest>> {
  const parsed = itemRequestSchema.safeParse(input);
  if (!parsed.success || parsed.data.items.length !== 1)
    return { success: false, message: "Review the reordered item details." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.itemrequest.create"))
    return { success: false, message: "You cannot reorder requested items." };
  try {
    const data = await serverFetch<ItemRequest>(
      `/procurement/items/${sourceItem}/reorder/`,
      {
        method: "POST",
        body: JSON.stringify({
          ...parsed.data,
          items: parsed.data.items.map((item) => ({
            ...item,
            deadline: item.deadline || null,
            quantity: String(item.quantity),
          })),
        }),
      },
    );
    revalidatePath("/dashboard/procurement/requesttracks/requests");
    revalidatePath("/dashboard/procurement/requesttracks/items");
    revalidatePath(`/dashboard/procurement/requesttracks/items/${sourceItem}`);
    return {
      success: true,
      message: "Item reordered with a new tracker.",
      data,
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function uploadItemImages(formData: FormData): Promise<Result> {
  const item = formData.get("item");
  const files = formData
    .getAll("files")
    .filter((file): file is File => file instanceof File);
  if (
    typeof item !== "string" ||
    !z.string().uuid().safeParse(item).success ||
    files.length < 1 ||
    files.length > 5
  )
    return {
      success: false,
      message: "Choose between one and five media files.",
    };
  if (files.some((file) => file.size > 5 * 1024 * 1024))
    return {
      success: false,
      message: "Each media file must be 5 MB or smaller.",
    };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.requesteditemimage.create"))
    return { success: false, message: "You cannot upload item images." };
  const upload = new FormData();
  for (const file of files) upload.append("files", file);
  const caption = formData.get("caption");
  if (typeof caption === "string") upload.set("caption", caption);
  try {
    await serverFetch(`/procurement/items/${item}/images/`, {
      method: "POST",
      body: upload,
    });
    revalidatePath("/dashboard/procurement/requesttracks/requests");
    revalidatePath(`/dashboard/procurement/requesttracks/items/${item}`);
    return {
      success: true,
      message: `${files.length} media file${files.length === 1 ? "" : "s"} added.`,
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function removeItemImages(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      item: z.string().uuid(),
      images: z.array(z.string().uuid()).min(1).max(5),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Choose pictures to remove." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.requesteditemimage.delete"))
    return { success: false, message: "You cannot remove item pictures." };
  try {
    await serverFetch(`/procurement/items/${parsed.data.item}/images/`, {
      method: "DELETE",
      body: JSON.stringify({ images: parsed.data.images }),
    });
    revalidatePath(
      `/dashboard/procurement/requesttracks/items/${parsed.data.item}`,
    );
    revalidatePath("/dashboard/procurement/requesttracks/items");
    revalidatePath("/dashboard/procurement/requesttracks/requests");
    return {
      success: true,
      message: `${parsed.data.images.length} picture sample${parsed.data.images.length === 1 ? "" : "s"} removed.`,
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function editRequestedItem(input: unknown): Promise<Result> {
  const parsed = z
    .object({ item: z.string().uuid(), values: itemEditSchema })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Review the item details." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.requesteditem.edit"))
    return { success: false, message: "You cannot edit requested items." };
  try {
    await serverFetch(`/procurement/items/${parsed.data.item}/edit/`, {
      method: "PATCH",
      body: JSON.stringify({
        ...parsed.data.values,
        deadline: parsed.data.values.deadline || null,
        quantity: String(parsed.data.values.quantity),
      }),
    });
    revalidatePath(
      `/dashboard/procurement/requesttracks/items/${parsed.data.item}`,
    );
    revalidatePath("/dashboard/procurement/requesttracks/items");
    revalidatePath("/dashboard/procurement/requesttracks/requests");
    return {
      success: true,
      message: "Item updated and recorded in its activity history.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function addTrackerActivity(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      item: z.string().uuid(),
      category: z.enum(["ACTIVITY", "COMMENT"]),
      title_code: z.string().min(1),
      custom_title: z.string().trim().max(255).optional(),
      description: z.string().trim().optional(),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Review the activity details." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.itemactivity.create"))
    return { success: false, message: "You cannot add tracker activities." };
  const { item, ...body } = parsed.data;
  try {
    await serverFetch(`/procurement/items/${item}/activities/`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    revalidatePath(`/dashboard/procurement/requesttracks/items/${item}`);
    revalidatePath("/dashboard/procurement/requesttracks/items");
    return { success: true, message: "Activity added to the tracker." };
  } catch (error) {
    return errorResult(error);
  }
}

export async function changeTrackerStatus(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      item: z.string().uuid(),
      status: z.enum(["OPEN", "SUSPENDED", "DELIVERED", "CLOSED"]),
      reason: z.string().trim().min(2),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Choose a status and enter the reason." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.itemstatus.edit"))
    return { success: false, message: "You cannot change item status." };
  const { item, ...body } = parsed.data;
  try {
    await serverFetch(`/procurement/items/${item}/status/`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    revalidatePath(`/dashboard/procurement/requesttracks/items/${item}`);
    revalidatePath("/dashboard/procurement/requesttracks/items");
    return { success: true, message: "Item status updated." };
  } catch (error) {
    return errorResult(error);
  }
}

export async function createSupplierQuote(formData: FormData): Promise<Result> {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.supplierquote.create"))
    return { success: false, message: "You cannot add supplier quotations." };
  try {
    await serverFetch("/procurement/supplier-quotes/", {
      method: "POST",
      body: formData,
    });
    revalidatePath("/dashboard/procurement/supplier-quotations");
    return {
      success: true,
      message: "Supplier quotation recorded on every selected item.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function editSupplierQuote(
  id: string,
  formData: FormData,
): Promise<Result> {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.supplierquote.edit"))
    return { success: false, message: "You cannot edit supplier quotations." };
  try {
    await serverFetch(`/procurement/supplier-quotes/${id}/`, {
      method: "PATCH",
      body: formData,
    });
    revalidatePath("/dashboard/procurement/supplier-quotations");
    revalidatePath("/dashboard/procurement/requesttracks/items");
    return {
      success: true,
      message: "Supplier quotation updated and recorded in item activity.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function removeSupplierQuoteItemImage(
  quoteId: string,
  imageId: string,
): Promise<Result> {
  const parsed = z
    .object({ quoteId: z.string().uuid(), imageId: z.string().uuid() })
    .safeParse({ quoteId, imageId });
  if (!parsed.success)
    return { success: false, message: "The supplier item image is invalid." };
  const user = await getCurrentUser();
  if (
    !user ||
    !hasPermission(user, "procurement.supplierquoteitemimage.delete")
  )
    return {
      success: false,
      message: "You cannot remove supplier item images.",
    };
  try {
    await serverFetch(
      `/procurement/supplier-quote-item-images/${parsed.data.imageId}/`,
      { method: "DELETE" },
    );
    revalidatePath(
      `/dashboard/procurement/supplier-quotations/${parsed.data.quoteId}`,
    );
    revalidatePath("/dashboard/procurement/supplier-quotations");
    return { success: true, message: "Supplier item image removed." };
  } catch (error) {
    return errorResult(error);
  }
}

export async function createClientQuotation(input: unknown): Promise<Result> {
  const schema = z.object({
    client: z.string().uuid(),
    quotation_date: z.string().date(),
    expires_on: z.string().date(),
    currency: z.enum(["NGN", "USD", "GBP"]),
    tax_enabled: z.boolean(),
    tax_rate: z.coerce.number().min(0).max(100),
    discount_type: z.enum(["NONE", "PERCENT", "AMOUNT"]),
    discount_value: z.coerce.number().min(0).default(0),
    notes: z.string(),
    terms: z.string(),
    recipient_email: z.string().email().or(z.literal("")),
    items: z
      .array(
        z.object({
          item: z.string().uuid(),
          description: z.string(),
          quantity: z.coerce.number().positive(),
          unit_price: z.coerce.number().min(0),
        }),
      )
      .min(1),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Review the quotation.",
    };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.clientquotation.create"))
    return { success: false, message: "You cannot create client quotations." };
  try {
    await serverFetch("/procurement/client-quotations/", {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });
    revalidatePath("/dashboard/procurement/quotations");
    revalidatePath("/dashboard/procurement/requesttracks/items");
    return {
      success: true,
      message: "Client quotation created and linked to every selected item.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function issueClientQuotation(id: string): Promise<Result> {
  const user = await getCurrentUser();
  if (
    !/^HOL-QTN-\d{6}-\d+$/.test(id) ||
    !user ||
    !hasPermission(user, "procurement.clientquotation.issue")
  )
    return { success: false, message: "You cannot issue this quotation." };
  try {
    await serverFetch(`/procurement/client-quotations/${id}/issue/`, {
      method: "POST",
      body: "{}",
    });
    revalidatePath("/dashboard/procurement/quotations");
    revalidatePath(`/dashboard/procurement/quotations/${id}`);
    return { success: true, message: "Quotation issued." };
  } catch (error) {
    return errorResult(error);
  }
}

export async function emailClientQuotation(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      id: z.string().regex(/^HOL-QTN-\d{6}-\d+$/),
      destination: z.string().email(),
      subject: z.string().max(250),
      message: z.string().max(10000),
      request_key: z.string().uuid(),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Review the email details." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.clientquotation.communicate"))
    return { success: false, message: "You cannot email quotations." };
  const { id, ...body } = parsed.data;
  try {
    await serverFetch(`/procurement/client-quotations/${id}/email/`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    revalidatePath(`/dashboard/procurement/quotations/${id}`);
    revalidatePath("/dashboard/procurement/quotations");
    return {
      success: true,
      message: "Quotation accepted by the email provider.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function editClientQuotation(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      reference: z.string().regex(/^HOL-QTN-\d{6}-\d+$/),
      values: z.object({
        client: z.string().uuid(),
        quotation_date: z.string().date(),
        expires_on: z.string().date(),
        currency: z.enum(["NGN", "USD", "GBP"]),
        tax_enabled: z.boolean(),
        tax_rate: z.coerce.number().min(0).max(100),
        discount_type: z.enum(["NONE", "PERCENT", "AMOUNT"]),
        discount_value: z.coerce.number().min(0),
        notes: z.string(),
        terms: z.string(),
        recipient_email: z.string().email().or(z.literal("")),
        items: z
          .array(
            z.object({
              item: z.string().uuid(),
              description: z.string().min(1),
              quantity: z.coerce.number().positive(),
              unit_price: z.coerce.number().min(0),
            }),
          )
          .min(1),
      }),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Review the revised quotation details." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.clientquotation.edit"))
    return { success: false, message: "You cannot edit this quotation." };
  try {
    await serverFetch(
      `/procurement/client-quotations/${parsed.data.reference}/`,
      { method: "PATCH", body: JSON.stringify(parsed.data.values) },
    );
    revalidatePath(
      `/dashboard/procurement/quotations/${parsed.data.reference}`,
    );
    revalidatePath("/dashboard/procurement/quotations");
    return {
      success: true,
      message: "Quotation updated and recorded on its item trackers.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function removeClientQuotationDocument(
  reference: string,
): Promise<Result> {
  const user = await getCurrentUser();
  if (
    !/^HOL-QTN-\d{6}-\d+$/.test(reference) ||
    !user ||
    !hasPermission(user, "procurement.clientquotation.remove")
  )
    return { success: false, message: "You cannot remove this quotation PDF." };
  try {
    await serverFetch(
      `/procurement/client-quotations/${reference}/remove-document/`,
      { method: "POST", body: "{}" },
    );
    revalidatePath(`/dashboard/procurement/quotations/${reference}`);
    revalidatePath("/dashboard/procurement/quotations");
    return {
      success: true,
      message:
        "Quotation PDF removed; its snapshot and tracker history were preserved.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

const purchasingResources = {
  purchaseOrder: {
    endpoint: "purchase-orders",
    permission: "purchaseorder",
    label: "Purchase order",
  },
  purchase: {
    endpoint: "purchases",
    permission: "purchase",
    label: "Purchase",
  },
  waybill: { endpoint: "waybills", permission: "waybill", label: "Waybill" },
  verdict: {
    endpoint: "item-verdicts",
    permission: "itemverdict",
    label: "Item verdict",
  },
} as const;

export async function createPurchasingRecord(
  kind: keyof typeof purchasingResources,
  input: unknown,
): Promise<Result> {
  const resource = purchasingResources[kind];
  const user = await getCurrentUser();
  if (
    !user ||
    !hasPermission(user, `procurement.${resource.permission}.create`)
  )
    return {
      success: false,
      message: `You cannot create this ${resource.label.toLowerCase()}.`,
    };
  try {
    await serverFetch(`/procurement/${resource.endpoint}/`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    revalidatePath(`/dashboard/procurement/purchasing/${resource.endpoint}`);
    revalidatePath("/dashboard/procurement/requesttracks/items");
    return {
      success: true,
      message: `${resource.label} recorded and added to the affected item trackers.`,
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function createPurchaseOrder(formData: FormData): Promise<Result> {
  const attachment = formData.get("attachment");
  if (attachment instanceof File && attachment.size > 5 * 1024 * 1024)
    return {
      success: false,
      message: "The PO document must be 5 MB or smaller.",
    };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.purchaseorder.create"))
    return { success: false, message: "You cannot create purchase orders." };
  try {
    await serverFetch("/procurement/purchase-orders/", {
      method: "POST",
      body: formData,
    });
    revalidatePath("/dashboard/procurement/purchasing/purchase-orders");
    revalidatePath("/dashboard/procurement/requesttracks/items");
    return {
      success: true,
      message: "Purchase order recorded with its document.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function changePurchaseOrderStatus(
  input: unknown,
): Promise<Result> {
  const parsed = z
    .object({
      id: z.string().uuid(),
      status: z.enum([
        "QUEUED",
        "ACTIVE",
        "FULFILLED",
        "ATTENTION_REQUIRED",
        "SUSPENDED",
      ]),
      reason: z.string().trim(),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Choose a purchase-order status." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.purchaseorderstatus.edit"))
    return {
      success: false,
      message: "You cannot change purchase-order status.",
    };
  try {
    await serverFetch(
      `/procurement/purchase-orders/${parsed.data.id}/status/`,
      {
        method: "POST",
        body: JSON.stringify({
          status: parsed.data.status,
          reason: parsed.data.reason,
        }),
      },
    );
    revalidatePath("/dashboard/procurement/purchasing/purchase-orders");
    return { success: true, message: "Purchase-order status updated." };
  } catch (error) {
    return errorResult(error);
  }
}

export async function emailWaybill(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      id: z.string().regex(/^HOL-WYB-\d{6}-\d+$/),
      destination: z.string().email(),
      subject: z.string().max(250),
      message: z.string().max(10000),
      request_key: z.string().uuid(),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Review the email details." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.waybill.communicate"))
    return { success: false, message: "You cannot email waybills." };
  const { id, ...body } = parsed.data;
  try {
    await serverFetch(`/procurement/waybills/${id}/email/`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    revalidatePath(`/dashboard/procurement/purchasing/waybills/${id}`);
    revalidatePath("/dashboard/procurement/purchasing/waybills");
    return {
      success: true,
      message: "Waybill accepted by the email provider.",
    };
  } catch (error) {
    return errorResult(error);
  }
}

export async function changePurchaseItemStatus(
  input: unknown,
): Promise<Result> {
  const parsed = z
    .object({
      purchase: z.string().uuid(),
      line: z.string().uuid(),
      status: z.enum(["PAID", "TRANSIT", "RECEIVED", "RETURNED", "REFUNDED"]),
      reason: z.string().trim(),
    })
    .safeParse(input);
  if (!parsed.success)
    return { success: false, message: "Choose a purchase status." };
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "procurement.purchaseitemstatus.edit"))
    return {
      success: false,
      message: "You cannot update purchased-item status.",
    };
  try {
    await serverFetch(
      `/procurement/purchases/${parsed.data.purchase}/items/${parsed.data.line}/status/`,
      {
        method: "POST",
        body: JSON.stringify({
          status: parsed.data.status,
          reason: parsed.data.reason,
        }),
      },
    );
    revalidatePath("/dashboard/procurement/purchasing/purchases");
    revalidatePath("/dashboard/procurement/requesttracks/items");
    return { success: true, message: "Purchased-item status updated." };
  } catch (error) {
    return errorResult(error);
  }
}
