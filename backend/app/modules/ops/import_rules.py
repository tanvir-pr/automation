"""Shop-type required fields for purchase/product file import (mirrors frontend productForms)."""

from __future__ import annotations

from dataclasses import dataclass

from app.models.enums import BusinessType


@dataclass(frozen=True)
class ImportFieldRules:
    require_retail: bool
    require_dealer: bool
    require_cost: bool  # product cost column; purchase cost always required separately
    require_expiry: bool
    require_barcode: bool
    default_unit: str
    default_category: str
    # Extra columns that must be present when creating/updating product
    required_attrs: tuple[str, ...]  # e.g. ("size", "color")


RULES: dict[BusinessType, ImportFieldRules] = {
    BusinessType.grocery: ImportFieldRules(
        require_retail=True,
        require_dealer=False,
        require_cost=False,
        require_expiry=False,
        require_barcode=False,
        default_unit="pcs",
        default_category="Packets",
        required_attrs=(),
    ),
    BusinessType.pharmacy: ImportFieldRules(
        require_retail=True,
        require_dealer=False,
        require_cost=False,
        require_expiry=True,
        require_barcode=False,
        default_unit="strip",
        default_category="Tablet",
        required_attrs=("pack",),
    ),
    BusinessType.wholesale: ImportFieldRules(
        require_retail=False,
        require_dealer=True,
        require_cost=True,
        require_expiry=False,
        require_barcode=False,
        default_unit="carton",
        default_category="Carton",
        required_attrs=(),
    ),
    BusinessType.clothing: ImportFieldRules(
        require_retail=True,
        require_dealer=False,
        require_cost=False,
        require_expiry=False,
        require_barcode=False,
        default_unit="pcs",
        default_category="Shirt",
        required_attrs=("size", "color"),
    ),
    BusinessType.footwear: ImportFieldRules(
        require_retail=True,
        require_dealer=False,
        require_cost=False,
        require_expiry=False,
        require_barcode=False,
        default_unit="pair",
        default_category="Casual",
        required_attrs=("size",),
    ),
    BusinessType.electronics: ImportFieldRules(
        require_retail=True,
        require_dealer=False,
        require_cost=True,
        require_expiry=False,
        require_barcode=False,
        default_unit="pcs",
        default_category="Smartphone",
        required_attrs=(),
    ),
    BusinessType.hardware: ImportFieldRules(
        require_retail=False,
        require_dealer=True,
        require_cost=True,
        require_expiry=False,
        require_barcode=False,
        default_unit="pcs",
        default_category="Fitting",
        required_attrs=(),
    ),
    BusinessType.fcommerce: ImportFieldRules(
        require_retail=True,
        require_dealer=False,
        require_cost=False,
        require_expiry=False,
        require_barcode=False,
        default_unit="pcs",
        default_category="Gift box",
        required_attrs=(),
    ),
    BusinessType.agro: ImportFieldRules(
        require_retail=True,
        require_dealer=False,
        require_cost=False,
        require_expiry=True,
        require_barcode=False,
        default_unit="bag",
        default_category="Fertilizer",
        required_attrs=(),
    ),
}


def rules_for(business_type: BusinessType | None) -> ImportFieldRules:
    return RULES.get(business_type or BusinessType.grocery, RULES[BusinessType.grocery])


# Canonical header aliases → internal keys
HEADER_ALIASES: dict[str, str] = {
    "name": "name",
    "product": "name",
    "product_name": "name",
    "product name": "name",
    "item": "name",
    "item_name": "name",
    "barcode": "barcode",
    "bar code": "barcode",
    "ean": "barcode",
    "sku": "barcode",
    "qty": "qty",
    "quantity": "qty",
    "qnty": "qty",
    "cost": "cost_price",
    "cost_price": "cost_price",
    "cost price": "cost_price",
    "purchase_price": "cost_price",
    "purchase price": "cost_price",
    "buy_price": "cost_price",
    "retail": "retail_price",
    "retail_price": "retail_price",
    "retail price": "retail_price",
    "sell": "retail_price",
    "sell_price": "retail_price",
    "sell price": "retail_price",
    "mrp": "retail_price",
    "price": "retail_price",
    "dealer": "dealer_price",
    "dealer_price": "dealer_price",
    "dealer price": "dealer_price",
    "wholesale": "dealer_price",
    "wholesale_price": "dealer_price",
    "wholesale price": "dealer_price",
    "expiry": "expiry_date",
    "expiry_date": "expiry_date",
    "expiry date": "expiry_date",
    "exp": "expiry_date",
    "exp_date": "expiry_date",
    "unit": "unit",
    "category": "category",
    "cat": "category",
    "size": "size",
    "color": "color",
    "colour": "color",
    "pack": "pack",
    "pack_size": "pack",
    "grade": "grade",
    "spec": "spec",
}
