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

export type ShopProfile = {
  id: BusinessType;
  en: string;
  bn: string;
  blurbEn: string;
  blurbBn: string;
  examplesEn: string;
  examplesBn: string;
  productLabelEn: string;
  productLabelBn: string;
  sellLabelEn: string;
  sellLabelBn: string;
  customerHintEn: string;
  customerHintBn: string;
  posSubtitleEn: string;
  posSubtitleBn: string;
  defaultDealer: boolean;
  emphasizeCredit: boolean;
  showExpiry: boolean;
  accent: string;
  categories: string[];
  hideNav: string[];
  highlightNav: string[];
  onboard: { id: string; href: string; en: string; bn: string }[];
};

export const SHOP_PROFILES: Record<BusinessType, ShopProfile> = {
  grocery: {
    id: "grocery",
    en: "Grocery / mudi shop",
    bn: "গ্রোসারি / মুদি দোকান",
    blurbEn: "Rice, dal and oil by kg and sack, packets by the piece, bazar packs, customers on credit.",
    blurbBn: "চাল-ডাল-তেল কেজি/বস্তায়, প্যাকেট পিস হিসেবে, বাজার প্যাক, বাকিতে কাস্টমার।",
    examplesEn: "Rice · Dal · Oil · Soap packs",
    examplesBn: "চাল · ডাল · তেল · সাবান প্যাক",
    productLabelEn: "Items",
    productLabelBn: "পণ্য",
    sellLabelEn: "Quick sale",
    sellLabelBn: "দ্রুত বিক্রি",
    customerHintEn: "Many customers buy on credit — keep dues clear.",
    customerHintBn: "অনেক কাস্টমার বাকিতে কেনে — বাকি হিসাব পরিষ্কার রাখুন।",
    posSubtitleEn: "Kg, sack and piece — barcode or name search",
    posSubtitleBn: "কেজি, বস্তা ও পিস — বারকোড বা নাম দিয়ে খুঁজুন",
    defaultDealer: false,
    emphasizeCredit: true,
    showExpiry: false,
    accent: "#15803d",
    categories: ["Rice & grains", "Oil", "Spices", "Packets", "Bazar pack", "Household"],
    hideNav: ["/commissions", "/logistics"],
    highlightNav: ["/pos", "/customers", "/stock"],
    onboard: [
      { id: "products", href: "/products", en: "Add rice, dal, oil", bn: "চাল-ডাল-তেল যোগ করুন" },
      { id: "labels", href: "/labels", en: "Print packet barcodes", bn: "প্যাকেট বারকোড প্রিন্ট" },
      { id: "shift", href: "/shifts", en: "Open counter shift", bn: "কাউন্টার শিফট খুলুন" },
      { id: "pos", href: "/pos", en: "Sell first bazar pack", bn: "প্রথম বাজার প্যাক বিক্রি" },
    ],
  },
  pharmacy: {
    id: "pharmacy",
    en: "Pharmacy",
    bn: "ফার্মেসি",
    blurbEn: "Medicines by strip and tablet with batch and expiry, a near-expiry warning, two branches.",
    blurbBn: "স্ট্রিপ/ট্যাবলেট, ব্যাচ ও এক্সপায়ারি, নিয়ার-এক্সপায়ারি ওয়ার্নিং, মাল্টি-ব্রাঞ্চ।",
    examplesEn: "Strip · Tablet · Syrup · OTC",
    examplesBn: "স্ট্রিপ · ট্যাবলেট · সিরাপ · OTC",
    productLabelEn: "Medicines",
    productLabelBn: "ওষুধ",
    sellLabelEn: "Dispense",
    sellLabelBn: "বিক্রি / ডিসপেন্স",
    customerHintEn: "Track regular patients and due bills.",
    customerHintBn: "নিয়মিত রোগী ও বাকি বিল ট্র্যাক করুন।",
    posSubtitleEn: "Strip / tablet — watch near-expiry stock",
    posSubtitleBn: "স্ট্রিপ / ট্যাবলেট — নিয়ার-এক্সপায়ারি দেখুন",
    defaultDealer: false,
    emphasizeCredit: false,
    showExpiry: true,
    accent: "#0f766e",
    categories: ["Tablet", "Strip", "Syrup", "Injection", "OTC", "Surgical"],
    hideNav: ["/commissions", "/coupons"],
    highlightNav: ["/pos", "/stock", "/products"],
    onboard: [
      { id: "products", href: "/products", en: "Add medicines + expiry", bn: "ওষুধ + এক্সপায়ারি যোগ" },
      { id: "stock", href: "/stock", en: "Check near-expiry", bn: "নিয়ার-এক্সপায়ারি চেক" },
      { id: "shift", href: "/shifts", en: "Open pharmacy shift", bn: "ফার্মেসি শিফট খুলুন" },
      { id: "pos", href: "/pos", en: "First dispense", bn: "প্রথম ডিসপেন্স" },
    ],
  },
  wholesale: {
    id: "wholesale",
    en: "Wholesale",
    bn: "হোলসেল",
    blurbEn: "Cartons and sacks, wholesale prices, retailers buying on credit and paying in parts.",
    blurbBn: "কার্টন ও বস্তা, হোলসেল দাম, রিটেইলার বাকি ও কিস্তিতে পেমেন্ট।",
    examplesEn: "Carton · Sack · Bundle",
    examplesBn: "কার্টন · বস্তা · বান্ডিল",
    productLabelEn: "SKUs",
    productLabelBn: "আইটেম",
    sellLabelEn: "Wholesale bill",
    sellLabelBn: "হোলসেল বিল",
    customerHintEn: "Retailers often pay in parts — use split + credit.",
    customerHintBn: "রিটেইলার প্রায়ই কিস্তিতে দেয় — স্প্লিট + বাকি ব্যবহার করুন।",
    posSubtitleEn: "Dealer price default · carton / sack",
    posSubtitleBn: "ডিফল্ট হোলসেল দাম · কার্টন / বস্তা",
    defaultDealer: true,
    emphasizeCredit: true,
    showExpiry: false,
    accent: "#b45309",
    categories: ["Carton", "Sack", "Bundle", "Loose", "Promo pack"],
    hideNav: ["/labels"],
    highlightNav: ["/pos", "/customers", "/quotations"],
    onboard: [
      { id: "products", href: "/products", en: "Add carton SKUs", bn: "কার্টন SKU যোগ" },
      { id: "customers", href: "/customers", en: "Add retailer accounts", bn: "রিটেইলার অ্যাকাউন্ট" },
      { id: "quotations", href: "/quotations", en: "Make a quotation", bn: "কোটেশন বানান" },
      { id: "pos", href: "/pos", en: "First wholesale bill", bn: "প্রথম হোলসেল বিল" },
    ],
  },
  clothing: {
    id: "clothing",
    en: "Clothing",
    bn: "পোশাক",
    blurbEn: "Shirts, panjabi and three-pieces in sizes and colours, sarees, an Eid gift set, returns.",
    blurbBn: "শার্ট-পাঞ্জাবি-থ্রিপিস সাইজ/কালার, শাড়ি, ঈদ গিফট সেট, রিটার্ন।",
    examplesEn: "Shirt · Panjabi · Three-piece · Saree",
    examplesBn: "শার্ট · পাঞ্জাবি · থ্রিপিস · শাড়ি",
    productLabelEn: "Garments",
    productLabelBn: "পোশাক",
    sellLabelEn: "Counter sale",
    sellLabelBn: "কাউন্টার সেল",
    customerHintEn: "Size/colour variants matter — keep returns easy.",
    customerHintBn: "সাইজ/কালার ভ্যারিয়েন্ট জরুরি — রিটার্ন সহজ রাখুন।",
    posSubtitleEn: "Size & colour variants · gift sets",
    posSubtitleBn: "সাইজ ও কালার ভ্যারিয়েন্ট · গিফট সেট",
    defaultDealer: false,
    emphasizeCredit: false,
    showExpiry: false,
    accent: "#be185d",
    categories: ["Shirt", "Panjabi", "Three-piece", "Saree", "Kids", "Eid set"],
    hideNav: ["/logistics"],
    highlightNav: ["/pos", "/products", "/returns"],
    onboard: [
      { id: "products", href: "/products", en: "Add size/colour stock", bn: "সাইজ/কালার স্টক" },
      { id: "labels", href: "/labels", en: "Hang-tag barcodes", bn: "ট্যাগ বারকোড" },
      { id: "pos", href: "/pos", en: "First garment sale", bn: "প্রথম পোশাক বিক্রি" },
      { id: "returns", href: "/returns", en: "Practice a return", bn: "রিটার্ন অনুশীলন" },
    ],
  },
  footwear: {
    id: "footwear",
    en: "Footwear",
    bn: "জুতা / ফুটওয়্যার",
    blurbEn: "Shoes and sandals with every size as its own stock, a shoe-care kit, school orders on credit.",
    blurbBn: "প্রতি সাইজ আলাদা স্টক, শু-কেয়ার কিট, স্কুল অর্ডার বাকিতে।",
    examplesEn: "Shoe · Sandal · Size stock · Care kit",
    examplesBn: "জুতা · স্যান্ডেল · সাইজ স্টক · কেয়ার কিট",
    productLabelEn: "Footwear",
    productLabelBn: "জুতা",
    sellLabelEn: "Sell pair",
    sellLabelBn: "জোড়া বিক্রি",
    customerHintEn: "School bulk orders often need credit.",
    customerHintBn: "স্কুল বাল্ক অর্ডারে প্রায়ই বাকি লাগে।",
    posSubtitleEn: "Each size = own stock line",
    posSubtitleBn: "প্রতি সাইজ = আলাদা স্টক লাইন",
    defaultDealer: false,
    emphasizeCredit: true,
    showExpiry: false,
    accent: "#0e7490",
    categories: ["Formal", "Casual", "Sandal", "Kids", "School", "Care kit"],
    hideNav: ["/logistics", "/commissions"],
    highlightNav: ["/pos", "/products", "/customers"],
    onboard: [
      { id: "products", href: "/products", en: "Add sizes as variants", bn: "সাইজ ভ্যারিয়েন্ট যোগ" },
      { id: "labels", href: "/labels", en: "Size barcodes", bn: "সাইজ বারকোড" },
      { id: "customers", href: "/customers", en: "School / credit buyers", bn: "স্কুল / বাকি কাস্টমার" },
      { id: "pos", href: "/pos", en: "First pair sale", bn: "প্রথম জোড়া বিক্রি" },
    ],
  },
  electronics: {
    id: "electronics",
    en: "Mobile & electronics",
    bn: "মোবাইল ও ইলেকট্রনিক্স",
    blurbEn: "Phones in RAM / storage versions, chargers, covers and earphones, a new-phone kit, buyers paying in parts.",
    blurbBn: "RAM/স্টোরেজ ভার্সন, চার্জার-কভার-ইয়ারফোন, নিউ-ফোন কিট, কিস্তি পেমেন্ট।",
    examplesEn: "Phone · Charger · Cover · Earphone",
    examplesBn: "ফোন · চার্জার · কভার · ইয়ারফোন",
    productLabelEn: "Devices & accessories",
    productLabelBn: "ডিভাইস ও এক্সেসরিজ",
    sellLabelEn: "Device sale",
    sellLabelBn: "ডিভাইস সেল",
    customerHintEn: "Buyers often pay in parts — use split pay.",
    customerHintBn: "ক্রেতা প্রায়ই কিস্তিতে দেয় — স্প্লিট পে ব্যবহার করুন।",
    posSubtitleEn: "RAM/storage variants · kits · split pay",
    posSubtitleBn: "RAM/স্টোরেজ ভ্যারিয়েন্ট · কিট · স্প্লিট পে",
    defaultDealer: false,
    emphasizeCredit: true,
    showExpiry: false,
    accent: "#0369a1",
    categories: ["Smartphone", "Feature phone", "Charger", "Cover", "Audio", "New-phone kit"],
    hideNav: [],
    highlightNav: ["/pos", "/products", "/customers"],
    onboard: [
      { id: "products", href: "/products", en: "Add phone variants", bn: "ফোন ভ্যারিয়েন্ট যোগ" },
      { id: "products2", href: "/products", en: "Add accessory kit", bn: "এক্সেসরি কিট যোগ" },
      { id: "pos", href: "/pos", en: "Sale with split pay", bn: "স্প্লিট পে সেল" },
      { id: "customers", href: "/customers", en: "EMI / due ledger", bn: "কিস্তি / বাকি লেজার" },
    ],
  },
  hardware: {
    id: "hardware",
    en: "Hardware & building",
    bn: "হার্ডওয়্যার ও নির্মাণ",
    blurbEn: "Rod, cement, paint and fittings by ton, bag and piece, contractors on credit.",
    blurbBn: "রড-সিমেন্ট-পেইন্ট টন/ব্যাগ/পিস, ঠিকাদার বাকিতে।",
    examplesEn: "Rod · Cement · Paint · Fitting",
    examplesBn: "রড · সিমেন্ট · পেইন্ট · ফিটিং",
    productLabelEn: "Materials",
    productLabelBn: "মালামাল",
    sellLabelEn: "Contractor bill",
    sellLabelBn: "ঠিকাদার বিল",
    customerHintEn: "Contractors run long credit cycles.",
    customerHintBn: "ঠিকাদারদের বাকি চক্র লম্বা হয়।",
    posSubtitleEn: "Ton / bag / piece · credit-heavy",
    posSubtitleBn: "টন / ব্যাগ / পিস · বাকি ভারী",
    defaultDealer: true,
    emphasizeCredit: true,
    showExpiry: false,
    accent: "#92400e",
    categories: ["Rod", "Cement", "Paint", "Fitting", "Tools", "Electrical"],
    hideNav: ["/coupons", "/labels"],
    highlightNav: ["/pos", "/customers", "/suppliers"],
    onboard: [
      { id: "products", href: "/products", en: "Add rod/cement/paint", bn: "রড/সিমেন্ট/পেইন্ট" },
      { id: "customers", href: "/customers", en: "Add contractors", bn: "ঠিকাদার যোগ" },
      { id: "suppliers", href: "/suppliers", en: "Supplier ledger", bn: "সাপ্লায়ার লেজার" },
      { id: "pos", href: "/pos", en: "First contractor bill", bn: "প্রথম ঠিকাদার বিল" },
    ],
  },
  fcommerce: {
    id: "fcommerce",
    en: "Online seller (F-commerce)",
    bn: "অনলাইন / এফ-কমার্স",
    blurbEn: "Its own shop page taking orders, home delivery, honey, ghee and dates, regular buyers.",
    blurbBn: "নিজস্ব শপ পেজ, হোম ডেলিভারি, মধু-ঘি-খেজুর, নিয়মিত বায়ার।",
    examplesEn: "Honey · Ghee · Dates · Gift box",
    examplesBn: "মধু · ঘি · খেজুর · গিফট বক্স",
    productLabelEn: "Catalog",
    productLabelBn: "ক্যাটালগ",
    sellLabelEn: "Take order",
    sellLabelBn: "অর্ডার নিন",
    customerHintEn: "Regular buyers + delivery tracking matter most.",
    customerHintBn: "নিয়মিত বায়ার + ডেলিভারি ট্র্যাকিং সবচেয়ে জরুরি।",
    posSubtitleEn: "Order entry · delivery · repeat buyers",
    posSubtitleBn: "অর্ডার এন্ট্রি · ডেলিভারি · রিপিট বায়ার",
    defaultDealer: false,
    emphasizeCredit: false,
    showExpiry: false,
    accent: "#c2410c",
    categories: ["Honey", "Ghee", "Dates", "Gift box", "Combo", "Seasonal"],
    hideNav: ["/commissions", "/shifts"],
    highlightNav: ["/pos", "/logistics", "/customers"],
    onboard: [
      { id: "products", href: "/products", en: "Build catalog", bn: "ক্যাটালগ বানান" },
      { id: "customers", href: "/customers", en: "Import regular buyers", bn: "রিপিট বায়ার" },
      { id: "logistics", href: "/logistics", en: "Set delivery flow", bn: "ডেলিভারি ফ্লো" },
      { id: "pos", href: "/pos", en: "First online order", bn: "প্রথম অনলাইন অর্ডার" },
    ],
  },
  agro: {
    id: "agro",
    en: "Agro inputs",
    bn: "কৃষি ইনপুট",
    blurbEn: "Seed, fertiliser, feed and pesticide by kg and bag, farmers paying after harvest.",
    blurbBn: "বীজ-সার-খাদ্য-কীটনাশক কেজি/ব্যাগ, ফসলের পর পেমেন্ট।",
    examplesEn: "Seed · Fertilizer · Feed · Pesticide",
    examplesBn: "বীজ · সার · খাদ্য · কীটনাশক",
    productLabelEn: "Inputs",
    productLabelBn: "ইনপুট",
    sellLabelEn: "Farmer sale",
    sellLabelBn: "কৃষক সেল",
    customerHintEn: "Harvest-credit is common — track seasonal dues.",
    customerHintBn: "ফসলের পর বাকি সাধারণ — সিজনাল বাকি ট্র্যাক করুন।",
    posSubtitleEn: "Kg / bag · after-harvest credit",
    posSubtitleBn: "কেজি / ব্যাগ · ফসল-পরবর্তী বাকি",
    defaultDealer: false,
    emphasizeCredit: true,
    showExpiry: true,
    accent: "#3f6212",
    categories: ["Seed", "Fertilizer", "Feed", "Pesticide", "Tool", "Bag"],
    hideNav: ["/coupons", "/commissions"],
    highlightNav: ["/pos", "/customers", "/stock"],
    onboard: [
      { id: "products", href: "/products", en: "Add seed & fertilizer", bn: "বীজ ও সার যোগ" },
      { id: "customers", href: "/customers", en: "Register farmers", bn: "কৃষক রেজিস্টার" },
      { id: "stock", href: "/stock", en: "Bag / expiry check", bn: "ব্যাগ / এক্সপায়ারি" },
      { id: "pos", href: "/pos", en: "First farmer credit sale", bn: "প্রথম কৃষক বাকি সেল" },
    ],
  },
};

export const BUSINESS_TYPE_LIST = Object.values(SHOP_PROFILES);

export function getShopProfile(type?: string | null): ShopProfile {
  if (type && type in SHOP_PROFILES) {
    return SHOP_PROFILES[type as BusinessType];
  }
  return SHOP_PROFILES.grocery;
}
