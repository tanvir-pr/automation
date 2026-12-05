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

export type ShopFeatures = {
  pos: boolean;
  ai_chat: boolean;
  rag: boolean;
  sms: boolean;
  mobile: boolean;
  storefront: boolean;
};

export type BillingOverview = {
  shop_id: string;
  shop_name: string;
  status: string;
  is_comped: boolean;
  free_until: string | null;
  access_ends_at?: string | null;
  access_active?: boolean;
  days_remaining?: number | null;
  features?: ShopFeatures | null;
  features_effective?: ShopFeatures | null;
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

export type BusinessType =
  | "grocery"
  | "pharmacy"
  | "wholesale"
  | "clothing"
  | "footwear"
  | "electronics"
  | "hardware"
  | "fcommerce"
  | "agro";

export type PlatformShop = {
  id: string;
  name: string;
  slug: string;
  status: string;
  business_type?: BusinessType | string;
  is_comped: boolean;
  free_until: string | null;
  access_ends_at?: string | null;
  access_active?: boolean;
  days_remaining?: number | null;
  features?: ShopFeatures;
  features_effective?: ShopFeatures;
  billing_email: string | null;
  phone: string | null;
  plan_id: string | null;
  plan_code: string | null;
  plan_name: string | null;
  created_at: string;
  open_invoice_total_bdt: string | null;
};

export type BusinessTypeChangeRequest = {
  id: string;
  shop_id: string;
  current_type: BusinessType | string;
  requested_type: BusinessType | string;
  reason: string;
  status: string;
  admin_note?: string | null;
  created_at: string;
  reviewed_at?: string | null;
};

export type PlatformBusinessTypeChangeRequest = BusinessTypeChangeRequest & {
  shop_name: string;
  shop_slug: string;
};

export type ShopBrief = {
  id: string;
  name: string;
  slug: string;
  status: string;
  business_type?: BusinessType | string;
  phone?: string | null;
  address?: string | null;
  division?: string | null;
  district?: string | null;
  upazila?: string | null;
  union_name?: string | null;
  logo_url?: string | null;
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
  bank?: string;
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

export type BestsellerItem = {
  variant_id: string;
  product_name: string;
  variant_name: string;
  category: string;
  qty_sold: string;
  revenue: string;
  est_profit: string;
};

export type CategorySalesItem = {
  category: string;
  qty_sold: string;
  revenue: string;
  est_profit: string;
  share_pct: string;
};

export type TrendPoint = {
  period: string;
  sales: string;
  profit: string;
  bill_count: number;
  purchases: string;
  costs: string;
};

export type WeekdayPoint = {
  weekday: number;
  label: string;
  sales: string;
  bill_count: number;
};

export type NamedAmount = {
  name: string;
  amount: string;
};

export type ReturnsSummary = {
  return_count: number;
  qty_returned: string;
  refund_amount: string;
  damaged_count: number;
  damaged_refund: string;
};

export type InvestVsProfit = {
  stock_at_cost: string;
  stock_at_sell: string;
  purchases_in_period: string;
  sales: string;
  gross_profit: string;
  operating_costs: string;
  inventory_loss: string;
  returns_refund: string;
  net_profit: string;
  gross_margin_pct: string;
  roi_on_stock_pct: string;
  roi_on_purchases_pct: string;
};

export type InsightsAnalytics = {
  from_date: string;
  to_date: string;
  grain: string;
  bestsellers: BestsellerItem[];
  by_category: CategorySalesItem[];
  trend: TrendPoint[];
  by_weekday: WeekdayPoint[];
  payment_mix: NamedAmount[];
  invest_vs_profit: InvestVsProfit;
  returns: ReturnsSummary;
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
  division?: string | null;
  district?: string | null;
  upazila?: string | null;
  credit_limit: string;
  offer_opt_in: boolean;
  loyalty_points: number;
  current_due: string;
  due_token?: string | null;
};

export type CustomerHistoryItem = {
  sale_id: string;
  bill_no: string;
  total: string;
  created_at: string;
};

export type PartyLedgerEntry = {
  id: string;
  kind: "credit" | "collection" | string;
  label: string;
  bill_no: string | null;
  method: string | null;
  amount: string;
  balance_after: string;
  created_at: string;
  note: string | null;
};

export type InvoiceDelivery = {
  sms_sent: boolean;
  email_sent: boolean;
  phone: string | null;
  email: string | null;
  detail: string | null;
};

export type Coupon = {
  id: string;
  code: string;
  discount_type: "percent" | "fixed" | string;
  value: string;
  min_bill: string;
  max_discount: string | null;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  used_count: number;
  is_active: boolean;
  created_at: string;
};

export type CouponPreview = {
  code: string;
  discount: string;
  discount_type: string;
  value: string;
};

export type Quotation = {
  id: string;
  quote_no: string;
  customer_id: string | null;
  customer_name: string | null;
  status: string;
  subtotal: string;
  discount: string;
  total: string;
  note: string | null;
  valid_until: string | null;
  converted_sale_id: string | null;
  created_at: string;
  items: {
    id: string;
    variant_id: string;
    qty: string;
    unit_price: string;
    discount: string;
    product_name?: string | null;
    variant_name?: string | null;
  }[];
};

export type SaleReturn = {
  id: string;
  sale_id: string;
  sale_item_id: string;
  variant_id: string;
  batch_id?: string | null;
  qty: string;
  reason?: string | null;
  is_damaged: boolean;
  refund_amount: string;
  created_at: string;
  bill_no?: string | null;
  product_name?: string | null;
  variant_name?: string | null;
};

export type StockCount = {
  id: string;
  note?: string | null;
  created_at: string;
  lines: {
    id: string;
    variant_id: string;
    expected_qty: string;
    counted_qty: string;
    difference: string;
  }[];
};

export type Sale = {
  id: string;
  bill_no: string;
  customer_id: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  user_id: string;
  shift_id?: string | null;
  subtotal: string;
  discount: string;
  points_discount?: string;
  points_redeemed?: number;
  total: string;
  public_token?: string | null;
  created_at: string;
  items: {
    id: string;
    variant_id: string;
    qty: string;
    unit_price: string;
    discount: string;
    product_name?: string | null;
    variant_name?: string | null;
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

export type MoneyAccount = {
  id: string;
  kind: string;
  name: string;
  balance: string;
  is_system: boolean;
};

export type MoneyLedgerEntry = {
  id: string;
  account_id: string;
  account_kind?: string | null;
  account_name?: string | null;
  delta: string;
  balance_after: string;
  ref_type: string;
  ref_id?: string | null;
  note?: string | null;
  created_at: string;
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
  created_at?: string;
  branch_id?: string | null;
  batches: {
    id: string;
    variant_id: string;
    initial_qty: string;
    cost_price: string;
    expiry_date: string | null;
  }[];
};

export type DueReminderResult = {
  customer_id: string;
  phone?: string | null;
  email?: string | null;
  due: string;
  sms_log_id?: string | null;
  sms_sent?: boolean;
  email_sent?: boolean;
  body: string;
};

export type NotifyResult = {
  sms_sent: boolean;
  email_sent: boolean;
  wa_url?: string | null;
  detail: string;
};

export type CatalogImportRow = {
  row_number: number;
  name?: string | null;
  barcode?: string | null;
  qty?: string | null;
  cost_price?: string | null;
  retail_price?: string | null;
  dealer_price?: string | null;
  expiry_date?: string | null;
  unit?: string | null;
  category?: string | null;
  size?: string | null;
  color?: string | null;
  pack?: string | null;
  grade?: string | null;
  spec?: string | null;
  action: string;
  matched_variant_id?: string | null;
  matched_product_id?: string | null;
  errors: string[];
  ok: boolean;
};

export type CatalogImportPreview = {
  business_type: string;
  required_columns: string[];
  optional_columns: string[];
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  can_import: boolean;
  rows: CatalogImportRow[];
};

export type OcrInvoiceLine = {
  name: string;
  qty?: string | null;
  cost_price?: string | null;
  barcode?: string | null;
  expiry_date?: string | null;
  matched_variant_id?: string | null;
  matched_label?: string | null;
  match_kind?: string | null;
};

export type OcrInvoiceResult = {
  provider: string;
  lines: OcrInvoiceLine[];
  raw_notes?: string | null;
  matched_count?: number;
  unmatched_count?: number;
};

export type ExpenseCategoryItem = {
  id?: string | null;
  code: string;
  label_en: string;
  label_bn: string;
  source: "builtin" | "custom" | string;
  is_active?: boolean;
};

export type ExpenseCategoryList = {
  items: ExpenseCategoryItem[];
  loss_reasons: string[];
  categories: string[];
};

export type ShopExpense = {
  id: string;
  category: string;
  title: string;
  amount: string;
  expense_date: string;
  payment_method: string | null;
  note: string | null;
  reason?: string | null;
  variant_id?: string | null;
  product_name?: string | null;
  variant_name?: string | null;
  qty?: string | null;
  unit_cost?: string | null;
  created_at: string;
};

export type ExpenseSummary = {
  from_date: string;
  to_date: string;
  total_amount: string;
  loss_amount: string;
  operating_amount: string;
  by_category: { category: string; total: string; count: number }[];
};

export type InventoryValuation = {
  sku_count: number;
  total_qty: string;
  stock_at_cost: string;
  stock_at_sell: string;
  estimated_margin: string;
};

export type ShopFinanceSnapshot = {
  inventory: InventoryValuation;
  expenses_month: ExpenseSummary;
  expenses_today: ExpenseSummary;
};

export type Shift = {
  id: string;
  user_id: string;
  user_name?: string | null;
  opened_at: string;
  closed_at: string | null;
  opening_cash: string;
  is_open?: boolean;
  cash_closing: {
    expected_cash: string;
    counted_cash: string;
    difference: string;
    note: string | null;
  } | null;
};

export type ShiftSummary = {
  shift_id: string;
  user_id?: string | null;
  user_name?: string | null;
  opening_cash: string;
  cash_sales: string;
  bkash_sales: string;
  nagad_sales: string;
  bank_sales?: string;
  credit_sales: string;
  points_discount?: string;
  bill_discount?: string;
  expected_cash: string;
  current_cash?: string;
  bill_count: number;
  is_open?: boolean;
};

export type ShiftTodayItem = {
  id: string;
  user_id: string;
  user_name: string;
  opened_at: string;
  closed_at: string | null;
  is_open: boolean;
  opening_cash: string;
  current_cash: string;
  counted_cash: string | null;
  difference: string | null;
  cash_sales: string;
  bill_count: number;
};

export type ShiftsToday = {
  date: string;
  open_count: number;
  closed_count: number;
  shifts: ShiftTodayItem[];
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
  owner_email?: string | null;
  alert_sms?: boolean;
  alert_email?: boolean;
  auto_daily_email?: boolean;
  auto_due_email?: boolean;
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
