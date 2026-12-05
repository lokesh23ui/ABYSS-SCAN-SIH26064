"""
ABYSS-SCAN (SIH26064) — Automated Hardware Spec, Physics & Backend API Test Suite
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

# Use dedicated test SQLite DB so production/dev data stays clean
os.environ["DATABASE_URL"] = "sqlite:///./test_abyss_scan.db"

from backend.api.main import app
from backend.electromagnetics.csem_model import compute_em_response
from backend.magnetics.mag_model import compute_magnetic_profile
from backend.signal_processing.dsp_pipeline import run_signal_processing
from backend.simulation.circuit_sim import simulate_electronics_bench
from backend.mineral_analysis.interpreter import interpret_mineral_target
from backend.simulation.engineering import calculate_power_budget, calculate_pressure_envelope
from hardware.hardware_spec import get_hardware_summary


def test_hardware_spec_and_deliverables_exist():
    hw = get_hardware_summary()
    assert len(hw["bom"]) >= 20
    assert len(hw["pin_connections"]) >= 45
    assert hw["indicative_total_usd"] > 100
    assert os.path.exists(os.path.join(ROOT, "hardware", "kicad", "ABYSS_SCAN.kicad_pro"))
    assert os.path.exists(os.path.join(ROOT, "hardware", "kicad", "ABYSS_SCAN.kicad_sch"))
    assert os.path.exists(os.path.join(ROOT, "hardware", "kicad", "ABYSS_SCAN.kicad_pcb"))
    assert os.path.exists(os.path.join(ROOT, "hardware", "cad", "ABYSS_SCAN_Assembly.FCStd"))
    assert os.path.exists(os.path.join(ROOT, "hardware", "cad", "ABYSS_SCAN_Assembly.step"))
    assert os.path.exists(os.path.join(ROOT, "hardware", "cad", "ABYSS_SCAN_Assembly.glb"))
    assert os.path.exists(os.path.join(ROOT, "hardware", "spice", "abyss_scan_tx_rx.cir"))


def test_em_forward_model_physics_trends():
    bg = compute_em_response(target_conductivity_sm=0.15, background_conductivity_sm=0.15)
    sulphide = compute_em_response(target_conductivity_sm=6.0, background_conductivity_sm=0.15)
    high_alt = compute_em_response(target_conductivity_sm=6.0, sensor_altitude_m=3.5)
    assert sulphide["amplitude_mv"] > bg["amplitude_mv"]
    assert sulphide["apparent_conductivity_sm"] > bg["apparent_conductivity_sm"]
    assert sulphide["amplitude_mv"] > high_alt["amplitude_mv"]


def test_circuit_testbench_scenarios():
    no_tgt = simulate_electronics_bench(scenario="no_target")
    cond = simulate_electronics_bench(scenario="conductive_target")
    hi_noise = simulate_electronics_bench(scenario="high_noise")
    assert cond["summary"]["peak_coil_current_a"] > 0.5
    assert cond["summary"]["filtered_rms_mv"] > no_tgt["summary"]["filtered_rms_mv"]
    assert hi_noise["summary"]["estimated_noise_floor_mv"] > cond["summary"]["estimated_noise_floor_mv"]


def test_magnetic_and_dsp_pipeline():
    mag_clean = compute_magnetic_profile(target_moment_am2=900.0, tx_blanked_for_mag=True)
    mag_coupled = compute_magnetic_profile(target_moment_am2=900.0, tx_blanked_for_mag=False)
    assert abs(mag_clean["peak_anomaly_nt"]) > 50.0
    assert mag_coupled["tx_interference_warning"] is not None

    dsp = run_signal_processing(anomaly_amplitude_mv=25.0, noise_std_mv=2.0)
    assert dsp["metrics"]["anomaly_detected"] is True
    assert dsp["metrics"]["snr_db"] > 10.0


def test_mineral_interpretation_four_classes():
    s1 = interpret_mineral_target(35.0, -30.0, 3.8, 210.0, 1850.0, 4.0, -15.0, 0.5, "Cu-Zn Sulphide")
    assert s1["primary_interpretation"] == "Hydrothermal Sulphides"
    s2 = interpret_mineral_target(3.5, -10.0, 0.25, 10.0, 4100.0, 1.5, -11.0, 0.5, "Mn Nodule")
    assert s2["primary_interpretation"] == "Polymetallic Nodules"
    s3 = interpret_mineral_target(4.0, -12.0, 0.35, 110.0, 1600.0, 16.0, -12.0, 0.1, "Co Crust")
    assert s3["primary_interpretation"] == "Cobalt-Rich Ferromanganese Crusts"
    s4 = interpret_mineral_target(2.0, -8.0, 0.20, 15.0, 3950.0, 2.0, -24.0, 4.5, "REE Phosphate Clay")
    assert s4["primary_interpretation"] == "Rare-Earth-Bearing Sediments"


def test_power_and_pressure_warnings():
    pwr = calculate_power_budget(tx_current_a=2.0, mission_duration_h=3.0)
    assert pwr["estimated_endurance_hours"] > 3.0
    p_warn = calculate_pressure_envelope(depth_m=1500.0, housing_material="6061-T6 Aluminum", sensor_rating_bar=100.0)
    assert p_warn["pressure_warning"] is not None


def test_api_endpoints_and_rbac():
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["problem_statement"] == "SIH26064"

        # Viewer login
        rv = client.post("/api/auth/login", json={"username": "viewer", "password": "AbyssView!2026"})
        assert rv.status_code == 200
        viewer_tok = rv.json()["access_token"]

        # Viewer must NOT modify hardware config
        r_forbid = client.put(
            "/api/hardware/config",
            headers={"Authorization": f"Bearer {viewer_tok}"},
            json={
                "tx_frequency_hz": 600, "tx_current_a": 2.0, "tx_turns": 120,
                "tx_radius_m": 0.074, "rx_turns": 280, "rx_radius_m": 0.05,
                "rx_gain_total": 1000, "sensor_altitude_m": 1.2, "operating_depth_m": 250,
            },
        )
        assert r_forbid.status_code == 403

        # Hardware engineer login & config update
        rh = client.post("/api/auth/login", json={"username": "hw_eng", "password": "AbyssHw!2026"})
        assert rh.status_code == 200
        hw_tok = rh.json()["access_token"]
        r_ok = client.put(
            "/api/hardware/config",
            headers={"Authorization": f"Bearer {hw_tok}"},
            json={
                "tx_frequency_hz": 650, "tx_current_a": 2.1, "tx_turns": 120,
                "tx_radius_m": 0.074, "rx_turns": 280, "rx_radius_m": 0.05,
                "rx_gain_total": 1000, "sensor_altitude_m": 1.2, "operating_depth_m": 250,
            },
        )
        assert r_ok.status_code == 200

        # Missions & CSV/PDF/ZIP downloads
        rm = client.get("/api/missions")
        assert rm.status_code == 200
        assert len(rm.json()) >= 3
        mid = rm.json()[0]["id"]
        assert client.get(f"/api/missions/{mid}/export/csv").status_code == 200
        assert client.get(f"/api/reports/mission-pdf/{mid}").status_code == 200
        assert client.get("/api/reports/engineering-package.zip").status_code == 200
