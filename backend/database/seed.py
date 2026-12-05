"""
ABYSS-SCAN (SIH26064) — Database Initializer & Baseline Seed Data
Creates tables and seeds evaluation RBAC users, default hardware configuration,
and 3 reproducible baseline exploration missions on startup if tables are empty.
"""

from __future__ import annotations
import os
from sqlalchemy.orm import Session

from backend.database.db import engine, Base, SessionLocal
from backend.database.models import User, HardwareConfig, Mission, TelemetryRecord, AuditLog
from backend.simulation.auth import hash_password
from backend.simulation.scenarios import generate_survey_mission_data

DEFAULT_USERS = [
    ("admin", "admin@abyss-scan.org", "Dr. Lokesh A (Lead Architect)", "Administrator", "AbyssAdmin!2026"),
    ("hw_eng", "hw@abyss-scan.org", "Suseendhar S (Hardware Lead)", "Hardware Design Engineer", "AbyssHw!2026"),
    ("operator", "ops@abyss-scan.org", "R/V Sagar Kanya Operator", "Survey Operator", "AbyssOps!2026"),
    ("geophys", "geo@abyss-scan.org", "MoES Geophysical Analyst", "Geophysical Analyst", "AbyssGeo!2026"),
    ("viewer", "viewer@abyss-scan.org", "SIH26064 Jury Reviewer", "Viewer", "AbyssView!2026"),
]


def init_and_seed_db():
    Base.metadata.create_all(bind=engine)
    db: Session = SessionLocal()
    try:
        if db.query(User).count() == 0:
            for uname, email, fname, role, pwd in DEFAULT_USERS:
                db.add(User(
                    username=uname,
                    email=email,
                    full_name=fname,
                    role=role,
                    hashed_password=hash_password(pwd),
                    is_active=True,
                ))
            db.commit()

        if db.query(HardwareConfig).count() == 0:
            db.add(HardwareConfig(
                name="ABYSS-SCAN Rev1.0 Baseline",
                tx_frequency_hz=500.0,
                tx_current_a=1.8,
                tx_turns=120,
                tx_radius_m=0.074,
                rx_turns=280,
                rx_radius_m=0.050,
                rx_gain_total=1000.0,
                sensor_altitude_m=1.2,
                operating_depth_m=250.0,
                pressure_sensor_type="Keller 7LD-100bar",
                battery_capacity_wh=76.8,
                updated_by="system",
            ))
            db.commit()

        if db.query(Mission).count() == 0:
            starter_scenarios = [
                ("CIOB-SYNTH-01: Massive Sulphide Vent", "massive_sulphide", "Central Indian Ridge (Synthetic)"),
                ("CIOB-SYNTH-02: Polymetallic Nodule Field", "polymetallic_nodules", "Central Indian Ocean Basin (Synthetic)"),
                ("SEAMOUNT-SYNTH-03: Cobalt-Rich Crust", "cobalt_crust_seamount", "Afanasy-Nikitin Seamount (Synthetic)"),
            ]
            for m_name, sc_id, region in starter_scenarios:
                sim = generate_survey_mission_data(scenario_id=sc_id, width_m=100.0, length_m=100.0, spacing_m=16.6)
                m = Mission(
                    name=m_name,
                    scenario_id=sc_id,
                    status="COMPLETED",
                    region_name=region,
                    target_depth_m=sim["scenario"]["depth_m"],
                    grid_spacing_m=16.6,
                    survey_width_m=100.0,
                    survey_length_m=100.0,
                    seed=sim["scenario"]["seed"],
                    created_by="system",
                    summary_json={**sim["summary"], "anomalies": sim["anomalies"], "terrain_grid": sim["terrain_grid"]},
                )
                db.add(m)
                db.flush()
                for rec in sim["records"]:
                    db.add(TelemetryRecord(mission_id=m.id, **rec))
            db.add(AuditLog(username="system", role="Administrator", action="SEED", resource="database", details="Seeded baseline RBAC users and 3 synthetic exploration missions"))
            db.commit()
    finally:
        db.close()
