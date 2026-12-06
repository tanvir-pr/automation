const API = process.env.API_BASE || "https://dokan-auto-api.vercel.app";

const results = [];

async function test(name, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    results.push({ ok: true, name, ms: Date.now() - t0, detail: String(detail ?? "ok") });
  } catch (e) {
    results.push({
      ok: false,
      name,
      ms: Date.now() - t0,
      detail: e?.message || String(e),
    });
  }
}

async function req(path, { method = "GET", body, token, auth = true, origin } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg =
      typeof data === "object" && data?.detail
        ? typeof data.detail === "string"
          ? data.detail
          : JSON.stringify(data.detail)
        : `${res.status} ${text.slice(0, 180)}`;
    const err = new Error(msg);
    err.status = res.status;
    err.headers = res.headers;
    throw err;
  }
  return { data, headers: res.headers, status: res.status };
}

const today = new Date().toISOString().slice(0, 10);
const monthStart = `${today.slice(0, 8)}01`;
let token = "";
let variantId = "";
let billNo = "";

await test("health", async () => {
  const { data } = await req("/health", { auth: false });
  return data.status || JSON.stringify(data);
});

await test("login", async () => {
  const { data } = await req("/api/v1/auth/login", {
    method: "POST",
    auth: false,
    body: { email: "admin@dokan.example", password: "Admin123!" },
  });
  token = data.access_token;
  return `token_len=${token.length}`;
});

await test("cors_origin", async () => {
  const { headers, status } = await req("/api/v1/auth/login", {
    method: "POST",
    auth: false,
    origin: "http://localhost:8081",
    body: { email: "admin@dokan.example", password: "Admin123!" },
  });
  const allow = headers.get("access-control-allow-origin");
  if (allow !== "http://localhost:8081") throw new Error(`allow-origin=${allow} status=${status}`);
  return "allow-origin ok";
});

await test("me", async () => {
  const { data } = await req("/api/v1/auth/me", { token });
  return `${data.email} role=${data.role}`;
});

await test("billing_overview", async () => {
  const { data } = await req("/api/v1/billing/overview", { token });
  return `shop=${data.shop_name} access=${data.access_active} days=${data.days_remaining}`;
});

await test("billing_plans", async () => {
  const { data } = await req("/api/v1/billing/plans", { auth: false });
  return `count=${data.length}`;
});

await test("billing_invoices", async () => {
  const { data } = await req("/api/v1/billing/invoices", { token });
  return `count=${data.length}`;
});

await test("products", async () => {
  const { data } = await req("/api/v1/products?page_size=20", { token });
  return `total=${data.total} items=${data.items.length}`;
});

await test("sales_list", async () => {
  const { data } = await req("/api/v1/sales?limit=10", { token });
  return `count=${data.length}`;
});

await test("sales_summary_today", async () => {
  const { data } = await req(
    `/api/v1/reports/sales-summary?from_date=${today}&to_date=${today}`,
    { token },
  );
  return `sales=${data.total_sales} bills=${data.bill_count}`;
});

await test("sales_summary_month", async () => {
  const { data } = await req(
    `/api/v1/reports/sales-summary?from_date=${monthStart}&to_date=${today}`,
    { token },
  );
  return `sales=${data.total_sales}`;
});

await test("low_stock", async () => {
  const { data } = await req("/api/v1/reports/low-stock", { token });
  return `count=${data.length}`;
});

await test("expiring", async () => {
  const { data } = await req("/api/v1/reports/expiring?within_days=30", { token });
  return `count=${data.length}`;
});

await test("reorder", async () => {
  const { data } = await req("/api/v1/reports/reorder?cover_days=14", { token });
  return `suggestions=${(data.suggestions || []).length}`;
});

await test("seasonal", async () => {
  const { data } = await req("/api/v1/reports/seasonal?season=winter_start", { token });
  return `items=${(data.items || []).length}`;
});

await test("customers", async () => {
  const { data } = await req("/api/v1/customers", { token });
  return `count=${data.length}`;
});

await test("suppliers", async () => {
  const { data } = await req("/api/v1/suppliers", { token });
  return `count=${data.length}`;
});

await test("purchases", async () => {
  const { data } = await req("/api/v1/purchases", { token });
  return `count=${data.length}`;
});

await test("shift_open", async () => {
  const { data } = await req("/api/v1/shifts/mine/open", { token });
  return data ? `id=${data.id}` : "none";
});

await test("vans", async () => {
  const { data } = await req("/api/v1/logistics/vans", { token });
  return `count=${data.length}`;
});

await test("deliveries", async () => {
  const { data } = await req("/api/v1/logistics/deliveries", { token });
  return `count=${data.length}`;
});

await test("commission_rules", async () => {
  const { data } = await req("/api/v1/commissions/rules", { token });
  return `count=${data.length}`;
});

await test("commission_entries", async () => {
  const { data } = await req("/api/v1/commissions/entries", { token });
  return `count=${data.length}`;
});

await test("automation_settings", async () => {
  const { data } = await req("/api/v1/automation/settings", { token });
  return `enabled=${data.enabled}`;
});

await test("automation_actions", async () => {
  const { data } = await req("/api/v1/automation/actions?status=pending", { token });
  return `count=${data.length}`;
});

await test("create_product", async () => {
  const { data } = await req("/api/v1/products", {
    method: "POST",
    token,
    body: {
      name: `Mobile Test ${Math.floor(Math.random() * 99999)}`,
      category: "Test",
      opening_cost_price: "10",
      opening_qty: "5",
      variants: [{ name: "Default", retail_price: "50", dealer_price: "40" }],
    },
  });
  variantId = data.variants?.[0]?.id;
  return `product=${data.name} variant=${variantId}`;
});

await test("create_sale", async () => {
  if (!variantId) throw new Error("no variant");
  const { data } = await req("/api/v1/sales", {
    method: "POST",
    token,
    body: {
      items: [{ variant_id: variantId, qty: "1", use_dealer_price: false, discount: "0" }],
      discount: "0",
      device_id: "expo-mobile-test",
      payments: [{ method: "cash", amount: "50" }],
    },
  });
  billNo = data.bill_no;
  return `bill=${data.bill_no} total=${data.total}`;
});

await test("sale_by_bill", async () => {
  if (!billNo) throw new Error("no bill");
  const { data } = await req(`/api/v1/sales/by-bill/${encodeURIComponent(billNo)}`, { token });
  return `bill=${data.bill_no} total=${data.total}`;
});

await test("product_scan", async () => {
  const img =
    "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGfAP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//Z";
  const { data } = await req("/api/v1/products/scan", {
    method: "POST",
    token,
    body: { image_base64: img },
  });
  return `name=${data.name} provider=${data.provider || "?"}`;
});

await test("chat", async () => {
  const { data } = await req("/api/v1/chat", {
    method: "POST",
    token,
    body: { message: "Reply with only: OK", history: [] },
  });
  return `reply_len=${(data.reply || "").length}`;
});

await test("create_supplier", async () => {
  const { data } = await req("/api/v1/suppliers", {
    method: "POST",
    token,
    body: { name: `Supplier ${Math.floor(Math.random() * 9999)}`, phone: "01700000000" },
  });
  return `id=${data.id} name=${data.name}`;
});

await test("open_or_reuse_shift", async () => {
  const open = await req("/api/v1/shifts/mine/open", { token });
  if (open.data?.id) return `already=${open.data.id}`;
  const { data } = await req("/api/v1/shifts/open", {
    method: "POST",
    token,
    body: { opening_cash: "100" },
  });
  return `opened=${data.id}`;
});

const ok = results.filter((r) => r.ok).length;
const fail = results.filter((r) => !r.ok).length;
for (const r of results) {
  console.log(`${r.ok ? "OK  " : "FAIL"} ${r.name.padEnd(22)} ${String(r.ms).padStart(5)}ms  ${r.detail}`);
}
console.log(`SUMMARY ok=${ok} fail=${fail} total=${results.length}`);
process.exit(fail ? 1 : 0);
