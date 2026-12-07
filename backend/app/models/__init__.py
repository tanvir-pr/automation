"""Import all models so Alembic and metadata see every table."""

from app.models.automation import AgentAction, AutomationSettings
from app.models.billing import Invoice, InvoiceLine, PaymentOrder, Plan, Subscription, UsageEvent
from app.models.branch import Branch
from app.models.business_type_request import BusinessTypeChangeRequest
from app.models.commerce import Coupon, Quotation, QuotationItem
from app.models.commission import CommissionEntry, CommissionRule
from app.models.customer import Customer
from app.models.enums import ShopStatus
from app.models.expense import ExpenseCategory, ShopExpense
from app.models.logistics import Delivery, Van
from app.models.money import MoneyAccount, MoneyLedgerEntry
from app.models.product import Batch, Product, ProductVariant
from app.models.sales import Payment, Return, Sale, SaleItem
from app.models.shift import CashClosing, Shift
from app.models.shop import Shop, StaffInvite
from app.models.stock import StockCount, StockCountLine, StockMovement
from app.models.supplier import PurchaseInvoice, Supplier
from app.models.system import EmailLog, KnowledgeChunk, ReceiptLog, SmsLog, SyncLog
from app.models.user import User

__all__ = [
    "AgentAction",
    "AutomationSettings",
    "Batch",
    "Branch",
    "BusinessTypeChangeRequest",
    "CashClosing",
    "CommissionEntry",
    "CommissionRule",
    "Coupon",
    "Customer",
    "Delivery",
    "EmailLog",
    "Invoice",
    "InvoiceLine",
    "KnowledgeChunk",
    "ExpenseCategory",
    "ShopExpense",
    "MoneyAccount",
    "MoneyLedgerEntry",
    "Payment",
    "PaymentOrder",
    "Plan",
    "Product",
    "ProductVariant",
    "PurchaseInvoice",
    "Quotation",
    "QuotationItem",
    "ReceiptLog",
    "Return",
    "Sale",
    "SaleItem",
    "Shift",
    "Shop",
    "ShopStatus",
    "SmsLog",
    "StaffInvite",
    "StockCount",
    "StockCountLine",
    "StockMovement",
    "Subscription",
    "Supplier",
    "SyncLog",
    "UsageEvent",
    "User",
    "Van",
]