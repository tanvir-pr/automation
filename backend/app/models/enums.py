import enum


class UserRole(str, enum.Enum):
    admin = "admin"
    manager = "manager"
    staff = "staff"


class ShopStatus(str, enum.Enum):
    trial = "trial"
    active = "active"
    free = "free"
    past_due = "past_due"
    suspended = "suspended"


class BusinessType(str, enum.Enum):
    grocery = "grocery"
    pharmacy = "pharmacy"
    wholesale = "wholesale"
    clothing = "clothing"
    footwear = "footwear"
    electronics = "electronics"
    hardware = "hardware"
    fcommerce = "fcommerce"
    agro = "agro"
    stationery = "stationery"


class UsageKind(str, enum.Enum):
    sms = "sms"
    llm = "llm"
    other = "other"


class InvoiceStatus(str, enum.Enum):
    draft = "draft"
    open = "open"
    paid = "paid"
    void = "void"
    past_due = "past_due"


class PaymentOrderStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    failed = "failed"
    cancelled = "cancelled"


class StockMovementType(str, enum.Enum):
    purchase = "purchase"
    sale = "sale"
    customer_return = "return"
    damage = "damage"
    adjustment = "adjustment"


class PaymentType(str, enum.Enum):
    sale = "sale"
    customer_collection = "customer_collection"
    supplier_payment = "supplier_payment"
    opening_balance = "opening_balance"


class PaymentMethod(str, enum.Enum):
    cash = "cash"
    bkash = "bkash"
    nagad = "nagad"
    bank = "bank"
    credit = "credit"


class MoneyAccountKind(str, enum.Enum):
    cash = "cash"
    bkash = "bkash"
    nagad = "nagad"
    bank = "bank"


class DeliveryStatus(str, enum.Enum):
    pending = "pending"
    in_transit = "in_transit"
    delivered = "delivered"
    cancelled = "cancelled"


class SmsPurpose(str, enum.Enum):
    daily_summary = "daily_summary"
    due_reminder = "due_reminder"
    offer = "offer"
    other = "other"


class SyncStatus(str, enum.Enum):
    pending = "pending"
    synced = "synced"
    conflict = "conflict"


class CommissionBasis(str, enum.Enum):
    percent_of_sale = "percent_of_sale"
    fixed_per_sale = "fixed_per_sale"


class AgentActionKind(str, enum.Enum):
    due_reminders = "due_reminders"
    daily_summary_sms = "daily_summary_sms"
    low_stock_alert = "low_stock_alert"
    expiring_alert = "expiring_alert"
    reorder_draft = "reorder_draft"


class AgentActionStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"
    executed = "executed"
    failed = "failed"
    skipped = "skipped"


class AgentActionMode(str, enum.Enum):
    auto = "auto"
    approval = "approval"
