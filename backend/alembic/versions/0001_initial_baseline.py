"""initial_baseline

Revision ID: 0001_initial_baseline
Revises: 
Create Date: 2026-10-28 18:25:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0001_initial_baseline'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Baseline schema is initialized via scripts/run_migrations.py (161 historical Supabase SQL migrations)
    pass


def downgrade() -> None:
    pass
