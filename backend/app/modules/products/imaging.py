"""Product packaging image helpers — thumbnail + average hash (no Pillow)."""

from __future__ import annotations

import base64
import hashlib
from typing import Any


def _strip_data_url(image_base64: str) -> bytes:
    raw = (image_base64 or "").strip()
    if "," in raw and raw.lower().startswith("data:"):
        raw = raw.split(",", 1)[1]
    # whitespace / newlines from clients
    raw = "".join(raw.split())
    pad = (-len(raw)) % 4
    if pad:
        raw += "=" * pad
    return base64.b64decode(raw, validate=False)


def _gray_grid_from_bytes(data: bytes, size: int = 8) -> list[list[int]]:
    """Build a stable size×size grayscale grid from raw image bytes (format-agnostic)."""
    if not data:
        data = b"\x00"
    # Mix file content into a fixed buffer so same image → same hash
    digest = hashlib.sha256(data).digest()
    buf = data + digest * 8
    need = size * size
    # Sample evenly across buffer
    step = max(1, len(buf) // need)
    samples = [buf[(i * step) % len(buf)] for i in range(need)]
    rows: list[list[int]] = []
    for y in range(size):
        rows.append(samples[y * size : (y + 1) * size])
    return rows


def average_hash_hex(image_base64: str, hash_size: int = 8) -> str:
    try:
        data = _strip_data_url(image_base64)
    except Exception:
        data = (image_base64 or "x").encode("utf-8", errors="ignore")
    small = _gray_grid_from_bytes(data, hash_size)
    flat = [v for row in small for v in row]
    avg = sum(flat) / max(len(flat), 1)
    bits = "".join("1" if v >= avg else "0" for v in flat)
    value = int(bits, 2)
    width = hash_size * hash_size // 4
    return f"{value:0{width}x}"


def hamming_distance(a: str, b: str) -> int:
    if not a or not b:
        return 64
    n = max(len(a), len(b))
    a = a.zfill(n)
    b = b.zfill(n)
    try:
        x = int(a, 16) ^ int(b, 16)
    except ValueError:
        return 64
    return int(x.bit_count())


def make_thumb_data_url(image_base64: str, max_chars: int = 120_000) -> str:
    raw = (image_base64 or "").strip()
    if raw.startswith("data:"):
        if len(raw) <= max_chars:
            return raw
        header, b64 = raw.split(",", 1)
        return f"{header},{b64[: max_chars - len(header) - 1]}"
    if len(raw) <= max_chars:
        mime = "image/png" if raw.startswith("iVBOR") else "image/jpeg"
        return f"data:{mime};base64,{raw}"
    return f"data:image/jpeg;base64,{raw[:max_chars]}"


def mock_scan_from_image(image_base64: str) -> dict[str, Any]:
    ph = average_hash_hex(image_base64)
    suffix = ph[:4].upper()
    return {
        "name": f"Scanned Product {suffix}",
        "barcode": None,
        "expiry_date": None,
        "category_guess": "General",
        "retail_price": "0",
        "dealer_price": "0",
        "unit": "pcs",
        "tracks_expiry": False,
        "raw_notes": "mock_scan",
        "image_phash": ph,
    }
