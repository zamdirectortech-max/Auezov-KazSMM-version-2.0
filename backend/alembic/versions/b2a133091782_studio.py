"""University editorial workflow, sessions, media and delivery."""
from alembic import op
from app.api import routes
from app.db.base import Base

revision = "b2a133091782"
down_revision = "9c14b71a2e03"


def upgrade():
    Base.metadata.create_all(bind=op.get_bind(), checkfirst=True)


def downgrade():
    raise RuntimeError("Restore a snapshot to preserve editorial data.")
