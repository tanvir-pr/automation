export type User = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "manager" | "staff";
  shop_id?: string;
  shop?: {
    id: string;
    name: string;
    slug: string;
    status: string;
    business_type?: string;
    phone?: string | null;
    address?: string | null;
    division?: string | null;
    district?: string | null;
    upazila?: string | null;
    union_name?: string | null;
    logo_url?: string | null;
  } | null;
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
  points_discount?: string;
  points_redeemed?: number;
  created_at?: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  payment_status?: string;
  payments?: { id: string; method: string; amount: string; txn_id?: string | null }[];
  items?: {
    id: string;
    variant_id: string;
    qty: string;
    unit_price: string;
    discount?: string;
    product_name?: string | null;
    variant_name?: string | null;
  }[];
  loyalty?: {
    points_redeemed: number;
    points_earned: number;
    points_balance: number;
    points_discount: string;
  } | null;
};

export type SalesSummary = {
  total_sales: string;
  estimated_profit?: string;
  bill_count?: number;
  total_points_discount?: string;
  total_discount?: string;
  cash?: string;
  bkash?: string;
  nagad?: string;
  bank?: string;
  credit?: string;
};

export type InsightsAnalytics = {
  from_date: string;
  to_date: string;
  grain: string;
  bestsellers: {
    variant_id: string;
    product_name: string;
    variant_name: string;
    category: string;
    qty_sold: string;
    revenue: string;
    est_profit: string;
  }[];
  by_category: {
    category: string;
    qty_sold: string;
    revenue: string;
    est_profit: string;
    share_pct: string;
  }[];
  trend: {
    period: string;
    sales: string;
    profit: string;
    bill_count: number;
    purchases: string;
    costs: string;
  }[];
  by_weekday: {
    weekday: number;
    label: string;
    sales: string;
    bill_count: number;
  }[];
  payment_mix: { name: string; amount: string }[];
  invest_vs_profit: {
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
  returns: {
    return_count: number;
    qty_returned: string;
    refund_amount: string;
    damaged_count: number;
    damaged_refund: string;
  };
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

export type Supplier = {
  id: string;
  name: string;
  phone?: string | null;
  balance?: string;
  current_due?: string;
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
  destination?: string | null;
  area?: string | null;
  sale_id?: string | null;
  van_id?: string | null;
  van_name?: string | null;
  note?: string | null;
};

export type Van = {
  id: string;
  name: string;
  plate?: string | null;
  plate_no?: string | null;
};

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type ToolInvocation = {
  name: string;
  arguments: Record<string, unknown>;
  result_preview: string;
};
export type ChatResponse = {
  reply: string;
  tools_used?: ToolInvocation[];
  provider?: string;
  actions?: unknown[];
};

export type Coupon = {
  id: string;
  code: string;
  discount_type: "percent" | "fixed" | string;
  value: string;
  min_bill: string;
  usage_limit: number | null;
  used_count: number;
  is_active: boolean;
};

export type CouponPreview = {
  code: string;
  discount: string;
};

export type Quotation = {
  id: string;
  quote_no: string;
  customer_name: string | null;
  status: string;
  total: string;
  converted_sale_id: string | null;
  created_at: string;
  items: {
    id: string;
    variant_id: string;
    qty: string;
    unit_price: string;
    product_name?: string | null;
    variant_name?: string | null;
  }[];
};

export type ExpenseCategoryItem = {
  id?: string | null;
  code: string;
  label_en: string;
  label_bn: string;
  source: string;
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
  product_name?: string | null;
  qty?: string | null;
};

export type ExpenseSummary = {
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

export type Branch = {
  id: string;
  name: string;
  code?: string | null;
  address?: string | null;
  phone?: string | null;
};
