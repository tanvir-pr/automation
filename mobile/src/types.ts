export type User = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "manager" | "staff";
  shop_id?: string;
  shop?: { id: string; name: string; slug: string; status: string } | null;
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

export type Sale = {
  id: string;
  bill_no: string;
  total: string;
  subtotal?: string;
  discount?: string;
  created_at?: string;
  customer_name?: string | null;
  payment_status?: string;
  payments?: { id: string; method: string; amount: string; txn_id?: string | null }[];
  items?: { id: string; variant_id: string; qty: string; unit_price: string }[];
};

export type SalesSummary = {
  total_sales: string;
  estimated_profit?: string;
  bill_count?: number;
  total_points_discount?: string;
};

export type LowStockItem = {
  product_name: string;
  variant_name: string;
  current_stock: string;
  low_stock_threshold: string;
};

export type ExpiringItem = {
  product_name: string;
  variant_name: string;
  expiry_date: string;
  qty: string;
};

export type Customer = {
  id: string;
  name: string;
  phone: string | null;
  email?: string | null;
  area?: string | null;
  due_balance?: string;
  current_due?: string;
  credit_limit?: string;
  loyalty_points?: number;
  offer_opt_in?: boolean;
};

export type PartyLedgerEntry = {
  id: string;
  kind: string;
  label: string;
  bill_no: string | null;
  method: string | null;
  amount: string;
  balance_after: string;
  created_at: string;
  note: string | null;
};

export type CustomerHistoryItem = {
  id?: string;
  sale_id?: string;
  bill_no?: string;
  total?: string;
  kind?: string;
  amount?: string;
  note?: string;
  created_at?: string;
};

export type Supplier = {
  id: string;
  name: string;
  phone?: string | null;
  balance?: string;
};

export type Purchase = {
  id: string;
  supplier_name?: string;
  total?: string;
  status?: string;
  created_at?: string;
};

export type Shift = {
  id: string;
  user_id?: string;
  user_name?: string | null;
  opened_at?: string;
  closed_at?: string | null;
  opening_cash?: string;
  is_open?: boolean;
  status?: string;
};

export type ShiftSummary = {
  opening_cash?: string;
  cash_sales?: string;
  expected_cash?: string;
  current_cash?: string;
  sales_total?: string;
  bill_count?: number;
};

export type Invoice = {
  id: string;
  billing_month: string;
  total_bdt: string;
  status: string;
};

export type Plan = {
  code: string;
  name: string;
  price_bdt: string;
};

export type BillingOverview = {
  shop_name: string;
  plan_code?: string;
  access_active?: boolean;
  access_ends_at?: string | null;
  days_remaining?: number | null;
  open_invoice_id?: string | null;
  features_effective?: Record<string, boolean>;
  features?: Record<string, boolean>;
  invoices?: Invoice[];
};

export type AgentAction = {
  id: string;
  title?: string;
  kind?: string;
  status: string;
  summary?: string;
};

export type AutomationSettings = {
  enabled?: boolean;
  low_stock_alerts?: boolean;
  due_reminders?: boolean;
};

export type Delivery = {
  id: string;
  status: string;
  area?: string | null;
  van_name?: string | null;
};

export type Van = {
  id: string;
  name: string;
  plate?: string | null;
};

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type ChatResponse = { reply: string; actions?: unknown[] };
