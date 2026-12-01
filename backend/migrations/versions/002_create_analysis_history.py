"""create analysis_history table

Revision ID: 002_create_analysis_history
Revises: 001_create_users
Create Date: 2026-10-17 13:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '002_create_analysis_history'
down_revision = '001_create_users'
branch_labels = None
depends_on = None

def upgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    if 'analysis_history' not in tables:
        op.create_table(
            'analysis_history',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('user_id', sa.Integer(), nullable=False),
            sa.Column('filename', sa.String(length=255), nullable=True),
            sa.Column('quality_score', sa.Integer(), nullable=True),
            sa.Column('quality_rating', sa.String(length=50), nullable=True),
            sa.Column('status', sa.String(length=50), nullable=False, server_default='success'),
            sa.Column('metrics', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
            sa.Column('findings', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
            sa.Column('summary', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
            sa.Column('source_code', sa.Text(), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id')
        )

    # Check and add indexes if they don't already exist
    existing_indexes = [i['name'] for i in inspector.get_indexes('analysis_history')]
    if 'ix_analysis_history_user_id' not in existing_indexes:
        op.create_index(op.f('ix_analysis_history_user_id'), 'analysis_history', ['user_id'], unique=False)
    if 'ix_analysis_history_created_at' not in existing_indexes:
        op.create_index(op.f('ix_analysis_history_created_at'), 'analysis_history', ['created_at'], unique=False)

def downgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()
    if 'analysis_history' in tables:
        existing_indexes = [i['name'] for i in inspector.get_indexes('analysis_history')]
        if 'ix_analysis_history_created_at' in existing_indexes:
            op.drop_index(op.f('ix_analysis_history_created_at'), table_name='analysis_history')
        if 'ix_analysis_history_user_id' in existing_indexes:
            op.drop_index(op.f('ix_analysis_history_user_id'), table_name='analysis_history')
        op.drop_table('analysis_history')
