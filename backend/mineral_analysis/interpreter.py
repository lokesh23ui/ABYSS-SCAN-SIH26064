"""
ABYSS-SCAN (SIH26064) — Mineral Exploration & Multi-Class Interpretation Engine
Supports all 4 MoES deposit classes with distinct geophysical & terrain rules.
Explicitly avoids claiming one EM detector conclusively identifies all 4 classes,
and never presents uncalibrated model scores as validated ore probabilities.
"""

from __future__ import annotations
from typing import Dict, Any, List


def interpret_mineral_target(
    em_amplitude_mv: float,
    em_phase_deg: float,
    apparent_conductivity_sm: float,
    mag_anomaly_nt: float,
    water_depth_m: float,
    terrain_slope_deg: float,
    acoustic_backscatter_db: float = -22.0,
    sediment_thickness_m: float = 0.8,
    synthetic_assay_context: str = "None",
) -> Dict[str, Any]:
    evidence_for: List[str] = []
    evidence_against: List[str] = []

    # Score each deposit hypothesis independently using physics + geological compatibility
    scores = {
        "Hydrothermal Sulphides": 0.0,
        "Polymetallic Nodules": 0.0,
        "Cobalt-Rich Ferromanganese Crusts": 0.0,
        "Rare-Earth-Bearing Sediments": 0.0,
    }

    # 1. Hydrothermal Sulphides (Primary EM conductivity target)
    if apparent_conductivity_sm >= 1.2 and em_amplitude_mv >= 15.0:
        scores["Hydrothermal Sulphides"] += 0.55
        evidence_for.append(f"Strong conductive EM anomaly (apparent sigma = {apparent_conductivity_sm:.2f} S/m, {em_amplitude_mv:.1f} mV)")
    elif apparent_conductivity_sm >= 0.45:
        scores["Hydrothermal Sulphides"] += 0.28
        evidence_for.append(f"Moderate conductive contrast (apparent sigma = {apparent_conductivity_sm:.2f} S/m)")
    else:
        evidence_against.append("Weak/background EM conductivity reduces massive sulphide likelihood")

    if abs(mag_anomaly_nt) >= 120.0:
        scores["Hydrothermal Sulphides"] += 0.22
        scores["Cobalt-Rich Ferromanganese Crusts"] += 0.15
        evidence_for.append(f"Associated magnetic dipole perturbation ({mag_anomaly_nt:+.1f} nT)")

    if 800.0 <= water_depth_m <= 3800.0:
        scores["Hydrothermal Sulphides"] += 0.10

    # 2. Polymetallic Nodules (Abyssal plains, flat slope, high acoustic backscatter proxy, weak EM)
    if terrain_slope_deg <= 4.0 and water_depth_m >= 3200.0:
        scores["Polymetallic Nodules"] += 0.35
        evidence_for.append(f"Flat abyssal plain bathymetry (slope {terrain_slope_deg:.1f} deg, depth {water_depth_m:.0f} m)")
    if acoustic_backscatter_db >= -16.0:
        scores["Polymetallic Nodules"] += 0.32
        evidence_for.append(f"Elevated acoustic backscatter proxy ({acoustic_backscatter_db:.1f} dB) consistent with surface nodule clustering")
    if apparent_conductivity_sm < 0.6:
        scores["Polymetallic Nodules"] += 0.12

    # 3. Cobalt-Rich Crusts (Seamount flanks, steep slope 6-28 deg, volcanic magnetic context)
    if 6.0 <= terrain_slope_deg <= 28.0 and 800.0 <= water_depth_m <= 2600.0:
        scores["Cobalt-Rich Ferromanganese Crusts"] += 0.48
        evidence_for.append(f"Seamount flank morphology (slope {terrain_slope_deg:.1f} deg at {water_depth_m:.0f} m)")
    if acoustic_backscatter_db >= -14.0 and terrain_slope_deg >= 6.0:
        scores["Cobalt-Rich Ferromanganese Crusts"] += 0.18
    if abs(mag_anomaly_nt) >= 80.0 and terrain_slope_deg >= 6.0:
        scores["Cobalt-Rich Ferromanganese Crusts"] += 0.15

    # 4. Rare-Earth-Bearing Sediments (Thick pelagic clay > 2m, gentle basin, low mag/EM, assay context)
    if sediment_thickness_m >= 2.0 and terrain_slope_deg <= 5.0:
        scores["Rare-Earth-Bearing Sediments"] += 0.38
        evidence_for.append(f"Thick pelagic sediment cover ({sediment_thickness_m:.1f} m) on low-gradient basin")
    if "REE" in synthetic_assay_context.upper() or "PHOSPHATE" in synthetic_assay_context.upper():
        scores["Rare-Earth-Bearing Sediments"] += 0.38
        evidence_for.append(f"Synthetic geochemical assay context indicates {synthetic_assay_context}")
    elif apparent_conductivity_sm < 0.45 and abs(mag_anomaly_nt) < 50.0 and sediment_thickness_m >= 2.0:
        scores["Rare-Earth-Bearing Sediments"] += 0.22

    if "MN" in synthetic_assay_context.upper() or "NODULE" in synthetic_assay_context.upper():
        scores["Polymetallic Nodules"] += 0.20
    if "CO" in synthetic_assay_context.upper() or "CRUST" in synthetic_assay_context.upper():
        scores["Cobalt-Rich Ferromanganese Crusts"] += 0.22
    if "CU" in synthetic_assay_context.upper() or "ZN" in synthetic_assay_context.upper() or "SULPHIDE" in synthetic_assay_context.upper():
        scores["Hydrothermal Sulphides"] += 0.18

    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    top_class, top_score = ranked[0]
    top_score = min(round(top_score, 2), 0.95)

    if top_score < 0.35:
        category = "Background / Insufficient Evidence"
        candidate = "No distinct mineralized anomaly"
        next_step = "Continue grid survey or verify sensor altitude (< 1.5 m) and noise floor."
    elif top_class == "Hydrothermal Sulphides":
        category = "Conductive + Magnetic Anomaly" if abs(mag_anomaly_nt) >= 120 else "Conductive Anomaly"
        candidate = "Possible mineralized zone — Hydrothermal Sulphide target"
        next_step = "Perform high-density cross-line EM pass, ROV visual inspection, and gravity core / grab sampling."
    elif top_class == "Polymetallic Nodules":
        category = "Terrain & Backscatter Compatibility"
        candidate = "Possible mineralized zone — Polymetallic Nodule field"
        next_step = "EM alone cannot confirm nodules; schedule seafloor optical drop-camera survey and box-core sampling."
    elif top_class == "Cobalt-Rich Ferromanganese Crusts":
        category = "Seamount Terrain & Magnetic Compatibility"
        candidate = "Possible mineralized zone — Cobalt-Rich Crust substrate"
        next_step = "Verify exposed basalt/crust outcrop via multibeam backscatter, ROV video, and rock dredge sampling."
    else:
        category = "Sedimentary Geochemical Context"
        candidate = "Possible mineralized zone — REE-Bearing Pelagic Sediment"
        next_step = "EM cannot directly resolve REE ions; confirm via piston core sampling and ICP-MS geochemical assay."

    return {
        "candidate_target": candidate,
        "anomaly_category": category,
        "primary_interpretation": top_class,
        "model_confidence_index": top_score,
        "uncertainty_note": "Uncalibrated synthetic index. EM induction primarily constrains bulk conductivity; physical sampling is mandatory.",
        "supporting_evidence": evidence_for or ["Nominal background geophysical response"],
        "conflicting_evidence": evidence_against or ["No major geophysical contradiction detected in synthetic inputs"],
        "suggested_next_investigation": next_step,
        "class_compatibility_scores": {k: min(round(v, 2), 0.95) for k, v in ranked},
    }
