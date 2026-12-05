"""
ABYSS-SCAN (SIH26064) — Reproducible 15-Scenario Exploration Library & Survey Simulator
Generates synthetic seabed terrain, multi-line survey tracks, modelled EM & Magnetic
responses, acoustic/USBL position uncertainty, battery usage, and mineral anomaly maps.
"""

from __future__ import annotations
import math
from datetime import datetime, timedelta, timezone
from typing import Dict, Any, List
import numpy as np

from backend.electromagnetics.csem_model import compute_em_response
from backend.mineral_analysis.interpreter import interpret_mineral_target


SCENARIO_LIBRARY: List[Dict[str, Any]] = [
    {"id": "massive_sulphide", "name": "1. Massive Sulphide Conductive Body", "target_class": "Hydrothermal Sulphides", "depth_m": 1850.0, "target_cond": 6.5, "bg_cond": 0.15, "target_radius": 9.0, "burial_m": 0.5, "mag_moment": 1100.0, "slope_deg": 4.0, "backscatter": -15.0, "sediment_m": 0.4, "assay": "Cu-Zn-Fe Sulphide Proxy", "noise_uv": 12.0, "altitude_m": 1.2, "freq_hz": 500.0, "sw_cond": 3.3, "seed": 101},
    {"id": "buried_sulphide", "name": "2. Buried Conductive Sulphide Body", "target_class": "Hydrothermal Sulphides", "depth_m": 2100.0, "target_cond": 5.2, "bg_cond": 0.18, "target_radius": 8.0, "burial_m": 4.5, "mag_moment": 750.0, "slope_deg": 3.5, "backscatter": -20.0, "sediment_m": 3.2, "assay": "Subsurface Sulphide Proxy", "noise_uv": 14.0, "altitude_m": 1.2, "freq_hz": 350.0, "sw_cond": 3.3, "seed": 102},
    {"id": "polymetallic_nodules", "name": "3. Distributed Polymetallic Nodule Field", "target_class": "Polymetallic Nodules", "depth_m": 4100.0, "target_cond": 0.35, "bg_cond": 0.18, "target_radius": 14.0, "burial_m": 0.1, "mag_moment": 65.0, "slope_deg": 1.8, "backscatter": -11.5, "sediment_m": 0.6, "assay": "Mn-Ni-Cu-Co Nodule Proxy", "noise_uv": 12.0, "altitude_m": 1.2, "freq_hz": 1000.0, "sw_cond": 3.2, "seed": 103},
    {"id": "cobalt_crust_seamount", "name": "4. Cobalt-Rich Crust on Seamount", "target_class": "Cobalt-Rich Ferromanganese Crusts", "depth_m": 1600.0, "target_cond": 0.48, "bg_cond": 0.12, "target_radius": 11.0, "burial_m": 0.05, "mag_moment": 380.0, "slope_deg": 16.5, "backscatter": -12.0, "sediment_m": 0.1, "assay": "Co-Mn Crust Proxy", "noise_uv": 13.0, "altitude_m": 1.4, "freq_hz": 750.0, "sw_cond": 3.3, "seed": 104},
    {"id": "ree_sediment_layer", "name": "5. Rare-Earth-Bearing Sediment Layer", "target_class": "Rare-Earth-Bearing Sediments", "depth_m": 3950.0, "target_cond": 0.28, "bg_cond": 0.16, "target_radius": 16.0, "burial_m": 1.2, "mag_moment": 35.0, "slope_deg": 2.0, "backscatter": -24.0, "sediment_m": 4.8, "assay": "REE-Phosphate Pelagic Clay Proxy", "noise_uv": 12.0, "altitude_m": 1.2, "freq_hz": 500.0, "sw_cond": 3.2, "seed": 105},
    {"id": "background_seabed", "name": "6. Background Seabed (No Target)", "target_class": "Background", "depth_m": 250.0, "target_cond": 0.15, "bg_cond": 0.15, "target_radius": 4.0, "burial_m": 2.0, "mag_moment": 0.0, "slope_deg": 1.5, "backscatter": -25.0, "sediment_m": 1.2, "assay": "None", "noise_uv": 12.0, "altitude_m": 1.2, "freq_hz": 500.0, "sw_cond": 3.3, "seed": 106},
    {"id": "weak_anomaly", "name": "7. Weak Conductive Anomaly", "target_class": "Hydrothermal Sulphides", "depth_m": 900.0, "target_cond": 1.1, "bg_cond": 0.16, "target_radius": 4.2, "burial_m": 2.5, "mag_moment": 160.0, "slope_deg": 4.5, "backscatter": -21.0, "sediment_m": 1.0, "assay": "Disseminated Sulphide Proxy", "noise_uv": 14.0, "altitude_m": 1.5, "freq_hz": 500.0, "sw_cond": 3.3, "seed": 107},
    {"id": "high_noise_survey", "name": "8. High-Noise Survey Environment", "target_class": "Hydrothermal Sulphides", "depth_m": 650.0, "target_cond": 4.2, "bg_cond": 0.15, "target_radius": 7.5, "burial_m": 1.2, "mag_moment": 650.0, "slope_deg": 5.0, "backscatter": -17.0, "sediment_m": 0.8, "assay": "Sulphide Proxy", "noise_uv": 95.0, "altitude_m": 1.2, "freq_hz": 500.0, "sw_cond": 3.3, "seed": 108},
    {"id": "multiple_anomalies", "name": "9. Multiple Overlapping Anomalies", "target_class": "Hydrothermal Sulphides", "depth_m": 1450.0, "target_cond": 5.8, "bg_cond": 0.15, "target_radius": 8.0, "burial_m": 1.0, "mag_moment": 900.0, "slope_deg": 6.0, "backscatter": -15.5, "sediment_m": 0.7, "assay": "Multi-Vent Sulphide Field", "noise_uv": 15.0, "altitude_m": 1.2, "freq_hz": 500.0, "sw_cond": 3.3, "seed": 109, "multi_target": True},
    {"id": "variable_altitude", "name": "10. Variable Sensor Altitude", "target_class": "Hydrothermal Sulphides", "depth_m": 800.0, "target_cond": 5.0, "bg_cond": 0.15, "target_radius": 7.5, "burial_m": 1.0, "mag_moment": 820.0, "slope_deg": 7.0, "backscatter": -17.0, "sediment_m": 0.6, "assay": "Sulphide Proxy", "noise_uv": 12.0, "altitude_m": 2.4, "freq_hz": 500.0, "sw_cond": 3.3, "seed": 110, "var_alt": True},
    {"id": "variable_frequency", "name": "11. Variable Operating Frequency (1500 Hz)", "target_class": "Hydrothermal Sulphides", "depth_m": 750.0, "target_cond": 4.8, "bg_cond": 0.15, "target_radius": 7.0, "burial_m": 1.0, "mag_moment": 700.0, "slope_deg": 4.2, "backscatter": -18.0, "sediment_m": 0.8, "assay": "Sulphide Proxy", "noise_uv": 12.0, "altitude_m": 1.2, "freq_hz": 1500.0, "sw_cond": 3.3, "seed": 111},
    {"id": "high_seawater_cond", "name": "12. High Seawater Conductivity (5.2 S/m Brine)", "target_class": "Hydrothermal Sulphides", "depth_m": 1950.0, "target_cond": 5.5, "bg_cond": 0.22, "target_radius": 8.0, "burial_m": 1.2, "mag_moment": 780.0, "slope_deg": 3.0, "backscatter": -16.5, "sediment_m": 1.1, "assay": "Brine-Pool Sulphide Proxy", "noise_uv": 16.0, "altitude_m": 1.2, "freq_hz": 500.0, "sw_cond": 5.2, "seed": 112},
    {"id": "deep_target_depth", "name": "13. Deeply Embedded Target (6.5 m Burial)", "target_class": "Hydrothermal Sulphides", "depth_m": 1400.0, "target_cond": 7.2, "bg_cond": 0.16, "target_radius": 10.0, "burial_m": 6.5, "mag_moment": 950.0, "slope_deg": 3.8, "backscatter": -21.0, "sediment_m": 5.0, "assay": "Deep Massive Sulphide", "noise_uv": 12.0, "altitude_m": 1.2, "freq_hz": 200.0, "sw_cond": 3.3, "seed": 113},
    {"id": "battery_limited", "name": "14. Battery-Limited Extended Survey", "target_class": "Hydrothermal Sulphides", "depth_m": 300.0, "target_cond": 4.5, "bg_cond": 0.15, "target_radius": 7.0, "burial_m": 1.0, "mag_moment": 650.0, "slope_deg": 3.0, "backscatter": -18.0, "sediment_m": 0.9, "assay": "Sulphide Proxy", "noise_uv": 12.0, "altitude_m": 1.2, "freq_hz": 500.0, "sw_cond": 3.3, "seed": 114, "initial_batt_v": 11.15},
    {"id": "nav_uncertainty", "name": "15. High Acoustic Navigation Uncertainty", "target_class": "Hydrothermal Sulphides", "depth_m": 3200.0, "target_cond": 5.4, "bg_cond": 0.15, "target_radius": 8.0, "burial_m": 1.2, "mag_moment": 840.0, "slope_deg": 5.2, "backscatter": -17.0, "sediment_m": 0.8, "assay": "Sulphide Proxy", "noise_uv": 15.0, "altitude_m": 1.2, "freq_hz": 500.0, "sw_cond": 3.3, "seed": 115, "nav_drift_mult": 2.4},
]


def get_scenario_by_id(scenario_id: str) -> Dict[str, Any]:
    for sc in SCENARIO_LIBRARY:
        if sc["id"] == scenario_id:
            return sc
    return SCENARIO_LIBRARY[0]


def generate_survey_mission_data(
    scenario_id: str = "massive_sulphide",
    width_m: float = 100.0,
    length_m: float = 100.0,
    spacing_m: float = 12.5,
    depth_m: float | None = None,
    tx_current_a: float = 1.8,
    freq_hz: float | None = None,
    seed: int | None = None,
) -> Dict[str, Any]:
    sc = get_scenario_by_id(scenario_id)
    rng = np.random.default_rng(seed if seed is not None else sc["seed"])
    d_m = float(depth_m if depth_m is not None else sc["depth_m"])
    f_hz = float(freq_hz if freq_hz is not None else sc["freq_hz"])

    nx = max(5, min(14, int(width_m / max(spacing_m, 5.0)) + 1))
    ny = max(5, min(14, int(length_m / max(spacing_m, 5.0)) + 1))
    xs = np.linspace(0.0, width_m, nx)
    ys = np.linspace(0.0, length_m, ny)

    # Target centers inside survey grid
    targets = [(width_m * 0.52, length_m * 0.48, sc["target_cond"], sc["mag_moment"])]
    if sc.get("multi_target"):
        targets.append((width_m * 0.25, length_m * 0.72, sc["target_cond"] * 0.8, sc["mag_moment"] * 0.7))
        targets.append((width_m * 0.78, length_m * 0.26, sc["target_cond"] * 0.7, sc["mag_moment"] * 0.55))

    # Lawn-mower survey track
    track_pts = []
    for row_idx, y in enumerate(ys):
        row_xs = xs if row_idx % 2 == 0 else xs[::-1]
        heading = 90.0 if row_idx % 2 == 0 else 270.0
        for x in row_xs:
            track_pts.append((float(x), float(y), heading))

    base_time = datetime(2026, 12, 5, 6, 0, 0, tzinfo=timezone.utc)
    batt_v = float(sc.get("initial_batt_v", 12.95))
    nav_mult = float(sc.get("nav_drift_mult", 1.0))

    records: List[Dict[str, Any]] = []
    anomalies: List[Dict[str, Any]] = []

    # Generate 2D bathymetry mesh (21 x 21) for 3D Seafloor Mapping Studio
    gx = np.linspace(0.0, width_m, 21)
    gy = np.linspace(0.0, length_m, 21)
    terrain_grid: List[Dict[str, float]] = []
    for yy in gy:
        for xx in gx:
            # Synthesize realistic ridge/seamount/basin topography matching scenario class
            if sc["target_class"] == "Cobalt-Rich Ferromanganese Crusts":
                relief = -18.0 * math.exp(-((xx - width_m * 0.5) ** 2 + (yy - length_m * 0.5) ** 2) / (2 * 28.0 ** 2))
            elif sc["target_class"] == "Hydrothermal Sulphides":
                relief = -5.5 * math.exp(-((xx - width_m * 0.52) ** 2 + (yy - length_m * 0.48) ** 2) / (2 * 14.0 ** 2)) + 1.4 * math.sin(xx * 0.08)
            else:
                relief = 1.2 * math.sin(xx * 0.05) * math.cos(yy * 0.05)
            z_depth = d_m + relief
            terrain_grid.append({"x_m": round(float(xx), 2), "y_m": round(float(yy), 2), "depth_m": round(z_depth, 2)})

    for idx, (x, y, heading) in enumerate(track_pts):
        alt = sc["altitude_m"] + (0.6 * math.sin(idx * 0.35) if sc.get("var_alt") else float(rng.normal(0, 0.05)))
        alt = max(0.4, alt)

        # Compute proximity to targets
        local_cond = sc["bg_cond"]
        local_mag_anom = 0.0
        for tx, ty, t_cond, t_mag in targets:
            dist = math.hypot(x - tx, y - ty)
            spread = max(sc["target_radius"] * 1.4, 8.0)
            w = math.exp(-0.5 * (dist / spread) ** 2)
            local_cond = max(local_cond, sc["bg_cond"] + (t_cond - sc["bg_cond"]) * w)
            local_mag_anom += t_mag * w * 0.35

        em_res = compute_em_response(
            tx_current_a=tx_current_a,
            freq_hz=f_hz,
            target_conductivity_sm=local_cond,
            background_conductivity_sm=sc["bg_cond"],
            target_radius_m=sc["target_radius"],
            target_burial_depth_m=sc["burial_m"],
            seawater_conductivity_sm=sc["sw_cond"],
            sensor_altitude_m=alt,
            env_noise_uv=sc["noise_uv"],
            seed=int(sc["seed"]) + idx,
        )

        # Magnetic components
        bx = 27500.0 + local_mag_anom * 0.65 + float(rng.normal(0, 12.0))
        by = 4200.0 + local_mag_anom * 0.18 + float(rng.normal(0, 12.0))
        bz = 34800.0 + local_mag_anom * 0.85 + float(rng.normal(0, 12.0))
        btot = math.sqrt(bx * bx + by * by + bz * bz)
        mag_delta = btot - math.sqrt(27500.0 ** 2 + 4200.0 ** 2 + 34800.0 ** 2)

        # Bathymetry at point
        local_depth = d_m + (1.2 * math.sin(x * 0.05) * math.cos(y * 0.05))
        temp_c = max(1.6, 22.0 * math.exp(-local_depth / 450.0) + 1.8 + float(rng.normal(0, 0.05)))
        power_w = round(4.8 + (tx_current_a ** 2) * 2.7 + float(rng.normal(0, 0.08)), 2)
        batt_v = max(10.1, batt_v - 0.008)
        pos_unc = round((0.6 + 0.008 * local_depth + 0.02 * idx) * nav_mult, 2)

        # Anomaly score
        em_excess = max(0.0, em_res["amplitude_mv"] - em_res["baseline_mv"])
        score = round(min(1.0, (em_excess / 25.0) * 0.65 + (abs(mag_delta) / 300.0) * 0.35), 3)

        rec = {
            "sample_idx": idx,
            "timestamp_utc": (base_time + timedelta(seconds=idx * 4)).isoformat(),
            "x_m": round(x, 2),
            "y_m": round(y, 2),
            "depth_m": round(local_depth, 2),
            "altitude_m": round(alt, 2),
            "heading_deg": heading,
            "em_inphase_mv": em_res["inphase_mv"],
            "em_quad_mv": em_res["quadrature_mv"],
            "em_apparent_cond": em_res["apparent_conductivity_sm"],
            "mag_x_nt": round(bx, 1),
            "mag_y_nt": round(by, 1),
            "mag_z_nt": round(bz, 1),
            "mag_total_nt": round(btot, 1),
            "water_temp_c": round(temp_c, 2),
            "battery_v": round(batt_v, 2),
            "power_w": power_w,
            "position_uncertainty_m": pos_unc,
            "sensor_state": "SURVEY_MAG_WINDOW" if idx % 5 == 0 else "SURVEY_EM_ACTIVE",
            "anomaly_score": score,
        }
        records.append(rec)

        if score >= 0.42 or (sc["target_class"] in ("Polymetallic Nodules", "Cobalt-Rich Ferromanganese Crusts", "Rare-Earth-Bearing Sediments") and idx == len(track_pts) // 2):
            interp = interpret_mineral_target(
                em_amplitude_mv=em_res["amplitude_mv"],
                em_phase_deg=em_res["phase_deg"],
                apparent_conductivity_sm=em_res["apparent_conductivity_sm"],
                mag_anomaly_nt=mag_delta,
                water_depth_m=local_depth,
                terrain_slope_deg=sc["slope_deg"],
                acoustic_backscatter_db=sc["backscatter"],
                sediment_thickness_m=sc["sediment_m"],
                synthetic_assay_context=sc["assay"],
            )
            anomalies.append({
                "sample_idx": idx,
                "x_m": rec["x_m"],
                "y_m": rec["y_m"],
                "depth_m": rec["depth_m"],
                "em_amplitude_mv": em_res["amplitude_mv"],
                "apparent_conductivity_sm": em_res["apparent_conductivity_sm"],
                "mag_anomaly_nt": round(mag_delta, 1),
                "anomaly_score": score,
                "interpretation": interp,
            })

    return {
        "scenario": sc,
        "summary": {
            "total_samples": len(records),
            "anomaly_count": len(anomalies),
            "max_em_apparent_cond_sm": round(max(r["em_apparent_cond"] for r in records), 3),
            "min_battery_v": round(min(r["battery_v"] for r in records), 2),
            "avg_power_w": round(sum(r["power_w"] for r in records) / len(records), 2),
            "max_position_uncertainty_m": round(max(r["position_uncertainty_m"] for r in records), 2),
        },
        "records": records,
        "anomalies": anomalies,
        "terrain_grid": terrain_grid,
    }
