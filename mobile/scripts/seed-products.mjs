const API = process.env.API_BASE || "https://dokan-auto-api.vercel.app";

const products = [
  { name: "Pran Hot Tomato Sauce 340g", category: "Grocery", cost: "45", qty: "40", retail: "70", dealer: "60", barcode: "8901001100011" },
  { name: "Fresh Full Cream Milk 1L", category: "Dairy", cost: "85", qty: "30", retail: "110", dealer: "98", barcode: "8901001100028" },
  { name: "Rupchanda Soybean Oil 2L", category: "Grocery", cost: "320", qty: "25", retail: "380", dealer: "350", barcode: "8901001100035" },
  { name: "Teer Atta 2kg", category: "Grocery", cost: "95", qty: "50", retail: "120", dealer: "108", barcode: "8901001100042" },
  { name: "ACI Pure Salt 1kg", category: "Grocery", cost: "32", qty: "80", retail: "42", dealer: "38", barcode: "8901001100059" },
  { name: "Lux Soap 100g", category: "Personal Care", cost: "38", qty: "60", retail: "55", dealer: "48", barcode: "8901001100066" },
  { name: "Sunsilk Shampoo 180ml", category: "Personal Care", cost: "140", qty: "35", retail: "185", dealer: "165", barcode: "8901001100073" },
  { name: "Parachute Coconut Oil 200ml", category: "Personal Care", cost: "95", qty: "40", retail: "130", dealer: "115", barcode: "8901001100080" },
  { name: "Coca-Cola 250ml", category: "Beverage", cost: "22", qty: "100", retail: "35", dealer: "28", barcode: "8901001100097" },
  { name: "Sprite 250ml", category: "Beverage", cost: "22", qty: "90", retail: "35", dealer: "28", barcode: "8901001100103" },
  { name: "Horlicks Classic 500g", category: "Grocery", cost: "320", qty: "20", retail: "410", dealer: "370", barcode: "8901001100110" },
  { name: "Nestle Nido 400g", category: "Dairy", cost: "480", qty: "18", retail: "580", dealer: "530", barcode: "8901001100127" },
  { name: "Mojo Soft Drink 250ml", category: "Beverage", cost: "18", qty: "120", retail: "30", dealer: "24", barcode: "8901001100134" },
  { name: "Meril Baby Lotion 100ml", category: "Personal Care", cost: "75", qty: "28", retail: "110", dealer: "95", barcode: "8901001100141" },
  { name: "Radhuni Chili Powder 200g", category: "Spice", cost: "55", qty: "45", retail: "80", dealer: "68", barcode: "8901001100158" },
  { name: "Radhuni Turmeric 200g", category: "Spice", cost: "50", qty: "45", retail: "75", dealer: "64", barcode: "8901001100165" },
  { name: "Ispahani Mirzapore Tea 400g", category: "Grocery", cost: "210", qty: "30", retail: "270", dealer: "240", barcode: "8901001100172" },
  { name: "Bashundhara Tissue Box", category: "Household", cost: "55", qty: "40", retail: "80", dealer: "70", barcode: "8901001100189" },
  { name: "Wheel Detergent 500g", category: "Household", cost: "48", qty: "55", retail: "70", dealer: "60", barcode: "8901001100196" },
  { name: "Surf Excel 500g", category: "Household", cost: "95", qty: "35", retail: "130", dealer: "115", barcode: "8901001100202" },
  { name: "Maggi Noodles Masala 4-pack", category: "Grocery", cost: "55", qty: "70", retail: "80", dealer: "68", barcode: "8901001100219" },
  { name: "KitKat 4 Finger", category: "Snacks", cost: "35", qty: "80", retail: "50", dealer: "42", barcode: "8901001100226" },
  { name: "Cadbury Dairy Milk 38g", category: "Snacks", cost: "45", qty: "60", retail: "65", dealer: "55", barcode: "8901001100233" },
  { name: "Danish Prestige Biscuit", category: "Snacks", cost: "70", qty: "40", retail: "95", dealer: "85", barcode: "8901001100240" },
  { name: "Fresh Sugar 1kg", category: "Grocery", cost: "95", qty: "50", retail: "120", dealer: "108", barcode: "8901001100257" },
];

const login = await fetch(`${API}/api/v1/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "admin@dokan.example", password: "Admin123!" }),
}).then((r) => r.json());

if (!login.access_token) throw new Error(JSON.stringify(login));
const headers = {
  Authorization: `Bearer ${login.access_token}`,
  "Content-Type": "application/json",
};

// Skip names that already exist
const existing = await fetch(`${API}/api/v1/products?page_size=100`, { headers }).then((r) =>
  r.json(),
);
const have = new Set((existing.items || []).map((p) => p.name.toLowerCase()));

let ok = 0;
let skip = 0;
let fail = 0;

for (const p of products) {
  if (have.has(p.name.toLowerCase())) {
    skip++;
    console.log("SKIP", p.name);
    continue;
  }
  const res = await fetch(`${API}/api/v1/products`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: p.name,
      category: p.category,
      opening_cost_price: p.cost,
      opening_qty: p.qty,
      variants: [
        {
          name: "Default",
          barcode: p.barcode,
          retail_price: p.retail,
          dealer_price: p.dealer,
          low_stock_threshold: "10",
        },
      ],
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    fail++;
    console.log("FAIL", p.name, JSON.stringify(data).slice(0, 160));
  } else {
    ok++;
    have.add(p.name.toLowerCase());
    console.log(
      "OK  ",
      data.name,
      `stock=${data.variants?.[0]?.current_stock ?? "?"}`,
      `৳${p.retail}`,
    );
  }
}

const list = await fetch(`${API}/api/v1/products?page_size=100`, { headers }).then((r) =>
  r.json(),
);
console.log(
  `SUMMARY created=${ok} skipped=${skip} fail=${fail} catalog_total=${list.total}`,
);
console.log("--- CATALOG ---");
for (const p of list.items || []) {
  const v = p.variants?.[0];
  console.log(
    `- ${p.name} | ${p.category || "—"} | stock ${v?.current_stock ?? "0"} | retail ৳${v?.retail_price ?? "?"}`,
  );
}
