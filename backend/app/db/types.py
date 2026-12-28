from sqlalchemy.types import String, TypeDecorator


class EmbeddingVector(TypeDecorator):
    """pgvector(1536) on PostgreSQL; plain String on SQLite (used by tests)."""
    impl = String
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            from pgvector.sqlalchemy import Vector

            return dialect.type_descriptor(Vector(1536))
        return dialect.type_descriptor(String())
