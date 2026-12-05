"""
ABYSS-SCAN (SIH26064) — FastAPI Application Server
"""

from __future__ import annotations
import csv
import io
import json
import os
import zipfile
from contextlib import asynccontextmanager
from typing import Dict, Any, List, Optional

from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from backend.database.db import get_db, get_db_info
from backend.database.models import User, AuditLog, HardwareConfig, Mission, TelemetryRecord
from backend.database.seed import init_and_seed_db
from backend.electromagnetics.csem_model import compute_em_response
from backend.magnetics.mag_model import compute_magnetic_profile
from backend.signal_processing.dsp_pipeline import run_signal_processing
from backend.simulation.circuit_sim import simulate_electronics_bench, SCENARIO_PRESETS
from backend.mineral_analysis.interpreter import interpret_mineral_target
from backend.simulation.scenarios import SCENARIO_LIBRARY, generate_survey_mission_data
from backend.simulation.engineering import calculate_power_budget, calculate_pressure_envelope, calculate_cost_estimate
from backend.simulation.auth import (
    ROLES,
    verify_password,
    hash_password,
    create_access_token,
    get_current_user,
    require_roles,
    record_audit,
)
from hardware.hardware_spec import get_hardware_summary

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
HARDWARE_DIR = os.path.join(ROOT_DIR, "hardware")
DOCS_DIR = os.path.join(ROOT_DIR, "documentation")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_and_seed_db()
    yield


app = FastAPI(
    title="ABYSS-SCAN (SIH26064) Engineering & Seafloor Exploration API",
    version="1.0.0",
    description="Virtual Hardware Engineering, Circuit Simulation, EM/Magnetic Sensing & Seafloor Mineral Exploration Platform",
    lifespan=lifespan,
)

cors_origins = os.getenv("CORS_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in cors_origins] if cors_origins != ["*"] else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Pydantic Schemas ---
class LoginRequest(BaseModel):
    username: str
    password: str


class CreateUserRequest(BaseModel):
    username: str
    email: str
    full_name: str
    role: str
    password: str


class HardwareConfigUpdate(BaseModel):
    tx_frequency_hz: float = Field(ge=20.0, le=5000.0)
    tx_current_a: float = Field(ge=0.1, le=5.0)
    tx_turns: int = Field(ge=20, le=500)
    tx_radius_m: float = Field(ge=0.03, le=0.3)
    rx_turns: int = Field(ge=40, le=1000)
    rx_radius_m: float = Field(ge=0.02, le=0.25)
    rx_gain_total: float = Field(ge=10.0, le=10000.0)
    sensor_altitude_m: float = Field(ge=0.2, le=10.0)
    operating_depth_m: float = Field(ge=1.0, le=4500.0)
    pressure_sensor_type: str = "Keller 7LD-100bar"
    battery_capacity_wh: float = Field(default=76.8, ge=10.0, le=500.0)


class CircuitSimRequest(BaseModel):
    scenario: str = "conductive_target"
    freq_hz: Optional[float] = None
    supply_v: float = 12.8
    tx_coil_mh: float = 4.8
    tx_coil_ohm: float = 2.6
    blanking_us: float = 80.0
    noise_uv: Optional[float] = None
    k_tgt: Optional[float] = None
    seed: int = 42


class EMSimRequest(BaseModel):
    tx_radius_m: float = 0.074
    tx_turns: int = 120
    tx_current_a: float = 1.8
    rx_radius_m: float = 0.050
    rx_turns: int = 280
    rx_gain: float = 1000.0
    freq_hz: float = 500.0
    target_conductivity_sm: float = 4.5
    background_conductivity_sm: float = 0.15
    target_radius_m: float = 6.0
    target_burial_depth_m: float = 1.5
    seawater_conductivity_sm: float = 3.3
    sensor_altitude_m: float = 1.2
    rx_orientation_deg: float = 0.0
    env_noise_uv: float = 12.0
    seed: int = 42


class MagSimRequest(BaseModel):
    target_moment_am2: float = 850.0
    target_x_m: float = 50.0
    target_y_m: float = 50.0
    target_depth_below_seabed_m: float = 2.0
    sensor_altitude_m: float = 1.2
    heading_deg: float = 0.0
    noise_nt: float = 15.0
    tx_blanked_for_mag: bool = True
    seed: int = 42


class DSPRequest(BaseModel):
    fs_hz: float = 4000.0
    carrier_freq_hz: float = 500.0
    anomaly_amplitude_mv: float = 18.0
    noise_std_mv: float = 3.5
    lpf_cutoff_hz: float = 900.0
    bpf_low_hz: float = 350.0
    bpf_high_hz: float = 650.0
    moving_avg_window: int = 9
    threshold_sigma: float = 3.0
    seed: int = 42


class MineralInterpretRequest(BaseModel):
    em_amplitude_mv: float = 28.4
    em_phase_deg: float = -34.0
    apparent_conductivity_sm: float = 3.2
    mag_anomaly_nt: float = 180.0
    water_depth_m: float = 1850.0
    terrain_slope_deg: float = 4.5
    acoustic_backscatter_db: float = -16.0
    sediment_thickness_m: float = 0.7
    synthetic_assay_context: str = "Cu-Zn-Fe Sulphide Proxy"


class CreateMissionRequest(BaseModel):
    name: str
    scenario_id: str = "massive_sulphide"
    region_name: str = "Central Indian Ridge (Synthetic)"
    target_depth_m: Optional[float] = None
    grid_spacing_m: float = 16.6
    survey_width_m: float = 100.0
    survey_length_m: float = 100.0
    tx_current_a: float = 1.8
    freq_hz: Optional[float] = None
    seed: Optional[int] = None


class PowerCalcRequest(BaseModel):
    battery_wh: float = 76.8
    tx_current_a: float = 1.8
    tx_duty_cycle: float = 0.75
    tx_coil_ohm: float = 2.6
    mission_duration_h: float = 4.0


class PressureCalcRequest(BaseModel):
    depth_m: float = 250.0
    housing_material: str = "6061-T6 Aluminum"
    outer_diameter_mm: float = 168.0
    wall_thickness_mm: float = 10.0
    sensor_rating_bar: float = 100.0


class CostCalcRequest(BaseModel):
    overrides: Dict[str, float] = Field(default_factory=dict)


# --- Health ---
@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "project": "ABYSS-SCAN",
        "problem_statement": "SIH26064",
        "database": get_db_info(),
        "data_disclaimer": "All sensor measurements, deployments, and mineral interpretations are modelled/synthetic until physical hardware validation.",
    }


# --- Auth & Users ---
@app.post("/api/auth/login")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == req.username).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account disabled")
    token = create_access_token({"sub": user.username, "role": user.role})
    record_audit(db, user, "LOGIN", "auth", "User signed in")
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user.id, "username": user.username, "email": user.email, "full_name": user.full_name, "role": user.role},
    }


@app.get("/api/auth/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "username": user.username, "email": user.email, "full_name": user.full_name, "role": user.role}


@app.get("/api/users")
def list_users(user: User = Depends(require_roles(["Administrator"])), db: Session = Depends(get_db)):
    users = db.query(User).all()
    return [{"id": u.id, "username": u.username, "email": u.email, "full_name": u.full_name, "role": u.role, "is_active": u.is_active} for u in users]


@app.post("/api/users")
def create_user(req: CreateUserRequest, user: User = Depends(require_roles(["Administrator"])), db: Session = Depends(get_db)):
    if req.role not in ROLES:
        raise HTTPException(status_code=400, detail=f"Invalid role. Allowed: {ROLES}")
    if db.query(User).filter((User.username == req.username) | (User.email == req.email)).first():
        raise HTTPException(status_code=409, detail="Username or email already exists")
    nu = User(username=req.username, email=req.email, full_name=req.full_name, role=req.role, hashed_password=hash_password(req.password))
    db.add(nu)
    db.commit()
    record_audit(db, user, "CREATE_USER", f"user:{req.username}", f"Role={req.role}")
    return {"id": nu.id, "username": nu.username, "role": nu.role}


@app.get("/api/audit-logs")
def get_audit_logs(user: User = Depends(require_roles(["Administrator", "Hardware Design Engineer", "Geophysical Analyst"])), db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.id.desc()).limit(100).all()
    return [{"id": l.id, "username": l.username, "role": l.role, "action": l.action, "resource": l.resource, "details": l.details, "timestamp": l.timestamp.isoformat()} for l in logs]


# --- Hardware & CAD & KiCad ---
@app.get("/api/hardware/summary")
def hardware_summary():
    return get_hardware_summary()


@app.get("/api/hardware/config")
def get_hw_config(db: Session = Depends(get_db)):
    cfg = db.query(HardwareConfig).order_by(HardwareConfig.id.asc()).first()
    if not cfg:
        raise HTTPException(status_code=404, detail="Hardware config not found")
    return {
        "id": cfg.id,
        "name": cfg.name,
        "tx_frequency_hz": cfg.tx_frequency_hz,
        "tx_current_a": cfg.tx_current_a,
        "tx_turns": cfg.tx_turns,
        "tx_radius_m": cfg.tx_radius_m,
        "rx_turns": cfg.rx_turns,
        "rx_radius_m": cfg.rx_radius_m,
        "rx_gain_total": cfg.rx_gain_total,
        "sensor_altitude_m": cfg.sensor_altitude_m,
        "operating_depth_m": cfg.operating_depth_m,
        "pressure_sensor_type": cfg.pressure_sensor_type,
        "battery_capacity_wh": cfg.battery_capacity_wh,
        "updated_by": cfg.updated_by,
    }


@app.put("/api/hardware/config")
def update_hw_config(
    req: HardwareConfigUpdate,
    user: User = Depends(require_roles(["Administrator", "Hardware Design Engineer", "Survey Operator"])),
    db: Session = Depends(get_db),
):
    cfg = db.query(HardwareConfig).order_by(HardwareConfig.id.asc()).first()
    if not cfg:
        raise HTTPException(status_code=404, detail="Hardware config not found")
    for k, v in req.model_dump().items():
        setattr(cfg, k, v)
    cfg.updated_by = user.username
    db.commit()
    record_audit(db, user, "UPDATE_HW_CONFIG", "hardware_config", f"f={req.tx_frequency_hz}Hz, I={req.tx_current_a}A, depth={req.operating_depth_m}m")
    return {"status": "updated", "updated_by": user.username}


@app.get("/api/hardware/kicad")
def get_kicad_report():
    rep_path = os.path.join(HARDWARE_DIR, "kicad", "kicad_verification_report.json")
    sch_path = os.path.join(HARDWARE_DIR, "kicad", "ABYSS_SCAN.kicad_sch")
    pcb_path = os.path.join(HARDWARE_DIR, "kicad", "ABYSS_SCAN.kicad_pcb")
    with open(rep_path, "r", encoding="utf-8") as f:
        report = json.load(f)
    with open(pcb_path, "r", encoding="utf-8") as f:
        pcb_text = f.read()
    return {
        "verification": report,
        "pcb_preview_excerpt": pcb_text[:4000],
        "files": ["ABYSS_SCAN.kicad_pro", "ABYSS_SCAN.kicad_sch", "ABYSS_SCAN.kicad_pcb"],
        "sch_size_bytes": os.path.getsize(sch_path),
        "pcb_size_bytes": os.path.getsize(pcb_path),
    }


@app.get("/api/hardware/spice-netlist")
def get_spice_netlist():
    path = os.path.join(HARDWARE_DIR, "spice", "abyss_scan_tx_rx.cir")
    with open(path, "r", encoding="utf-8") as f:
        return {"filename": "abyss_scan_tx_rx.cir", "content": f.read()}


@app.get("/api/hardware/firmware")
def get_firmware():
    path = os.path.join(HARDWARE_DIR, "firmware", "abyss_scan_firmware.ino")
    with open(path, "r", encoding="utf-8") as f:
        return {"filename": "abyss_scan_firmware.ino", "content": f.read()}


@app.get("/api/hardware/files-status")
def hardware_files_status():
    file_defs = {
        "ABYSS_SCAN_Assembly.FCStd": ("cad/ABYSS_SCAN_Assembly.FCStd", "Validated", "Generated & exported via FreeCAD 1.1.4"),
        "ABYSS_SCAN_Assembly.step": ("cad/ABYSS_SCAN_Assembly.step", "Validated", "Exported via FreeCAD 1.1.4 (5,230 STEP entities)"),
        "ABYSS_SCAN_Assembly.stl": ("cad/ABYSS_SCAN_Assembly.stl", "Validated", "Tessellated 3D mesh via FreeCAD 1.1.4"),
        "ABYSS_SCAN_Assembly.glb": ("cad/ABYSS_SCAN_Assembly.glb", "Validated", "Color-coded multi-node glTF binary via trimesh"),
        "ABYSS_SCAN_Mechanical_Drawing.svg": ("drawings/ABYSS_SCAN_Mechanical_Drawing.svg", "Available", "Dimensioned cross-section & callout drawing"),
        "ABYSS_SCAN.kicad_pro": ("kicad/ABYSS_SCAN.kicad_pro", "Needs Review", "KiCad 8 project settings (open in KiCad GUI before fab)"),
        "ABYSS_SCAN.kicad_sch": ("kicad/ABYSS_SCAN.kicad_sch", "Needs Review", "31 symbols, 160/160 pins mapped (PASS_STRUCTURAL)"),
        "ABYSS_SCAN.kicad_pcb": ("kicad/ABYSS_SCAN.kicad_pcb", "Needs Review", "4-layer 120x95mm PCB, 35 footprints, 178 segments (PASS_STRUCTURAL)"),
        "ABYSS_SCAN_Pin_Mapping.csv": ("wiring/ABYSS_SCAN_Pin_Mapping.csv", "Available", "51 color-coded pin-to-pin wiring connections"),
        "ABYSS_SCAN_BOM.csv": ("bom/ABYSS_SCAN_BOM.csv", "Available", "24-item datasheet-referenced BOM with indicative estimates"),
    }
    out = []
    for fname, (rel, st, note) in file_defs.items():
        abs_p = os.path.join(HARDWARE_DIR, rel)
        exists = os.path.exists(abs_p)
        out.append({
            "filename": fname,
            "exists": exists,
            "size_bytes": os.path.getsize(abs_p) if exists else 0,
            "status": st if exists else "Not Yet Generated",
            "note": note,
            "download_url": f"/api/hardware/cad-file/{fname}",
        })
    return {"files": out}


@app.get("/api/hardware/cad-file/{filename}")
def download_cad_file(filename: str):
    allowed = {
        "ABYSS_SCAN_Assembly.glb": os.path.join(HARDWARE_DIR, "cad", "ABYSS_SCAN_Assembly.glb"),
        "ABYSS_SCAN_Assembly.step": os.path.join(HARDWARE_DIR, "cad", "ABYSS_SCAN_Assembly.step"),
        "ABYSS_SCAN_Assembly.stl": os.path.join(HARDWARE_DIR, "cad", "ABYSS_SCAN_Assembly.stl"),
        "ABYSS_SCAN_Assembly.FCStd": os.path.join(HARDWARE_DIR, "cad", "ABYSS_SCAN_Assembly.FCStd"),
        "ABYSS_SCAN_Mechanical_Drawing.svg": os.path.join(HARDWARE_DIR, "drawings", "ABYSS_SCAN_Mechanical_Drawing.svg"),
        "ABYSS_SCAN_BOM.csv": os.path.join(HARDWARE_DIR, "bom", "ABYSS_SCAN_BOM.csv"),
        "ABYSS_SCAN_Pin_Mapping.csv": os.path.join(HARDWARE_DIR, "wiring", "ABYSS_SCAN_Pin_Mapping.csv"),
        "ABYSS_SCAN.kicad_sch": os.path.join(HARDWARE_DIR, "kicad", "ABYSS_SCAN.kicad_sch"),
        "ABYSS_SCAN.kicad_pcb": os.path.join(HARDWARE_DIR, "kicad", "ABYSS_SCAN.kicad_pcb"),
        "ABYSS_SCAN.kicad_pro": os.path.join(HARDWARE_DIR, "kicad", "ABYSS_SCAN.kicad_pro"),
    }
    if filename not in allowed or not os.path.exists(allowed[filename]):
        raise HTTPException(status_code=404, detail="Requested engineering file not found")
    return FileResponse(allowed[filename], filename=filename)


# --- Scientific Simulation Endpoints ---
@app.get("/api/sim/circuit/scenarios")
def circuit_scenarios():
    return SCENARIO_PRESETS


@app.post("/api/sim/circuit")
def run_circuit_sim(req: CircuitSimRequest):
    return simulate_electronics_bench(**req.model_dump())


@app.post("/api/sim/em")
def run_em_sim(req: EMSimRequest):
    return compute_em_response(**req.model_dump())


@app.post("/api/sim/magnetic")
def run_mag_sim(req: MagSimRequest):
    return compute_magnetic_profile(**req.model_dump())


@app.post("/api/sim/dsp")
def run_dsp_sim(req: DSPRequest):
    return run_signal_processing(**req.model_dump())


@app.post("/api/sim/mineral-interpret")
def run_mineral_interpret(req: MineralInterpretRequest):
    return interpret_mineral_target(**req.model_dump())


# --- Scenarios & Missions & Telemetry ---
@app.get("/api/scenarios")
def list_scenarios():
    return SCENARIO_LIBRARY


@app.get("/api/missions")
def list_missions(db: Session = Depends(get_db)):
    missions = db.query(Mission).order_by(Mission.id.desc()).all()
    return [
        {
            "id": m.id,
            "name": m.name,
            "scenario_id": m.scenario_id,
            "status": m.status,
            "region_name": m.region_name,
            "target_depth_m": m.target_depth_m,
            "grid_spacing_m": m.grid_spacing_m,
            "survey_width_m": m.survey_width_m,
            "survey_length_m": m.survey_length_m,
            "seed": m.seed,
            "created_by": m.created_by,
            "created_at": m.created_at.isoformat() if m.created_at else None,
            "summary": {k: v for k, v in (m.summary_json or {}).items() if k not in ("terrain_grid",)},
        }
        for m in missions
    ]


@app.post("/api/missions")
def create_mission(
    req: CreateMissionRequest,
    user: User = Depends(require_roles(["Administrator", "Hardware Design Engineer", "Survey Operator", "Geophysical Analyst"])),
    db: Session = Depends(get_db),
):
    sim = generate_survey_mission_data(
        scenario_id=req.scenario_id,
        width_m=req.survey_width_m,
        length_m=req.survey_length_m,
        spacing_m=req.grid_spacing_m,
        depth_m=req.target_depth_m,
        tx_current_a=req.tx_current_a,
        freq_hz=req.freq_hz,
        seed=req.seed,
    )
    m = Mission(
        name=req.name,
        scenario_id=req.scenario_id,
        status="COMPLETED",
        region_name=req.region_name,
        target_depth_m=req.target_depth_m or sim["scenario"]["depth_m"],
        grid_spacing_m=req.grid_spacing_m,
        survey_width_m=req.survey_width_m,
        survey_length_m=req.survey_length_m,
        seed=req.seed or sim["scenario"]["seed"],
        created_by=user.username,
        summary_json={**sim["summary"], "anomalies": sim["anomalies"], "terrain_grid": sim["terrain_grid"]},
    )
    db.add(m)
    db.flush()
    for rec in sim["records"]:
        db.add(TelemetryRecord(mission_id=m.id, **rec))
    db.commit()
    record_audit(db, user, "CREATE_MISSION", f"mission:{m.id}", f"Scenario={req.scenario_id}, Samples={len(sim['records'])}")
    return {"id": m.id, "name": m.name, "summary": sim["summary"], "anomaly_count": len(sim["anomalies"])}


@app.get("/api/missions/{mission_id}")
def get_mission_detail(mission_id: int, db: Session = Depends(get_db)):
    m = db.query(Mission).filter(Mission.id == mission_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Mission not found")
    recs = db.query(TelemetryRecord).filter(TelemetryRecord.mission_id == mission_id).order_by(TelemetryRecord.sample_idx.asc()).all()
    return {
        "mission": {
            "id": m.id,
            "name": m.name,
            "scenario_id": m.scenario_id,
            "status": m.status,
            "region_name": m.region_name,
            "target_depth_m": m.target_depth_m,
            "grid_spacing_m": m.grid_spacing_m,
            "survey_width_m": m.survey_width_m,
            "survey_length_m": m.survey_length_m,
            "created_by": m.created_by,
            "created_at": m.created_at.isoformat() if m.created_at else None,
            "summary": m.summary_json or {},
        },
        "records": [
            {
                "sample_idx": r.sample_idx,
                "timestamp_utc": r.timestamp_utc,
                "x_m": r.x_m,
                "y_m": r.y_m,
                "depth_m": r.depth_m,
                "altitude_m": r.altitude_m,
                "heading_deg": r.heading_deg,
                "em_inphase_mv": r.em_inphase_mv,
                "em_quad_mv": r.em_quad_mv,
                "em_apparent_cond": r.em_apparent_cond,
                "mag_x_nt": r.mag_x_nt,
                "mag_y_nt": r.mag_y_nt,
                "mag_z_nt": r.mag_z_nt,
                "mag_total_nt": r.mag_total_nt,
                "water_temp_c": r.water_temp_c,
                "battery_v": r.battery_v,
                "power_w": r.power_w,
                "position_uncertainty_m": r.position_uncertainty_m,
                "sensor_state": r.sensor_state,
                "anomaly_score": r.anomaly_score,
            }
            for r in recs
        ],
    }


@app.get("/api/missions/{mission_id}/export/csv")
def export_mission_csv(mission_id: int, db: Session = Depends(get_db)):
    recs = db.query(TelemetryRecord).filter(TelemetryRecord.mission_id == mission_id).order_by(TelemetryRecord.sample_idx.asc()).all()
    if not recs:
        raise HTTPException(status_code=404, detail="Mission telemetry not found")
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["sample_idx", "timestamp_utc", "x_m", "y_m", "depth_m", "altitude_m", "heading_deg", "em_inphase_mv", "em_quad_mv", "em_apparent_cond", "mag_x_nt", "mag_y_nt", "mag_z_nt", "mag_total_nt", "water_temp_c", "battery_v", "power_w", "position_uncertainty_m", "sensor_state", "anomaly_score"])
    for r in recs:
        writer.writerow([r.sample_idx, r.timestamp_utc, r.x_m, r.y_m, r.depth_m, r.altitude_m, r.heading_deg, r.em_inphase_mv, r.em_quad_mv, r.em_apparent_cond, r.mag_x_nt, r.mag_y_nt, r.mag_z_nt, r.mag_total_nt, r.water_temp_c, r.battery_v, r.power_w, r.position_uncertainty_m, r.sensor_state, r.anomaly_score])
    buf.seek(0)
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv", headers={"Content-Disposition": f"attachment; filename=ABYSS_SCAN_Mission_{mission_id}.csv"})


@app.get("/api/missions/{mission_id}/export/json")
def export_mission_json(mission_id: int, db: Session = Depends(get_db)):
    detail = get_mission_detail(mission_id, db)
    content = json.dumps(detail, indent=2)
    return StreamingResponse(iter([content]), media_type="application/json", headers={"Content-Disposition": f"attachment; filename=ABYSS_SCAN_Mission_{mission_id}.json"})


# --- Engineering Analysis ---
@app.post("/api/engineering/power")
def eng_power(req: PowerCalcRequest):
    return calculate_power_budget(**req.model_dump())


@app.post("/api/engineering/pressure")
def eng_pressure(req: PressureCalcRequest):
    return calculate_pressure_envelope(**req.model_dump())


@app.post("/api/engineering/cost")
def eng_cost(req: CostCalcRequest):
    return calculate_cost_estimate(req.overrides)


# --- Reports & Complete Engineering ZIP Package ---
@app.get("/api/reports/mission-pdf/{mission_id}")
def generate_mission_pdf(mission_id: int, db: Session = Depends(get_db)):
    detail = get_mission_detail(mission_id, db)
    m = detail["mission"]
    recs = detail["records"]
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    c.setFont("Helvetica-Bold", 16)
    c.drawString(45, h - 50, "ABYSS-SCAN (SIH26064) — Synthetic Survey Mission Report")
    c.setFont("Helvetica", 10)
    c.drawString(45, h - 70, "Team Mission Tech | Saveetha School of Engineering | Ministry of Earth Sciences (MoES)")
    c.line(45, h - 78, w - 45, h - 78)

    y = h - 105
    lines = [
        f"Mission ID: {m['id']}   Name: {m['name']}",
        f"Scenario: {m['scenario_id']}   Region: {m['region_name']}",
        f"Target Depth: {m['target_depth_m']} m   Grid: {m['survey_width_m']}m x {m['survey_length_m']}m (Spacing {m['grid_spacing_m']} m)",
        f"Total Logged Samples: {len(recs)}",
        f"Max Apparent Conductivity (Modelled): {m['summary'].get('max_em_apparent_cond_sm', 'N/A')} S/m",
        f"Detected Candidate Anomalies: {m['summary'].get('anomaly_count', 0)}",
        f"Min Battery Voltage: {m['summary'].get('min_battery_v', 'N/A')} V   Avg Power: {m['summary'].get('avg_power_w', 'N/A')} W",
        f"Max Acoustic Positioning Uncertainty: +/- {m['summary'].get('max_position_uncertainty_m', 'N/A')} m",
        "",
        "SCIENTIFIC & ENGINEERING DISCLOSURE:",
        "All measurements in this report are generated by a simplified virtual sensor simulation.",
        "They are synthetic datasets and do NOT represent validated field observations or deep-sea certification.",
    ]
    for line in lines:
        c.drawString(45, y, line)
        y -= 18

    anomalies = m["summary"].get("anomalies", [])[:6]
    if anomalies:
        y -= 12
        c.setFont("Helvetica-Bold", 12)
        c.drawString(45, y, "Candidate Anomaly Interpretations (Synthetic):")
        y -= 18
        c.setFont("Helvetica", 9)
        for idx, a in enumerate(anomalies, start=1):
            interp = a["interpretation"]
            c.drawString(50, y, f"{idx}. ({a['x_m']}m, {a['y_m']}m) | EM={a['em_amplitude_mv']}mV | Mag={a['mag_anomaly_nt']}nT | {interp['primary_interpretation']} (Index {interp['model_confidence_index']})")
            y -= 14

    c.showPage()
    c.save()
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=ABYSS_SCAN_Report_Mission_{mission_id}.pdf"})


@app.get("/api/reports/engineering-package.zip")
def download_engineering_zip():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for folder in [HARDWARE_DIR, DOCS_DIR]:
            if not os.path.exists(folder):
                continue
            for root, _, files in os.walk(folder):
                if "__pycache__" in root or "parts_stl" in root:
                    continue
                for fname in files:
                    fpath = os.path.join(root, fname)
                    rel = os.path.relpath(fpath, ROOT_DIR)
                    zf.write(fpath, rel)
        readme = os.path.join(ROOT_DIR, "README.md")
        if os.path.exists(readme):
            zf.write(readme, "README.md")
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/zip", headers={"Content-Disposition": "attachment; filename=ABYSS_SCAN_SIH26064_Engineering_Package.zip"})
