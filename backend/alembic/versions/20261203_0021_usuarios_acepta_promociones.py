"""usuarios.acepta_promociones para los correos de promociones del admin

Revision ID: 20261203_0021
Revises: 20261120_0020
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "20261203_0021"
down_revision: Union[str, None] = "20261120_0020"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "usuarios",
        sa.Column("acepta_promociones", sa.Boolean(), server_default=sa.text("true"), nullable=False),
    )


def downgrade() -> None:
    op.drop_column("usuarios", "acepta_promociones")
