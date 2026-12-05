"""
ABYSS-SCAN (SIH26064) — Database Connection & Session Management
Supports PostgreSQL (Neon / Render) via DATABASE_URL environment variable,
with local SQLite fallback strictly for offline development and pytest runs.
"""

import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./abyss_scan_local.db")

# Handle Render/Heroku postgres:// prefix if present
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_db_info() -> dict:
    is_pg = DATABASE_URL.startswith("postgresql")
    return {
        "dialect": "postgresql" if is_pg else "sqlite_local_dev",
        "ssl_enabled": "sslmode=require" in DATABASE_URL,
        "status": "connected",
    }
