"""add analysis preferences columns to user_preferences

Revision ID: 004_add_analysis_preferences
Revises: 003_create_user_preferences
Create Date: 2026-11-10 11:50:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '004_add_analysis_preferences'
down_revision = '003_create_user_preferences'
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    if 'user_preferences' not in tables:
        return

    existing_columns = {col['name'] for col in inspector.get_columns('user_preferences')}

    columns_to_add = [
        sa.Column('auto_save_history', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('show_code_quality_suggestions', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('show_warning_details', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('display_complexity_metrics', sa.Boolean(), nullable=False, server_default=sa.text('true')),
        sa.Column('default_python_filename', sa.String(length=255), nullable=False, server_default='main.py'),
    ]

    with op.batch_alter_table('user_preferences') as batch_op:
        for column in columns_to_add:
            if column.name not in existing_columns:
                batch_op.add_column(column)


def downgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    if 'user_preferences' not in tables:
        return

    existing_columns = {col['name'] for col in inspector.get_columns('user_preferences')}

    columns_to_drop = [
        'default_python_filename',
        'display_complexity_metrics',
        'show_warning_details',
        'show_code_quality_suggestions',
        'auto_save_history',
    ]

    with op.batch_alter_table('user_preferences') as batch_op:
        for col_name in columns_to_drop:
            if col_name in existing_columns:
                batch_op.drop_column(col_name)

