export type UserRole = "admin" | "manager" | "staff";

export type Plan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  monthly_fee_bdt: string;
  sms_included: number;
  llm_requests_included: number;
  sms_overage_rate_bdt: string;
  llm_overage_rate_bdt: string;
  entitlement_pos: boolean;
  entitlement_ai_chat: boolean;
  entitlement_rag: boolean;
  entitlement_mobile: boolean;
  entitlement_storefront: boolean;
  staff_max: number;
  branches_max: number;
};

export type UsageSummaryLine = {
  kind: string;
  quantity: string;
  list_amount_bdt: string;
  billable_quantity: string;
  billable_amount_bdt: string;
  included: number;
};

export type BillingOverview = {
  shop_id: string;
  shop_name: string;
  status: string;
  is_comped: boolean;
  free_until: string | null;
  plan: Plan | null;
  billing_month: string;
  usage: UsageSummaryLine[];
  estimated_base_bdt: string;
  estimated_usage_bdt: string;
  estimated_total_bdt: string;
  open_invoice_id: string | null;
  open_invoice_total_bdt: string | null;
  open_invoice_status: string | null;
  open_invoice_due_date: string | null;
};

export type InvoiceLine = {
  id: string;
  description: string;
  quantity: string;
  unit_price_bdt: string;
  amount_bdt: string;
  kind: string | null;
};

export type Invoice = {
  id: string;
  shop_id: string;
  billing_month: string;
  status: string;
  subtotal_bdt: string;
  total_bdt: string;
  due_date: string | null;
  paid_at: string | null;
  notes: string | null;
  lines: InvoiceLine[];
};

export type PlatformStats = {
  shops_total: number;
  shops_active: number;
  shops_trial: number;
  shops_suspended: number;
  shops_comped: number;
  open_invoices: number;
  open_invoice_total_bdt: string;
};

export type PlatformShop = {
  id: string;
  name: string;
  slug: string;
  status: string;
  is_comped: boolean;
  free_until: string | null;
  billing_email: string | null;
  phone: string | null;
  plan_id: string | null;
  plan_code: string | null;
  plan_name: string | null;
  created_at: string;
  open_invoice_total_bdt: string | null;
};

export type ShopBrief = {
  id: string;
  name: string;
  slug: string;
  status: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  shop_id?: string;
  shop?: ShopBrief | null;
};

export type SalesSummary = {
  from_date: string;
  to_date: string;
  total_sales: string;
  total_discount: string;
  total_points_discount: string;
  bill_count: number;
  cash: string;
  bkash: string;
  nagad: string;
  credit: string;
  estimated_profit: string;
  by_staff: {
    user_id: string;
    name: string;
    bill_count: number;
    total: string;
    points_discount?: string;
    points_redeemed?: number;
    bill_discount?: string;
  }[];
};

export type LowStockItem = {
  variant_id: string;
  product_name: string;
  variant_name: string;
  barcode: string | null;
  current_stock: string;
  low_stock_threshold: string;
};

export type ExpiringItem = {
  batch_id: string;
  variant_id: string;
  product_name: string;
  variant_name: string;
  expiry_date: string | null;
  remaining_qty: string;
};

export type Variant = {
  id: string;
  product_id: string;
  name: string;
  barcode: string | null;
  retail_price: string;
  dealer_price: string;
  low_stock_threshold: string;
  is_active: boolean;
  current_stock: string;
};

export type Product = {
  id: string;
  name: string;
  category: string | null;
  unit: string;
  tracks_expiry: boolean;
  is_active: boolean;
  variants: Variant[];
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  area: string | null;
  credit_limit: string;
  offer_opt_in: boolean;
  loyalty_points: number;
  current_due: string;
};

export type CustomerHistoryItem = {
  sale_id: string;
  bill_no: string;
  total: string;
  created_at: string;
};

export type InvoiceDelivery = {
  sms_sent: boolean;
  email_sent: boolean;
  phone: string | null;
  email: string | null;
  detail: string | null;
};

export type Sale = {
  id: string;
  bill_no: string;
  customer_id: string | null;
  user_id: string;
  subtotal: string;
  discount: string;
  points_discount?: string;
  points_redeemed?: number;
  total: string;
  created_at: string;
  items: {
    id: string;
    variant_id: string;
    qty: string;
    unit_price: string;
    discount: string;
  }[];
  payments: {
    id: string;
    method: string;
    amount: string;
    txn_id: string | null;
  }[];
  invoice_delivery?: InvoiceDelivery | null;
  loyalty?: {
    points_redeemed: number;
    points_earned: number;
    points_balance: number;
    points_discount: string;
  } | null;
};

export type Supplier = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  current_due: string;
};

export type Purchase = {
  id: string;
  supplier_id: string;
  invoice_no: string;
  invoice_date: string;
  total_amount: string;
  batches: {
    id: string;
    variant_id: string;
    initial_qty: string;
    cost_price: string;
    expiry_date: string | null;
  }[];
};

export type Shift = {
  id: string;
  user_id: string;
  opened_at: string;
  closed_at: string | null;
  opening_cash: string;
  cash_closing: {
    expected_cash: string;
    counted_cash: string;
    difference: string;
    note: string | null;
  } | null;
};

export type ShiftSummary = {
  shift_id: string;
  opening_cash: string;
  cash_sales: string;
  bkash_sales: string;
  nagad_sales: string;
  credit_sales: string;
  points_discount?: string;
  bill_discount?: string;
  expected_cash: string;
  bill_count: number;
};

export type Van = {
  id: string;
  name: string;
  plate_no: string | null;
  driver_name: string | null;
  is_active: boolean;
};

export type Delivery = {
  id: string;
  van_id: string;
  customer_id: string | null;
  sale_id: string | null;
  destination: string | null;
  status: string;
  note: string | null;
  created_at: string;
};

export type Branch = {
  id: string;
  name: string;
  code: string | null;
  address: string | null;
  phone: string | null;
  is_active: boolean;
};

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type ChatResponse = {
  reply: string;
  tools_used: { name: string; arguments: Record<string, unknown>; result_preview: string }[];
  provider: string;
};

export type AutomationSettings = {
  autopilot_enabled: boolean;
  auto_due_reminders: boolean;
  auto_daily_sms: boolean;
  auto_low_stock_alerts: boolean;
  auto_expiring_alerts: boolean;
  auto_reorder_draft: boolean;
  owner_phone: string | null;
};

export type AgentAction = {
  id: string;
  kind: string;
  mode: "auto" | "approval" | string;
  status: string;
  title: string;
  summary: string;
  payload?: Record<string, unknown> | null;
  result?: Record<string, unknown> | null;
  error_message?: string | null;
  created_at: string;
  decided_at?: string | null;
  executed_at?: string | null;
};

export type AutomationScanResult = {
  created: AgentAction[];
  auto_executed: AgentAction[];
  message: string;
};
