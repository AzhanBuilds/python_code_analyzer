"""create user_preferences table

Revision ID: 003_create_user_preferences
Revises: 002_create_analysis_history
Create Date: 2026-11-09 19:30:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '003_create_user_preferences'
down_revision = '002_create_analysis_history'
branch_labels = None
depends_on = None

def upgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    if 'user_preferences' not in tables:
        op.create_table(
            'user_preferences',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('user_id', sa.Integer(), nullable=False),
            sa.Column('theme', sa.String(length=20), nullable=False, server_default='dark'),
            sa.Column('editor_font_size', sa.Integer(), nullable=False, server_default='13'),
            sa.Column('editor_tab_size', sa.Integer(), nullable=False, server_default='4'),
            sa.Column('editor_word_wrap', sa.String(length=10), nullable=False, server_default='on'),
            sa.Column('editor_line_numbers', sa.String(length=10), nullable=False, server_default='on'),
            sa.Column('editor_minimap', sa.Boolean(), nullable=False, server_default=sa.text('false')),
            sa.Column('editor_auto_layout', sa.Boolean(), nullable=False, server_default=sa.text('true')),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id'),
            sa.UniqueConstraint('user_id')
        )

    # Check and add index if not already present
    existing_indexes = [i['name'] for i in inspector.get_indexes('user_preferences')] if 'user_preferences' in tables else []
    if 'ix_user_preferences_user_id' not in existing_indexes:
        op.create_index(op.f('ix_user_preferences_user_id'), 'user_preferences', ['user_id'], unique=True)

def downgrade():
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()

    if 'user_preferences' in tables:
        existing_indexes = [i['name'] for i in inspector.get_indexes('user_preferences')]
        if 'ix_user_preferences_user_id' in existing_indexes:
            op.drop_index(op.f('ix_user_preferences_user_id'), table_name='user_preferences')
        op.drop_table('user_preferences')

