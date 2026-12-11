export type Option = { id: string; label: string };

export type InvoiceRequest = {
  id: string;
  item: string;
  item_name: string;
  item_code: string;
  client: string;
  client_name: string;
  description: string;
  quantity: string;
  unit: string;
  unit_price: string;
  currency: "NGN" | "USD" | "GBP";
  purchase_order_reference: string;
  waybill_reference: string;
  notes: string;
  status: "QUEUED" | "APPROVED" | "CANCELLED";
  decision_reason: string;
  decided_at: string | null;
  decided_by_name: string;
  invoice_id: string | null;
  invoice_reference: string | null;
  invoice_version: number | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
};

export type InvoiceRequestEligible = {
  item: string;
  item_code: string;
  client: string;
  client_name: string;
  description: string;
  quantity: string;
  unit: string;
  unit_price: string;
  currency: "NGN" | "USD" | "GBP";
  purchase_order: string;
  purchase_order_reference: string;
  waybill: string;
  waybill_reference: string;
  request_status: "QUEUED" | "APPROVED" | null;
};

export type ItemImage = {
  id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  position: number;
  caption: string;
  created_at: string;
};

export type ItemActivity = {
  id: string;
  category: "ACTIVITY" | "COMMENT" | "SYSTEM";
  title_code: string;
  title: string;
  description: string;
  occurred_at: string;
  status_result: string;
  source_type: string;
  source_id: string | null;
  metadata: Record<string, string>;
  created_by_name: string;
  created_at: string;
};

export type RequestedItem = {
  id: string;
  request: string;
  reordered_from: string | null;
  reordered_from_code: string | null;
  code: string;
  name: string;
  description: string;
  specification: string;
  brand: string;
  quantity: string;
  unit: string;
  urgency: "LOW" | "NORMAL" | "HIGH" | "URGENT" | "CRITICAL";
  deadline: string | null;
  status: "OPEN" | "SUSPENDED" | "DELIVERED" | "CLOSED";
  completed_at: string | null;
  client: string;
  client_name: string;
  received_via: string;
  received_via_custom: string;
  received_at: string;
  images: ItemImage[];
  latest_activity: ItemActivity | null;
  activity_count: number;
  latest_quotation_price?: string | null;
  latest_quotation_description?: string | null;
  created_by_name: string;
  created_at: string;
  updated_at: string;
};

export type SupplierQuote = {
  id: string;
  supplier: string;
  supplier_name: string;
  supplier_reference: string;
  quotation_date: string;
  expires_on: string | null;
  currency: string;
  received_via: string;
  received_via_custom: string;
  notes: string;
  attachment_filename: string;
  attachment_mime_type: string;
  attachment_size_bytes: number | null;
  has_attachment: boolean;
  supplier_contacts: Array<{
    id: string;
    method_type: string;
    label: string;
    value: string;
    is_primary: boolean;
  }>;
  created_by_name: string;
  created_at: string;
  updated_at: string;
  items: Array<{
    id: string;
    item: string;
    item_name: string;
    quantity: string;
    unit: string;
    unit_price: string;
    tax_enabled: boolean;
    tax_rate: string;
    note: string;
    total: string;
    images: SupplierQuoteItemImage[];
  }>;
};

export type SupplierQuoteItemImage = {
  id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  caption: string;
  position: number;
  created_by_name: string;
  created_at: string;
};

export type ClientQuotation = {
  id: string;
  client: string;
  client_name: string;
  reference: string;
  version: number;
  quotation_date: string;
  expires_on: string;
  currency: string;
  tax_enabled: boolean;
  tax_rate: string;
  discount_type: "NONE" | "PERCENT" | "AMOUNT";
  discount_value: string;
  notes: string;
  terms: string;
  recipient_email: string;
  status: string;
  document_available: boolean;
  created_by_name: string;
  created_at: string;
  communications: Array<{
    id: string;
    method: "DOWNLOAD" | "PRINT" | "EMAIL";
    destination: string;
    note: string;
    created_by_name: string;
    created_at: string;
  }>;
  revisions: Array<{
    id: string;
    version: number;
    issued_at: string;
    issued_by_name: string;
    document_filename: string;
    document_size_bytes: number;
    document_checksum: string;
    document_available: boolean;
    removed_at: string | null;
    removed_by_name: string;
  }>;
  totals: {
    subtotal: string;
    discount: string;
    net: string;
    tax: string;
    total: string;
  };
  items: Array<{
    id: string;
    item: string;
    item_name: string;
    description: string;
    quantity: string;
    unit: string;
    unit_price: string;
    amount: string;
  }>;
};

export type ItemRequest = {
  id: string;
  client: string;
  client_name: string;
  received_via: string;
  received_via_custom: string;
  notes: string;
  received_at: string;
  created_by_name: string;
  created_at: string;
  items: RequestedItem[];
};

export type Page<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type TrackerDetail = RequestedItem & {
  activities: ItemActivity[];
  suggested_titles: Array<{ value: string; label: string }>;
};

export type PurchaseOrder = {
  id: string;
  reference: string;
  client: string;
  client_name: string;
  client_reference: string;
  document_date: string | null;
  received_at: string;
  received_via: string;
  urgency: RequestedItem["urgency"];
  status:
    "QUEUED" | "ACTIVE" | "FULFILLED" | "ATTENTION_REQUIRED" | "SUSPENDED";
  status_reason: string;
  currency: string;
  notes: string;
  attachment_filename: string;
  attachment_mime_type: string;
  attachment_size_bytes: number | null;
  has_attachment: boolean;
  created_by_name: string;
  created_at: string;
  updated_at: string;
  items: Array<{
    id: string;
    item: string;
    item_name: string;
    quantity: string;
    unit: string;
    unit_price: string | null;
  }>;
};

export type Purchase = {
  id: string;
  purchased_from: string;
  purchased_from_name: string;
  purchase_order: string | null;
  purchase_order_reference: string | null;
  purchased_at: string;
  currency: string;
  supplier_document_reference: string;
  logistics_method: string;
  logistics_method_custom: string;
  logistics_cost: string | null;
  notes: string;
  created_by_name: string;
  created_at: string;
  items: Array<{
    id: string;
    item: string;
    item_name: string;
    quantity: string;
    unit: string;
    unit_price: string;
    total: string;
    status: "PAID" | "TRANSIT" | "RECEIVED" | "RETURNED" | "REFUNDED";
    status_reason: string;
    status_changed_at: string;
  }>;
};

export type Waybill = {
  id: string;
  reference: string;
  client: string;
  client_name: string;
  purchase_order: string | null;
  purchase_order_status: string | null;
  waybill_date: string;
  dispatch_at: string | null;
  delivery_personnel: string;
  delivered_to: string;
  delivery_address: string;
  logistics_method: string;
  driver_name: string;
  vehicle_details: string;
  signatory_name: string;
  received_at: string | null;
  notes: string;
  document_available: boolean;
  created_by_name: string;
  created_at: string;
  updated_at: string;
  items: Array<{
    id: string;
    item: string;
    item_name: string;
    description: string;
    quantity: string;
    unit: string;
  }>;
};

export type ItemVerdict = {
  id: string;
  waybill_item: string;
  waybill_reference: string;
  item: string;
  item_name: string;
  verdict: "ACCEPTED" | "REJECTED" | "RETURNED" | "DISPOSED";
  quantity: string;
  unit: string;
  occurred_at: string;
  client_recipient: string;
  reason: string;
  supplier: string | null;
  supplier_name: string;
  disposal_method: string;
  authorised_by: string | null;
  authorised_by_name: string;
  created_by_name: string;
  created_at: string;
};
