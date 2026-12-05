"""
ABYSS-SCAN (SIH26064) — SQLAlchemy ORM Models
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Boolean,
    DateTime,
    Text,
    ForeignKey,
    JSON,
)
from sqlalchemy.orm import relationship
from backend.database.db import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), unique=True, index=True, nullable=False)
    email = Column(String(120), unique=True, nullable=False)
    full_name = Column(String(120), nullable=False)
    role = Column(String(48), nullable=False, default="Viewer")
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), nullable=False)
    role = Column(String(48), nullable=False)
    action = Column(String(64), nullable=False)
    resource = Column(String(128), nullable=False)
    details = Column(Text, default="")
    timestamp = Column(DateTime(timezone=True), default=utcnow)


class HardwareConfig(Base):
    __tablename__ = "hardware_configs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, default="Default-Rev1")
    tx_frequency_hz = Column(Float, default=500.0)
    tx_current_a = Column(Float, default=1.8)
    tx_turns = Column(Integer, default=120)
    tx_radius_m = Column(Float, default=0.074)
    rx_turns = Column(Integer, default=280)
    rx_radius_m = Column(Float, default=0.050)
    rx_gain_total = Column(Float, default=1000.0)
    sensor_altitude_m = Column(Float, default=1.2)
    operating_depth_m = Column(Float, default=250.0)
    pressure_sensor_type = Column(String(64), default="Keller 7LD-100bar")
    battery_capacity_wh = Column(Float, default=76.8)
    updated_by = Column(String(64), default="system")
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Mission(Base):
    __tablename__ = "missions"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    scenario_id = Column(String(64), nullable=False)
    status = Column(String(32), default="COMPLETED")
    region_name = Column(String(128), default="Central Indian Ocean Basin (Synthetic)")
    target_depth_m = Column(Float, default=250.0)
    grid_spacing_m = Column(Float, default=10.0)
    survey_width_m = Column(Float, default=100.0)
    survey_length_m = Column(Float, default=100.0)
    seed = Column(Integer, default=42)
    created_by = Column(String(64), default="operator")
    created_at = Column(DateTime(timezone=True), default=utcnow)
    summary_json = Column(JSON, default=dict)

    records = relationship("TelemetryRecord", back_populates="mission", cascade="all, delete-orphan")


class TelemetryRecord(Base):
    __tablename__ = "telemetry_records"

    id = Column(Integer, primary_key=True, index=True)
    mission_id = Column(Integer, ForeignKey("missions.id"), index=True, nullable=False)
    sample_idx = Column(Integer, nullable=False)
    timestamp_utc = Column(String(48), nullable=False)
    x_m = Column(Float, nullable=False)
    y_m = Column(Float, nullable=False)
    depth_m = Column(Float, nullable=False)
    altitude_m = Column(Float, nullable=False)
    heading_deg = Column(Float, default=0.0)
    em_inphase_mv = Column(Float, nullable=False)
    em_quad_mv = Column(Float, nullable=False)
    em_apparent_cond = Column(Float, nullable=False)
    mag_x_nt = Column(Float, nullable=False)
    mag_y_nt = Column(Float, nullable=False)
    mag_z_nt = Column(Float, nullable=False)
    mag_total_nt = Column(Float, nullable=False)
    water_temp_c = Column(Float, nullable=False)
    battery_v = Column(Float, nullable=False)
    power_w = Column(Float, nullable=False)
    position_uncertainty_m = Column(Float, nullable=False)
    sensor_state = Column(String(32), default="SURVEY_EM_ACTIVE")
    anomaly_score = Column(Float, default=0.0)

    mission = relationship("Mission", back_populates="records")
