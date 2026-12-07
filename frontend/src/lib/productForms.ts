import type { BusinessType } from "./shopProfiles";
import { getShopProfile } from "./shopProfiles";

export type FieldVis = "required" | "optional" | "hidden";

export type VariantAttr = {
  key: string;
  labelEn: string;
  labelBn: string;
  placeholderEn: string;
  placeholderBn: string;
  options?: string[];
  required?: boolean;
};

export type ProductFormConfig = {
  tipEn: string;
  tipBn: string;
  units: string[];
  defaultUnit: string;
  defaultCategory: string;
  namePlaceholderEn: string;
  namePlaceholderBn: string;
  variantMode: "simple" | "attrs";
  attrs: VariantAttr[];
  showBarcode: FieldVis;
  showRetail: FieldVis;
  showDealer: FieldVis;
  retailLabelEn: string;
  retailLabelBn: string;
  dealerLabelEn: string;
  dealerLabelBn: string;
  showCost: FieldVis;
  showOpening: FieldVis;
  showLowStock: FieldVis;
  showExpiry: FieldVis;
  photoHelpful: boolean;
  multiHintEn?: string;
  multiHintBn?: string;
  stockTipEn: string;
  stockTipBn: string;
  customerTipEn: string;
  customerTipBn: string;
  purchaseTipEn: string;
  purchaseTipBn: string;
};

const FORMS: Record<BusinessType, ProductFormConfig> = {
  grocery: {
    tipEn: "Rice/oil → unit kg or sack. Soap packs → pcs + barcode. Keep credit customers on ledger.",
    tipBn: "চাল/তেল → কেজি বা বস্তা। সাবান প্যাক → পিস + বারকোড। বাকি কাস্টমার লেজারে রাখুন।",
    units: ["pcs", "kg", "sack", "liter", "pack"],
    defaultUnit: "pcs",
    defaultCategory: "Packets",
    namePlaceholderEn: "e.g. Miniket rice / Lifebuoy 100g",
    namePlaceholderBn: "যেমন: মিনিকেট চাল / লাইফবয় ১০০গ্রাম",
    variantMode: "simple",
    attrs: [],
    showBarcode: "optional",
    showRetail: "required",
    showDealer: "optional",
    retailLabelEn: "Sell price",
    retailLabelBn: "বিক্রির দাম",
    dealerLabelEn: "Wholesale (optional)",
    dealerLabelBn: "হোলসেল (ঐচ্ছিক)",
    showCost: "optional",
    showOpening: "optional",
    showLowStock: "optional",
    showExpiry: "optional",
    photoHelpful: true,
    stockTipEn: "Count sack/kg items carefully — low stock chips help reorder.",
    stockTipBn: "বস্তা/কেজি গুনে রাখুন — লো স্টক চিপ দিয়ে রিঅর্ডার সহজ।",
    customerTipEn: "Tag regular bazar customers and track dues.",
    customerTipBn: "নিয়মিত বাজার কাস্টমার ও বাকি ট্র্যাক করুন।",
    purchaseTipEn: "Record supplier buys with cost for profit.",
    purchaseTipBn: "সাপ্লায়ার কেনায় কস্ট লিখলে প্রফিট মিলবে।",
  },
  pharmacy: {
    tipEn: "Medicine name + pack (strip/box). Expiry matters — turn on tracks expiry and set date on opening stock.",
    tipBn: "ওষুধের নাম + প্যাক (স্ট্রিপ/বক্স)। এক্সপায়ারি জরুরি — ট্র্যাক চালু করে ওপেনিং তারিখ দিন।",
    units: ["strip", "box", "bottle", "pcs", "tube"],
    defaultUnit: "strip",
    defaultCategory: "Tablet",
    namePlaceholderEn: "e.g. Napa 500mg",
    namePlaceholderBn: "যেমন: নাপা ৫০০মিগ্রা",
    variantMode: "attrs",
    attrs: [
      {
        key: "pack",
        labelEn: "Pack",
        labelBn: "প্যাক",
        placeholderEn: "Strip / Box",
        placeholderBn: "স্ট্রিপ / বক্স",
        options: ["Strip", "Box", "Bottle", "Tube"],
        required: true,
      },
    ],
    showBarcode: "optional",
    showRetail: "required",
    showDealer: "hidden",
    retailLabelEn: "MRP / sell",
    retailLabelBn: "MRP / বিক্রি",
    dealerLabelEn: "Dealer",
    dealerLabelBn: "ডিলার",
    showCost: "optional",
    showOpening: "required",
    showLowStock: "optional",
    showExpiry: "required",
    photoHelpful: true,
    stockTipEn: "Use dashboard near-expiry every morning before dispense.",
    stockTipBn: "ডিসপেন্সের আগে প্রতিদিন নিয়ার-এক্সপায়ারি দেখুন।",
    customerTipEn: "Save regular patients for faster bill lookup.",
    customerTipBn: "নিয়মিত রোগী সেভ রাখলে বিল দ্রুত।",
    purchaseTipEn: "Purchases should carry batch expiry when possible.",
    purchaseTipBn: "কেনার সময় সম্ভব হলে ব্যাচ এক্সপায়ারি নিন।",
  },
  wholesale: {
    tipEn: "Carton/sack SKUs — dealer/wholesale price is the main sell price. Retail can be MRP.",
    tipBn: "কার্টন/বস্তা SKU — মূল দাম হোলসেল/ডিলার। রিটেইল MRP রাখতে পারেন।",
    units: ["carton", "sack", "bundle", "pcs", "kg"],
    defaultUnit: "carton",
    defaultCategory: "Carton",
    namePlaceholderEn: "e.g. Oil carton 12L",
    namePlaceholderBn: "যেমন: তেল কার্টন ১২লিটার",
    variantMode: "attrs",
    attrs: [
      {
        key: "pack",
        labelEn: "Pack size",
        labelBn: "প্যাক সাইজ",
        placeholderEn: "e.g. 12 pcs",
        placeholderBn: "যেমন: ১২ পিস",
        required: false,
      },
    ],
    showBarcode: "optional",
    showRetail: "optional",
    showDealer: "required",
    retailLabelEn: "MRP (optional)",
    retailLabelBn: "MRP (ঐচ্ছিক)",
    dealerLabelEn: "Wholesale price *",
    dealerLabelBn: "হোলসেল দাম *",
    showCost: "required",
    showOpening: "optional",
    showLowStock: "optional",
    showExpiry: "hidden",
    photoHelpful: true,
    stockTipEn: "Stock by carton — adjust after big retailer lifts.",
    stockTipBn: "কার্টন হিসাবে স্টক — বড় লিফটের পর অ্যাডজাস্ট।",
    customerTipEn: "Each retailer needs a due ledger + quotations.",
    customerTipBn: "প্রতি রিটেইলারের বাকি লেজার + কোটেশন লাগে।",
    purchaseTipEn: "Cost per carton drives margin on dealer bills.",
    purchaseTipBn: "কার্টন কস্ট দিয়ে হোলসেল মার্জিন বের হয়।",
  },
  clothing: {
    tipEn: "One garment style → many size/colour variants (each with own stock).",
    tipBn: "এক স্টাইল → অনেক সাইজ/কালার ভ্যারিয়েন্ট (প্রতিটার আলাদা স্টক)।",
    units: ["pcs"],
    defaultUnit: "pcs",
    defaultCategory: "Shirt",
    namePlaceholderEn: "e.g. Cotton panjabi",
    namePlaceholderBn: "যেমন: কটন পাঞ্জাবি",
    variantMode: "attrs",
    attrs: [
      {
        key: "size",
        labelEn: "Size",
        labelBn: "সাইজ",
        placeholderEn: "M / L / XL",
        placeholderBn: "M / L / XL",
        options: ["XS", "S", "M", "L", "XL", "XXL", "Free"],
        required: true,
      },
      {
        key: "color",
        labelEn: "Colour",
        labelBn: "কালার",
        placeholderEn: "e.g. White",
        placeholderBn: "যেমন: সাদা",
        options: ["White", "Black", "Navy", "Maroon", "Green", "Beige"],
        required: true,
      },
    ],
    showBarcode: "optional",
    showRetail: "required",
    showDealer: "hidden",
    retailLabelEn: "Price",
    retailLabelBn: "দাম",
    dealerLabelEn: "Dealer",
    dealerLabelBn: "ডিলার",
    showCost: "optional",
    showOpening: "optional",
    showLowStock: "optional",
    showExpiry: "hidden",
    photoHelpful: true,
    multiHintEn: "After save, add more sizes/colours as extra variants from the product.",
    multiHintBn: "সেভের পর আরও সাইজ/কালার আলাদা ভ্যারিয়েন্ট হিসেবে যোগ করুন।",
    stockTipEn: "Stock count by size-colour — returns go back to that variant.",
    stockTipBn: "সাইজ-কালার হিসাবে স্টক — রিটার্ন সেই ভ্যারিয়েন্টে।",
    customerTipEn: "Returns are common — keep sales linked to customer phone.",
    customerTipBn: "রিটার্ন বেশি — ফোন দিয়ে কাস্টমার লিংক রাখুন।",
    purchaseTipEn: "Buy by style then split into size variants.",
    purchaseTipBn: "স্টাইল কেনা → সাইজ ভ্যারিয়েন্টে ভাগ।",
  },
  footwear: {
    tipEn: "Each shoe size is its own stock line. Enter size as the variant.",
    tipBn: "প্রতি সাইজ আলাদা স্টক লাইন — সাইজই ভ্যারিয়েন্ট।",
    units: ["pair", "pcs"],
    defaultUnit: "pair",
    defaultCategory: "Casual",
    namePlaceholderEn: "e.g. School sandal",
    namePlaceholderBn: "যেমন: স্কুল স্যান্ডেল",
    variantMode: "attrs",
    attrs: [
      {
        key: "size",
        labelEn: "Size",
        labelBn: "সাইজ",
        placeholderEn: "39 / 40 / 41",
        placeholderBn: "৩৯ / ৪০ / ৪১",
        options: ["36", "37", "38", "39", "40", "41", "42", "43", "44"],
        required: true,
      },
    ],
    showBarcode: "optional",
    showRetail: "required",
    showDealer: "optional",
    retailLabelEn: "Pair price",
    retailLabelBn: "জোড়ার দাম",
    dealerLabelEn: "School/bulk price",
    dealerLabelBn: "স্কুল/বাল্ক দাম",
    showCost: "optional",
    showOpening: "optional",
    showLowStock: "optional",
    showExpiry: "hidden",
    photoHelpful: true,
    multiHintEn: "Add one product, then create variants for every size you stock.",
    multiHintBn: "এক প্রোডাক্ট → স্টকে থাকা প্রতি সাইজের ভ্যারিয়েন্ট।",
    stockTipEn: "Missing size = lost sale — check size matrix often.",
    stockTipBn: "সাইজ না থাকলে সেল মিস — সাইজ ম্যাট্রিক্স চেক করুন।",
    customerTipEn: "School orders often on credit — open customer ledger.",
    customerTipBn: "স্কুল অর্ডার বাকিতে — কাস্টমার লেজার খুলুন।",
    purchaseTipEn: "Purchase by size quantities from supplier.",
    purchaseTipBn: "সাপ্লায়ার থেকে সাইজ অনুযায়ী কেনা।",
  },
  electronics: {
    tipEn: "Phones need RAM/storage as variant. Accessories can stay simple pcs.",
    tipBn: "ফোনে RAM/স্টোরেজ ভ্যারিয়েন্ট। এক্সেসরিজ সাধারণ পিস হতে পারে।",
    units: ["pcs", "set"],
    defaultUnit: "pcs",
    defaultCategory: "Smartphone",
    namePlaceholderEn: "e.g. Redmi Note / Type-C charger",
    namePlaceholderBn: "যেমন: রেডমি নোট / টাইপ-সি চার্জার",
    variantMode: "attrs",
    attrs: [
      {
        key: "spec",
        labelEn: "Spec (RAM/ROM or colour)",
        labelBn: "স্পেক (RAM/ROM বা কালার)",
        placeholderEn: "6/128 or Black",
        placeholderBn: "৬/১২৮ বা কালো",
        options: ["3/32", "4/64", "6/128", "8/256", "Default"],
        required: false,
      },
    ],
    showBarcode: "optional",
    showRetail: "required",
    showDealer: "optional",
    retailLabelEn: "Sell price",
    retailLabelBn: "বিক্রির দাম",
    dealerLabelEn: "Partner price",
    dealerLabelBn: "পার্টনার দাম",
    showCost: "required",
    showOpening: "optional",
    showLowStock: "optional",
    showExpiry: "hidden",
    photoHelpful: true,
    stockTipEn: "IMEI/serial note can go in product description if needed.",
    stockTipBn: "IMEI/সিরিয়াল দরকার হলে ডেসক্রিপশনে রাখুন।",
    customerTipEn: "Part-pay buyers need dues + split pay on POS.",
    customerTipBn: "কিস্তি ক্রেতা → বাকি + POS স্প্লিট পে।",
    purchaseTipEn: "Cost is critical — phones have thin margins.",
    purchaseTipBn: "কস্ট জরুরি — ফোন মার্জিন পাতলা।",
  },
  hardware: {
    tipEn: "Rod/cement by ton or bag; fittings by piece. Dealer/contractor price matters.",
    tipBn: "রড/সিমেন্ট টন বা ব্যাগ; ফিটিং পিস। ঠিকাদার/ডিলার দাম জরুরি।",
    units: ["pcs", "bag", "ton", "kg", "liter", "ft"],
    defaultUnit: "pcs",
    defaultCategory: "Fitting",
    namePlaceholderEn: "e.g. Cement 50kg / 10mm rod",
    namePlaceholderBn: "যেমন: সিমেন্ট ৫০কেজি / ১০মিমি রড",
    variantMode: "attrs",
    attrs: [
      {
        key: "grade",
        labelEn: "Grade / size",
        labelBn: "গ্রেড / সাইজ",
        placeholderEn: "50kg / 10mm",
        placeholderBn: "৫০কেজি / ১০মিমি",
        required: false,
      },
    ],
    showBarcode: "hidden",
    showRetail: "optional",
    showDealer: "required",
    retailLabelEn: "Walk-in price",
    retailLabelBn: "খুচরা দাম",
    dealerLabelEn: "Contractor price *",
    dealerLabelBn: "ঠিকাদার দাম *",
    showCost: "required",
    showOpening: "optional",
    showLowStock: "optional",
    showExpiry: "hidden",
    photoHelpful: true,
    stockTipEn: "Heavy items — verify bag/ton counts after big lifts.",
    stockTipBn: "ভারী মাল — বড় লিফটের পর ব্যাগ/টন মিলান।",
    customerTipEn: "Contractors = long dues — party ledger first.",
    customerTipBn: "ঠিকাদার = লম্বা বাকি — আগে পার্টি লেজার।",
    purchaseTipEn: "Supplier ledger + cost keeps margin honest.",
    purchaseTipBn: "সাপ্লায়ার লেজার + কস্ট মার্জিন ঠিক রাখে।",
  },
  fcommerce: {
    tipEn: "Catalog items with clear photo + pack size. Delivery later via logistics.",
    tipBn: "ক্যাটালগ আইটেম — ছবি + প্যাক সাইজ পরিষ্কার। ডেলিভারি লজিস্টিকসে।",
    units: ["pcs", "jar", "box", "kg", "pack"],
    defaultUnit: "pcs",
    defaultCategory: "Gift box",
    namePlaceholderEn: "e.g. Sundarban honey 500g",
    namePlaceholderBn: "যেমন: সুন্দরবন মধু ৫০০গ্রাম",
    variantMode: "attrs",
    attrs: [
      {
        key: "pack",
        labelEn: "Pack",
        labelBn: "প্যাক",
        placeholderEn: "500g / combo",
        placeholderBn: "৫০০গ্রাম / কম্বো",
        required: false,
      },
    ],
    showBarcode: "hidden",
    showRetail: "required",
    showDealer: "hidden",
    retailLabelEn: "Online price",
    retailLabelBn: "অনলাইন দাম",
    dealerLabelEn: "Dealer",
    dealerLabelBn: "ডিলার",
    showCost: "optional",
    showOpening: "optional",
    showLowStock: "optional",
    showExpiry: "optional",
    photoHelpful: true,
    stockTipEn: "Keep combo packs as separate products for ads.",
    stockTipBn: "অ্যাডের জন্য কম্বো আলাদা প্রোডাক্ট রাখুন।",
    customerTipEn: "Repeat buyers + delivery address in notes/phone.",
    customerTipBn: "রিপিট বায়ার + ডেলিভারি ফোনে/নোট।",
    purchaseTipEn: "Track supplier cost for honey/ghee margins.",
    purchaseTipBn: "মধু/ঘি মার্জিনে সাপ্লায়ার কস্ট ট্র্যাক।",
  },
  agro: {
    tipEn: "Seed/fertilizer by kg or bag. Expiry/batch date important for pesticide.",
    tipBn: "বীজ/সার কেজি বা ব্যাগ। কীটনাশকে এক্সপায়ারি জরুরি।",
    units: ["kg", "bag", "pcs", "liter"],
    defaultUnit: "bag",
    defaultCategory: "Fertilizer",
    namePlaceholderEn: "e.g. Urea 50kg / Hybrid seed",
    namePlaceholderBn: "যেমন: ইউরিয়া ৫০কেজি / হাইব্রিড বীজ",
    variantMode: "attrs",
    attrs: [
      {
        key: "pack",
        labelEn: "Pack",
        labelBn: "প্যাক",
        placeholderEn: "50kg bag",
        placeholderBn: "৫০কেজি ব্যাগ",
        options: ["1kg", "5kg", "25kg", "50kg", "Bottle"],
        required: false,
      },
    ],
    showBarcode: "optional",
    showRetail: "required",
    showDealer: "optional",
    retailLabelEn: "Farmer price",
    retailLabelBn: "কৃষক দাম",
    dealerLabelEn: "Bulk price",
    dealerLabelBn: "বাল্ক দাম",
    showCost: "optional",
    showOpening: "optional",
    showLowStock: "optional",
    showExpiry: "required",
    photoHelpful: true,
    stockTipEn: "Check expiry on pesticide/seed before season peak.",
    stockTipBn: "সিজনের আগে কীটনাশক/বীজ এক্সপায়ারি চেক।",
    customerTipEn: "Farmers pay after harvest — due ledger is core.",
    customerTipBn: "ফসলের পর পেমেন্ট — বাকি লেজার মূল কাজ।",
    purchaseTipEn: "Bag purchases with cost before selling on credit.",
    purchaseTipBn: "বাকি সেলের আগে ব্যাগ কেনায় কস্ট রাখুন।",
  },
  stationery: {
    tipEn: "Pens/notebooks → pcs or pack/dozen. Use dealer price for school/office quotes.",
    tipBn: "কলম/খাতা → পিস বা প্যাক/ডজন। স্কুল/অফিস কোটেশনে ডিলার দাম ব্যবহার করুন।",
    units: ["pcs", "pack", "dozen", "ream", "box", "set"],
    defaultUnit: "pcs",
    defaultCategory: "Pens",
    namePlaceholderEn: "e.g. Matador i-teen / Khata 200pg",
    namePlaceholderBn: "যেমন: মাতাদর আই-টিন / খাতা ২০০ পৃষ্ঠা",
    variantMode: "attrs",
    attrs: [
      {
        key: "pack",
        labelEn: "Pack",
        labelBn: "প্যাক",
        placeholderEn: "Single / Pack-10 / Dozen",
        placeholderBn: "সিঙ্গেল / প্যাক-১০ / ডজন",
        options: ["Single", "Pack-10", "Dozen", "Box", "Ream", "Set"],
        required: false,
      },
      {
        key: "color",
        labelEn: "Color / grade",
        labelBn: "রঙ / গ্রেড",
        placeholderEn: "Blue / A4 / 80gsm",
        placeholderBn: "নীল / A4 / ৮০জিএসএম",
        required: false,
      },
    ],
    showBarcode: "optional",
    showRetail: "required",
    showDealer: "required",
    retailLabelEn: "Retail",
    retailLabelBn: "রিটেইল",
    dealerLabelEn: "Dealer / school",
    dealerLabelBn: "ডিলার / স্কুল",
    showCost: "optional",
    showOpening: "optional",
    showLowStock: "optional",
    showExpiry: "hidden",
    photoHelpful: true,
    multiHintEn: "Add pack and color as variants (Single vs Pack-10).",
    multiHintBn: "প্যাক ও রঙ আলাদা ভার্সন হিসেবে যোগ করুন।",
    stockTipEn: "Count packs carefully before exam season.",
    stockTipBn: "পরীক্ষার আগে প্যাক গুনে রাখুন।",
    customerTipEn: "Schools need quotes + credit ledger.",
    customerTipBn: "স্কুলে কোটেশন + বাকি লেজার লাগে।",
    purchaseTipEn: "Import supplier bills with OCR, then match pens/notebooks.",
    purchaseTipBn: "সাপ্লায়ার বিল OCR করে কলম/খাতা ম্যাচ করুন।",
  },
};

export function getProductForm(type?: string | null): ProductFormConfig {
  const profile = getShopProfile(type);
  return FORMS[profile.id];
}

export function buildVariantName(
  mode: ProductFormConfig["variantMode"],
  attrs: VariantAttr[],
  values: Record<string, string>,
): string {
  if (mode === "simple") return "Default";
  const parts = attrs
    .map((a) => (values[a.key] || "").trim())
    .filter(Boolean);
  return parts.length ? parts.join(" / ") : "Default";
}

export function isShown(v: FieldVis): boolean {
  return v !== "hidden";
}

export function isRequired(v: FieldVis): boolean {
  return v === "required";
}
