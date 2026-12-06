import { API_BASE } from "./config";
import { storageGet, storageSet } from "./storage";
import type {
  AgentAction,
  AutomationSettings,
  BillingOverview,
  ChatResponse,
  ChatTurn,
  Customer,
  CustomerHistoryItem,
  Delivery,
  PartyLedgerEntry,
  ExpiringItem,
  Invoice,
  LowStockItem,
  Plan,
  Product,
  Purchase,
  Sale,
  SalesSummary,
  Shift,
  ShiftSummary,
  Supplier,
  User,
  Van,
} from "./types";

const TOKEN_KEY = "dokan_mobile_token";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function getToken(): Promise<string | null> {
  return storageGet(TOKEN_KEY);
}

export async function setToken(value: string | null): Promise<void> {
  await storageSet(TOKEN_KEY, value);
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

async function request<T>(path: string, options: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (auth) {
    const t = await getToken();
    if (t) headers.set("Authorization", `Bearer ${t}`);
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), path.includes("/chat") ? 90000 : 25000);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: options.signal || ctrl.signal,
    });
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError";
    throw new ApiError(
      0,
      aborted ? `API timeout (${path})` : `Network error — cannot reach API (${API_BASE}).`,
    );
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new ApiError(res.status, await readError(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ access_token: string }>(
      "/api/v1/auth/login",
      { method: "POST", body: JSON.stringify({ email, password }) },
      false,
    ),

  signupShop: (body: {
    shop_name: string;
    owner_name: string;
    email: string;
    password: string;
    phone?: string;
  }) =>
    request<{ access_token: string }>(
      "/api/v1/auth/signup-shop",
      { method: "POST", body: JSON.stringify(body) },
      false,
    ),

  me: () => request<User>("/api/v1/auth/me"),

  inviteStaff: (body: { name?: string; email: string; role: "staff" | "manager" }) =>
    request<{ email: string; role: string; invite_url_hint: string }>("/api/v1/auth/invite", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  salesSummary: (from: string, to: string) =>
    request<SalesSummary>(`/api/v1/reports/sales-summary?from_date=${from}&to_date=${to}`),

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

  products: (q?: string, category?: string) => {
    const params = new URLSearchParams({ page_size: "100" });
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    return request<{ items: Product[]; total: number }>(`/api/v1/products?${params}`);
  },

  productCategories: () =>
    request<{ categories: string[] }>("/api/v1/products/meta/categories"),

  createProduct: (body: Record<string, unknown>) =>
    request<Product>("/api/v1/products", { method: "POST", body: JSON.stringify(body) }),

  scanProduct: (image_base64: string) =>
    request<{
      name: string;
      barcode: string | null;
      category_guess: string;
      retail_price: string;
      dealer_price: string;
      matched_product: { id: string; name: string } | null;
    }>("/api/v1/products/scan", {
      method: "POST",
      body: JSON.stringify({ image_base64 }),
    }),

  sales: (limit = 40) => request<Sale[]>(`/api/v1/sales?limit=${limit}`),

  saleByBill: (billNo: string) =>
    request<Sale>(`/api/v1/sales/by-bill/${encodeURIComponent(billNo)}`),

  reprintReceipt: (billNo: string) =>
    request<{ bill_no: string; payload: Record<string, unknown>; is_copy: boolean }>(
      `/api/v1/sales/by-bill/${encodeURIComponent(billNo)}/receipt`,
      { method: "POST" },
    ),

  createSale: (body: Record<string, unknown>) =>
    request<Sale>("/api/v1/sales", { method: "POST", body: JSON.stringify(body) }),

  syncSales: (body: Record<string, unknown>) =>
    request("/api/v1/sync/sales", { method: "POST", body: JSON.stringify(body) }),

  supplierLedger: (id: string) =>
    request<PartyLedgerEntry[]>(`/api/v1/suppliers/${id}/ledger`),

  createReturn: (body: Record<string, unknown>) =>
    request("/api/v1/returns", { method: "POST", body: JSON.stringify(body) }),

  createStockCount: (body: Record<string, unknown>) =>
    request("/api/v1/stock/counts", { method: "POST", body: JSON.stringify(body) }),

  customers: (area?: string) => {
    const q = area ? `?area=${encodeURIComponent(area)}` : "";
    return request<Customer[]>(`/api/v1/customers${q}`);
  },

  customerHistory: (id: string) =>
    request<CustomerHistoryItem[]>(`/api/v1/customers/${id}/history`),

  customerLedger: (id: string) =>
    request<PartyLedgerEntry[]>(`/api/v1/customers/${id}/ledger`),

  adjustStock: (body: Record<string, unknown>) =>
    request("/api/v1/stock/adjustments", { method: "POST", body: JSON.stringify(body) }),

  updateCustomer: (id: string, body: Partial<Customer>) =>
    request<Customer>(`/api/v1/customers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  collectDue: (id: string, body: Record<string, unknown>) =>
    request<Customer>(`/api/v1/customers/${id}/collections`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  dueReminders: () => request("/api/v1/customers/due-reminders/run", { method: "POST" }),

  suppliers: () => request<Supplier[]>("/api/v1/suppliers"),

  createSupplier: (body: Record<string, unknown>) =>
    request<Supplier>("/api/v1/suppliers", { method: "POST", body: JSON.stringify(body) }),

  paySupplier: (id: string, body: Record<string, unknown>) =>
    request(`/api/v1/suppliers/${id}/payments`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  purchases: () => request<Purchase[]>("/api/v1/purchases"),

  createPurchase: (body: Record<string, unknown>) =>
    request<Purchase>("/api/v1/purchases", { method: "POST", body: JSON.stringify(body) }),

  openShift: (openingCash: string) =>
    request<Shift>("/api/v1/shifts/open", {
      method: "POST",
      body: JSON.stringify({ opening_cash: openingCash }),
    }),

  myOpenShift: () => request<Shift | null>("/api/v1/shifts/mine/open"),

  shiftsToday: () =>
    request<{
      date: string;
      open_count: number;
      closed_count: number;
      shifts: {
        id: string;
        user_name: string;
        is_open: boolean;
        opening_cash: string;
        current_cash: string;
        counted_cash: string | null;
        difference: string | null;
        bill_count: number;
        opened_at: string;
        closed_at: string | null;
      }[];
    }>("/api/v1/shifts/today"),

  shiftSummary: (id: string) => request<ShiftSummary>(`/api/v1/shifts/${id}/summary`),

  closeShift: (id: string, countedCash: string, note?: string) =>
    request<Shift>(`/api/v1/shifts/${id}/close`, {
      method: "POST",
      body: JSON.stringify({ counted_cash: countedCash, note }),
    }),

  vans: () => request<Van[]>("/api/v1/logistics/vans"),

  createVan: (body: Record<string, unknown>) =>
    request<Van>("/api/v1/logistics/vans", { method: "POST", body: JSON.stringify(body) }),

  deliveries: () => request<Delivery[]>("/api/v1/logistics/deliveries"),

  createDelivery: (body: Record<string, unknown>) =>
    request<Delivery>("/api/v1/logistics/deliveries", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  commissionRules: () => request<unknown[]>("/api/v1/commissions/rules"),

  commissionEntries: () => request<unknown[]>("/api/v1/commissions/entries"),

  dailySms: (toPhone?: string) => {
    const q = toPhone ? `?to_phone=${encodeURIComponent(toPhone)}` : "";
    return request(`/api/v1/ops/sms/daily-summary${q}`, { method: "POST" });
  },

  sendOffers: (body: Record<string, unknown>) =>
    request("/api/v1/ops/sms/offers", { method: "POST", body: JSON.stringify(body) }),

  chat: (message: string, history: ChatTurn[]) =>
    request<ChatResponse>("/api/v1/chat", {
      method: "POST",
      body: JSON.stringify({ message, history }),
    }),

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
    request<{ created?: number }>("/api/v1/automation/scan", { method: "POST" }),

  approveAction: (id: string) =>
    request<AgentAction>(`/api/v1/automation/actions/${id}/approve`, { method: "POST" }),

  rejectAction: (id: string) =>
    request<AgentAction>(`/api/v1/automation/actions/${id}/reject`, { method: "POST" }),

  billingPlans: () => request<Plan[]>("/api/v1/billing/plans", undefined, false),

  billingOverview: () => request<BillingOverview>("/api/v1/billing/overview"),

  billingInvoices: () => request<Invoice[]>("/api/v1/billing/invoices"),

  generateInvoice: () =>
    request<Invoice>("/api/v1/billing/invoices/generate", { method: "POST" }),

  billingCheckout: (invoice_id: string, gateway = "sslcommerz") =>
    request<{
      payment_order_id: string;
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
};

export function money(v: string | number | undefined) {
  const n = Number(v ?? 0);
  return `৳${n.toFixed(2)}`;
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function monthStartISO() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}

export function deviceId() {
  return "expo-mobile";
}
