import type {
  AgentAction,
  AutomationScanResult,
  AutomationSettings,
  BillingOverview,
  Branch,
  BusinessTypeChangeRequest,
  CatalogImportPreview,
  CatalogImportRow,
  ChatResponse,
  ExpenseCategoryItem,
  ExpenseCategoryList,
  ExpenseSummary,
  InventoryValuation,
  ShopExpense,
  ShopFinanceSnapshot,
  ChatTurn,
  Coupon,
  CouponPreview,
  Customer,
  CustomerHistoryItem,
  Delivery,
  DueReminderResult,
  NotifyResult,
  OcrInvoiceResult,
  PartyLedgerEntry,
  SaleReturn,
  StockCount,
  Quotation,
  ExpiringItem,
  InsightsAnalytics,
  Invoice,
  LowStockItem,
  MoneyAccount,
  MoneyLedgerEntry,
  Plan,
  PlatformBusinessTypeChangeRequest,
  PlatformShop,
  PlatformStats,
  Product,
  Purchase,
  Sale,
  Variant,
  SalesSummary,
  Shift,
  ShiftSummary,
  ShiftsToday,
  Supplier,
  User,
  Van,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("dokan_token");
}

export function setToken(value: string | null) {
  if (typeof window === "undefined") return;
  if (value) localStorage.setItem("dokan_token", value);
  else localStorage.removeItem("dokan_token");
}

async function readError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail)) {
      return data.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join(", ");
    }
    return data.message || res.statusText;
  } catch {
    return res.statusText || "Request failed";
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  auth = true,
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (auth) {
    const t = getToken();
    if (t) headers.set("Authorization", `Bearer ${t}`);
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    if (res.status === 401 && auth && typeof window !== "undefined") {
      localStorage.removeItem("dokan_token");
      try {
        sessionStorage.removeItem("dokan_user_cache");
      } catch {
        /* ignore */
      }
      if (!window.location.pathname.startsWith("/login")) {
        window.location.assign("/login");
      }
    }
    throw new ApiError(res.status, await readError(res));
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ access_token: string; token_type: string }>(
      "/api/v1/auth/login",
      { method: "POST", body: JSON.stringify({ email, password }) },
      false,
    ),

  signupShop: (body: {
    shop_name: string;
    shop_slug?: string;
    owner_name: string;
    email: string;
    password: string;
    phone?: string;
    address?: string;
    division?: string;
    district?: string;
    upazila?: string;
    union_name?: string;
    business_type?: string;
  }) =>
    request<{ access_token: string; token_type: string }>(
      "/api/v1/auth/signup-shop",
      { method: "POST", body: JSON.stringify(body) },
      false,
    ),

  me: () => request<User>("/api/v1/auth/me"),

  applyBusinessTypeChange: (requested_type: string, reason: string) =>
    request<BusinessTypeChangeRequest>("/api/v1/auth/business-type-change-requests", {
      method: "POST",
      body: JSON.stringify({ requested_type, reason }),
    }),

  myBusinessTypeChangeRequests: () =>
    request<BusinessTypeChangeRequest[]>("/api/v1/auth/business-type-change-requests"),

  updateShopProfile: (body: {
    name?: string;
    phone?: string;
    address?: string;
    division?: string;
    district?: string;
    upazila?: string;
    union_name?: string;
    logo_url?: string | null;
    clear_logo?: boolean;
  }) => {
    // Prod API may not accept geo keys yet — send core fields first-class;
    // callers may also retry without geo on 422.
    const payload: Record<string, unknown> = {};
    if (body.name !== undefined) payload.name = body.name;
    if (body.phone !== undefined) payload.phone = body.phone;
    if (body.address !== undefined) payload.address = body.address;
    if (body.logo_url !== undefined) payload.logo_url = body.logo_url;
    if (body.clear_logo !== undefined) payload.clear_logo = body.clear_logo;
    if (body.division !== undefined) payload.division = body.division;
    if (body.district !== undefined) payload.district = body.district;
    if (body.upazila !== undefined) payload.upazila = body.upazila;
    if (body.union_name !== undefined) payload.union_name = body.union_name;
    return request<User>("/api/v1/auth/shop-profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  inviteStaff: (body: { name?: string; email: string; role: "staff" | "manager" }) =>
    request<{
      email: string;
      role: string;
      token: string;
      expires_at: string;
      invite_url_hint: string;
    }>("/api/v1/auth/invite", { method: "POST", body: JSON.stringify(body) }),

  acceptInvite: (body: { token: string; name: string; password: string }) =>
    request<{ access_token: string; token_type: string }>("/api/v1/auth/accept-invite", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  shopStaff: () => request<User[]>("/api/v1/auth/staff"),

  salesSummary: (from: string, to: string) =>
    request<SalesSummary>(
      `/api/v1/reports/sales-summary?from_date=${from}&to_date=${to}`,
    ),

  insightsAnalytics: (from: string, to: string, grain: "auto" | "day" | "month" = "auto") =>
    request<InsightsAnalytics>(
      `/api/v1/reports/analytics?from_date=${from}&to_date=${to}&grain=${grain}`,
    ),

  lowStock: () => request<LowStockItem[]>("/api/v1/reports/low-stock"),

  expiring: (withinDays = 30) =>
    request<ExpiringItem[]>(`/api/v1/reports/expiring?within_days=${withinDays}`),

  reorder: (coverDays = 14) =>
    request<{ suggestions: Record<string, unknown>[] }>(
      `/api/v1/reports/reorder?cover_days=${coverDays}`,
    ),

  seasonal: (season = "winter_start") =>
    request<{ items: Record<string, unknown>[] }>(
      `/api/v1/reports/seasonal?season=${encodeURIComponent(season)}`,
    ),

  products: (q?: string, lowStock?: boolean, category?: string, pageSize = 500) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (lowStock) params.set("low_stock", "true");
    if (category) params.set("category", category);
    params.set("page_size", String(pageSize));
    return request<{ items: Product[]; total: number }>(
      `/api/v1/products?${params.toString()}`,
    );
  },

  productCategories: () =>
    request<{ categories: string[] }>("/api/v1/products/meta/categories"),

  createProduct: (body: {
    name: string;
    category?: string;
    unit?: string;
    tracks_expiry?: boolean;
    description?: string;
    image_base64?: string;
    opening_cost_price?: string | number;
    opening_qty?: string | number;
    opening_expiry_date?: string | null;
    variants: {
      name: string;
      barcode?: string | null;
      retail_price: string | number;
      dealer_price: string | number;
      low_stock_threshold?: string | number;
    }[];
  }) =>
    request<Product>("/api/v1/products", { method: "POST", body: JSON.stringify(body) }),

  updateProduct: (
    productId: string,
    body: {
      name?: string;
      category?: string;
      unit?: string;
      tracks_expiry?: boolean;
      description?: string;
      image_base64?: string;
      barcode?: string | null;
      retail_price?: string | number;
      dealer_price?: string | number;
    },
  ) =>
    request<Product>(`/api/v1/products/${productId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  updateVariant: (
    variantId: string,
    body: {
      name?: string;
      barcode?: string | null;
      retail_price?: string | number;
      dealer_price?: string | number;
      low_stock_threshold?: string | number;
      is_active?: boolean;
    },
  ) =>
    request<Variant>(`/api/v1/products/variants/${variantId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  scanProduct: (image_base64: string) =>
    request<{
      provider: string;
      name: string;
      barcode: string | null;
      expiry_date: string | null;
      category_guess: string;
      retail_price: string;
      dealer_price: string;
      unit: string;
      tracks_expiry: boolean;
      image_phash: string;
      matched_product: {
        id: string;
        name: string;
        category: string | null;
        unit: string;
        distance: number;
        image_thumb: string | null;
      } | null;
      raw_notes: string | null;
    }>("/api/v1/products/scan", {
      method: "POST",
      body: JSON.stringify({ image_base64 }),
    }),

  customers: (area?: string) => {
    const q = area ? `?area=${encodeURIComponent(area)}` : "";
    return request<Customer[]>(`/api/v1/customers${q}`);
  },

  lookupCustomer: (phone?: string, email?: string) => {
    const params = new URLSearchParams();
    if (phone?.trim()) params.set("phone", phone.trim());
    if (email?.trim()) params.set("email", email.trim());
    return request<Customer | null>(`/api/v1/customers/lookup?${params.toString()}`);
  },

  updateCustomer: (id: string, body: Partial<Customer>) =>
    request<Customer>(`/api/v1/customers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  customerHistory: (id: string) =>
    request<CustomerHistoryItem[]>(`/api/v1/customers/${id}/history`),

  customerLedger: (id: string) =>
    request<PartyLedgerEntry[]>(`/api/v1/customers/${id}/ledger`),

  ensureDueLink: (id: string) =>
    request<{ due_token: string }>(`/api/v1/customers/${id}/due-link`, { method: "POST" }),

  collectDue: (id: string, body: unknown) =>
    request<Customer>(`/api/v1/customers/${id}/collections`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  dueReminders: () =>
    request<DueReminderResult[]>("/api/v1/customers/due-reminders/run", { method: "POST" }),

  notifyCustomer: (
    id: string,
    body: {
      channels: ("sms" | "email" | "whatsapp")[];
      kind?: "due" | "custom";
      message?: string;
      subject?: string;
    },
  ) =>
    request<NotifyResult>(`/api/v1/customers/${id}/notify`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  sales: (
    limit = 30,
    opts?: {
      offset?: number;
      from_date?: string;
      to_date?: string;
      method?: string;
      q?: string;
    },
  ) => {
    const params = new URLSearchParams();
    params.set("limit", String(limit));
    if (opts?.offset != null) params.set("offset", String(opts.offset));
    if (opts?.from_date) params.set("from_date", opts.from_date);
    if (opts?.to_date) params.set("to_date", opts.to_date);
    if (opts?.method) params.set("method", opts.method);
    if (opts?.q) params.set("q", opts.q);
    return request<Sale[]>(`/api/v1/sales?${params.toString()}`);
  },

  returns: (limit = 50) => request<SaleReturn[]>(`/api/v1/returns?limit=${limit}`),

  stockCounts: () => request<StockCount[]>(`/api/v1/stock/counts`),

  saleByBill: (billNo: string) =>
    request<Sale>(`/api/v1/sales/by-bill/${encodeURIComponent(billNo)}`),

  reprintReceipt: (billNo: string) =>
    request<{ bill_no: string; payload: Record<string, unknown>; is_copy: boolean }>(
      `/api/v1/sales/by-bill/${encodeURIComponent(billNo)}/receipt`,
      { method: "POST" },
    ),

  notifySale: (
    billNo: string,
    body: {
      channels: ("sms" | "email" | "whatsapp")[];
      phone?: string | null;
      email?: string | null;
    },
  ) =>
    request<NotifyResult>(
      `/api/v1/sales/by-bill/${encodeURIComponent(billNo)}/notify`,
      { method: "POST", body: JSON.stringify(body) },
    ),

  createSale: (body: unknown) =>
    request<Sale>("/api/v1/sales", { method: "POST", body: JSON.stringify(body) }),

  createReturn: (body: unknown) =>
    request("/api/v1/returns", { method: "POST", body: JSON.stringify(body) }),

  createStockCount: (body: unknown) =>
    request("/api/v1/stock/counts", { method: "POST", body: JSON.stringify(body) }),

  adjustStock: (body: unknown) =>
    request("/api/v1/stock/adjustments", { method: "POST", body: JSON.stringify(body) }),

  suppliers: () => request<Supplier[]>("/api/v1/suppliers"),

  createSupplier: (body: unknown) =>
    request<Supplier>("/api/v1/suppliers", { method: "POST", body: JSON.stringify(body) }),

  paySupplier: (id: string, body: unknown) =>
    request(`/api/v1/suppliers/${id}/payments`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  supplierLedger: (id: string) =>
    request<PartyLedgerEntry[]>(`/api/v1/suppliers/${id}/ledger`),

  coupons: () => request<Coupon[]>(`/api/v1/coupons`),

  createCoupon: (body: unknown) =>
    request<Coupon>("/api/v1/coupons", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateCoupon: (id: string, body: { is_active?: boolean; usage_limit?: number | null }) =>
    request<Coupon>(`/api/v1/coupons/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  previewCoupon: (code: string, bill: string | number) =>
    request<CouponPreview>(
      `/api/v1/coupons/preview?code=${encodeURIComponent(code)}&bill=${encodeURIComponent(String(bill))}`,
    ),

  createCustomer: (body: {
    name: string;
    phone: string;
    email: string;
    area?: string | null;
    division?: string | null;
    district?: string | null;
    upazila?: string | null;
    credit_limit?: string | number;
    opening_due?: string | number;
    offer_opt_in?: boolean;
  }) =>
    request<Customer>("/api/v1/customers", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  moneyAccounts: () =>
    request<{ accounts: MoneyAccount[]; total: string }>("/api/v1/money"),

  moneyLedger: (kind?: string, limit = 50) => {
    const q = new URLSearchParams({ limit: String(limit) });
    if (kind) q.set("kind", kind);
    return request<MoneyLedgerEntry[]>(`/api/v1/money/ledger?${q}`);
  },

  moneyTransfer: (body: {
    from_kind: string;
    to_kind: string;
    amount: string | number;
    note?: string | null;
  }) =>
    request<{ accounts: MoneyAccount[]; total: string }>("/api/v1/money/transfer", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  moneyAdjust: (body: { kind: string; balance: string | number; note?: string | null }) =>
    request<{ accounts: MoneyAccount[]; total: string }>("/api/v1/money/adjust", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  deactivateProduct: (productId: string) =>
    request<Product>(`/api/v1/products/${productId}`, { method: "DELETE" }),

  quotations: () => request<Quotation[]>("/api/v1/quotations"),

  createQuotation: (body: unknown) =>
    request<Quotation>("/api/v1/quotations", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  convertQuotation: (id: string, body: unknown) =>
    request<Sale>(`/api/v1/quotations/${id}/convert`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  generateBarcode: (variantId: string) =>
    request(`/api/v1/products/variants/${variantId}/generate-barcode`, { method: "POST" }),

  publicBill: (token: string) =>
    request(`/api/v1/public/bill/${encodeURIComponent(token)}`),

  publicDue: (token: string) =>
    request(`/api/v1/public/due/${encodeURIComponent(token)}`),

  purchases: () => request<Purchase[]>("/api/v1/purchases"),

  purchase: (id: string) => request<Purchase>(`/api/v1/purchases/${id}`),

  createPurchase: (body: unknown) =>
    request<Purchase>("/api/v1/purchases", { method: "POST", body: JSON.stringify(body) }),

  variantStock: (variantId: string) =>
    request<{
      variant_id: string;
      current_stock: string;
      batches: {
        batch_id: string;
        initial_qty: string;
        current_qty: string;
        cost_price: string;
        expiry_date: string | null;
        created_at?: string | null;
      }[];
    }>(`/api/v1/stock/variants/${variantId}`),

  expenseCategories: () => request<ExpenseCategoryList>("/api/v1/expenses/categories"),

  createExpenseCategory: (body: { label_en: string; label_bn?: string; code?: string }) =>
    request<ExpenseCategoryItem>("/api/v1/expenses/categories", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  deleteExpenseCategory: (id: string) =>
    request<void>(`/api/v1/expenses/categories/${id}`, { method: "DELETE" }),

  expenses: (fromDate?: string, toDate?: string, category?: string) => {
    const q = new URLSearchParams();
    if (fromDate) q.set("from_date", fromDate);
    if (toDate) q.set("to_date", toDate);
    if (category) q.set("category", category);
    const qs = q.toString();
    return request<ShopExpense[]>(`/api/v1/expenses${qs ? `?${qs}` : ""}`);
  },

  createExpense: (body: {
    category: string;
    title: string;
    amount: string | number;
    expense_date: string;
    payment_method?: string;
    note?: string;
  }) =>
    request<ShopExpense>("/api/v1/expenses", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  createInventoryLoss: (body: {
    variant_id: string;
    qty: string | number;
    reason: string;
    expense_date: string;
    note?: string;
  }) =>
    request<ShopExpense>("/api/v1/expenses/inventory-loss", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateExpense: (
    id: string,
    body: Partial<{
      category: string;
      title: string;
      amount: string | number;
      expense_date: string;
      payment_method: string;
      note: string;
    }>,
  ) =>
    request<ShopExpense>(`/api/v1/expenses/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  deleteExpense: (id: string) =>
    request<void>(`/api/v1/expenses/${id}`, { method: "DELETE" }),

  expenseSummary: (fromDate: string, toDate: string) =>
    request<ExpenseSummary>(
      `/api/v1/expenses/summary?from_date=${encodeURIComponent(fromDate)}&to_date=${encodeURIComponent(toDate)}`,
    ),

  inventoryValue: () => request<InventoryValuation>("/api/v1/expenses/inventory-value"),

  financeSnapshot: () => request<ShopFinanceSnapshot>("/api/v1/expenses/finance-snapshot"),

  openShift: (openingCash: string) =>
    request<Shift>("/api/v1/shifts/open", {
      method: "POST",
      body: JSON.stringify({ opening_cash: openingCash }),
    }),

  myOpenShift: () => request<Shift | null>("/api/v1/shifts/mine/open"),

  shiftsToday: () => request<ShiftsToday>("/api/v1/shifts/today"),

  shiftSummary: (id: string) => request<ShiftSummary>(`/api/v1/shifts/${id}/summary`),

  closeShift: (id: string, countedCash: string, note?: string) =>
    request<Shift>(`/api/v1/shifts/${id}/close`, {
      method: "POST",
      body: JSON.stringify({ counted_cash: countedCash, note }),
    }),

  branches: () => request<Branch[]>("/api/v1/branches"),

  createBranch: (body: { name: string; code?: string | null; address?: string | null; phone?: string | null }) =>
    request<Branch>("/api/v1/branches", { method: "POST", body: JSON.stringify(body) }),

  vans: () => request<Van[]>("/api/v1/logistics/vans"),

  createVan: (body: unknown) =>
    request<Van>("/api/v1/logistics/vans", { method: "POST", body: JSON.stringify(body) }),

  deliveries: () => request<Delivery[]>("/api/v1/logistics/deliveries"),

  createDelivery: (body: unknown) =>
    request<Delivery>("/api/v1/logistics/deliveries", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateDelivery: (id: string, body: unknown) =>
    request<Delivery>(`/api/v1/logistics/deliveries/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  commissionRules: () => request("/api/v1/commissions/rules"),

  createCommissionRule: (body: unknown) =>
    request("/api/v1/commissions/rules", { method: "POST", body: JSON.stringify(body) }),

  commissionEntries: () => request("/api/v1/commissions/entries"),

  dailySms: (toPhone?: string) => {
    const q = toPhone ? `?to_phone=${encodeURIComponent(toPhone)}` : "";
    return request(`/api/v1/ops/sms/daily-summary${q}`, { method: "POST" });
  },

  sendOffers: (body: unknown) =>
    request("/api/v1/ops/sms/offers", { method: "POST", body: JSON.stringify(body) }),

  importCsv: (body: unknown) =>
    request<Purchase>("/api/v1/ops/purchases/import-csv", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  previewPurchaseImportFile: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<CatalogImportPreview>("/api/v1/ops/purchases/import-file/preview", {
      method: "POST",
      body: fd,
    });
  },

  commitPurchaseImportFile: (body: {
    supplier_id: string;
    invoice_no: string;
    invoice_date: string;
    rows: CatalogImportRow[];
  }) =>
    request<Purchase>("/api/v1/ops/purchases/import-file/commit", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  ocrInvoice: (body: { text?: string | null; image_base64?: string | null }) =>
    request<OcrInvoiceResult>("/api/v1/ops/invoices/ocr", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  syncSales: (body: unknown) =>
    request("/api/v1/sync/sales", { method: "POST", body: JSON.stringify(body) }),

  chat: (message: string, history: ChatTurn[]) => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 90_000);
    return request<ChatResponse>("/api/v1/chat", {
      method: "POST",
      body: JSON.stringify({ message, history }),
      signal: ctrl.signal,
    }).finally(() => window.clearTimeout(timer));
  },

  automationSettings: () => request<AutomationSettings>("/api/v1/automation/settings"),

  updateAutomationSettings: (body: Partial<AutomationSettings>) =>
    request<AutomationSettings>("/api/v1/automation/settings", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  automationActions: (status?: string) => {
    const q = status ? `?status=${encodeURIComponent(status)}` : "";
    return request<AgentAction[]>(`/api/v1/automation/actions${q}`);
  },

  automationScan: () =>
    request<AutomationScanResult>("/api/v1/automation/scan", { method: "POST" }),

  approveAction: (id: string) =>
    request<AgentAction>(`/api/v1/automation/actions/${id}/approve`, { method: "POST" }),

  rejectAction: (id: string) =>
    request<AgentAction>(`/api/v1/automation/actions/${id}/reject`, { method: "POST" }),

  billingPlans: () => request<Plan[]>("/api/v1/billing/plans", undefined, false),

  billingOverview: (month?: string) => {
    const q = month ? `?month=${encodeURIComponent(month)}` : "";
    return request<BillingOverview>(`/api/v1/billing/overview${q}`);
  },

  billingInvoices: () => request<Invoice[]>("/api/v1/billing/invoices"),

  generateInvoice: (month?: string) => {
    const q = month ? `?month=${encodeURIComponent(month)}` : "";
    return request<Invoice>(`/api/v1/billing/invoices/generate${q}`, { method: "POST" });
  },

  billingCheckout: (invoice_id: string, gateway = "sslcommerz") =>
    request<{
      payment_order_id: string;
      gateway: string;
      amount_bdt: string;
      status: string;
      checkout_url: string;
      message: string;
    }>("/api/v1/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ invoice_id, gateway }),
    }),

  billingSandboxConfirm: (paymentOrderId: string) =>
    request<Invoice>(`/api/v1/billing/sandbox/confirm/${paymentOrderId}`, {
      method: "POST",
    }),

  changePlan: (planCode: string) =>
    request<BillingOverview>(`/api/v1/billing/change-plan/${planCode}`, { method: "POST" }),

  platformStats: () => request<PlatformStats>("/api/v1/platform/stats"),

  platformShops: (q?: string) => {
    const qs = q ? `?q=${encodeURIComponent(q)}` : "";
    return request<PlatformShop[]>(`/api/v1/platform/shops${qs}`);
  },

  platformGrantFree: (shopId: string, body: { free_forever?: boolean; is_comped?: boolean }) =>
    request<PlatformShop>(`/api/v1/platform/shops/${shopId}/grant-free`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  platformSetPlan: (shopId: string, plan_code: string) =>
    request<PlatformShop>(`/api/v1/platform/shops/${shopId}/plan`, {
      method: "POST",
      body: JSON.stringify({ plan_code }),
    }),

  platformSetStatus: (shopId: string, status: string) =>
    request<PlatformShop>(`/api/v1/platform/shops/${shopId}/status`, {
      method: "POST",
      body: JSON.stringify({ status }),
    }),

  platformExtendAccess: (shopId: string, days: number) =>
    request<PlatformShop>(`/api/v1/platform/shops/${shopId}/extend-access`, {
      method: "POST",
      body: JSON.stringify({ days }),
    }),

  platformSetFeatures: (
    shopId: string,
    features: Partial<{
      pos: boolean;
      ai_chat: boolean;
      rag: boolean;
      sms: boolean;
      mobile: boolean;
      storefront: boolean;
    }>,
  ) =>
    request<PlatformShop>(`/api/v1/platform/shops/${shopId}/features`, {
      method: "PATCH",
      body: JSON.stringify(features),
    }),

  platformSetBusinessType: (shopId: string, business_type: string, admin_note?: string) =>
    request<PlatformShop>(`/api/v1/platform/shops/${shopId}/business-type`, {
      method: "POST",
      body: JSON.stringify({ business_type, admin_note }),
    }),

  platformBusinessTypeRequests: (status = "pending") => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return request<PlatformBusinessTypeChangeRequest[]>(
      `/api/v1/platform/business-type-change-requests${qs}`,
    );
  },

  platformReviewBusinessTypeRequest: (
    requestId: string,
    body: { approve: boolean; admin_note?: string },
  ) =>
    request<PlatformBusinessTypeChangeRequest>(
      `/api/v1/platform/business-type-change-requests/${requestId}/review`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),

  platformShopInvoices: (shopId: string) =>
    request<Invoice[]>(`/api/v1/platform/shops/${shopId}/invoices`),

  platformGenerateInvoice: (shopId: string) =>
    request<Invoice>(`/api/v1/platform/shops/${shopId}/invoices/generate`, { method: "POST" }),

  platformMarkPaid: (shopId: string, invoiceId: string) =>
    request<Invoice>(`/api/v1/platform/shops/${shopId}/invoices/${invoiceId}/mark-paid`, {
      method: "POST",
    }),
};

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function monthStartISO() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}

export function money(v: string | number | undefined) {
  const n = Number(v || 0);
  return `৳${n.toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;
}

export function deviceId() {
  if (typeof window === "undefined") return "server";
  const key = "dokan_device_id";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}
