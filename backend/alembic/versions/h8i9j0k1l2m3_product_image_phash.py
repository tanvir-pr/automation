"""product image thumb + perceptual hash for match

Revision ID: h8i9j0k1l2m3
Revises: g7h8i9j0k1l2
Create Date: 2026-12-06
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "h8i9j0k1l2m3"
down_revision: Union[str, Sequence[str], None] = "g7h8i9j0k1l2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("products", sa.Column("image_phash", sa.String(64), nullable=True))
    op.add_column("products", sa.Column("image_thumb", sa.Text(), nullable=True))
    op.create_index("ix_products_shop_id_image_phash", "products", ["shop_id", "image_phash"])


def downgrade() -> None:
    op.drop_index("ix_products_shop_id_image_phash", table_name="products")
    op.drop_column("products", "image_thumb")
    op.drop_column("products", "image_phash")
