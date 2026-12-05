"""
ABYSS-SCAN (SIH26064) — Power Budget, Hydrostatic Pressure & Cost Assessment
Provides physics-based engineering calculations with explicit untestability/indicative disclaimers.
"""

from __future__ import annotations
import math
from typing import Dict, Any, List
from hardware.hardware_spec import BOM_ITEMS


def calculate_power_budget(
    battery_wh: float = 76.8,
    tx_current_a: float = 1.8,
    tx_duty_cycle: float = 0.75,
    tx_coil_ohm: float = 2.6,
    rx_afe_w: float = 0.35,
    esp32_proc_w: float = 0.85,
    sd_logging_w: float = 0.25,
    sensors_w: float = 0.18,
    idle_overhead_w: float = 0.30,
    mission_duration_h: float = 4.0,
) -> Dict[str, Any]:
    # Transmitter load: I^2 * R_total / buck_driver_efficiency (~0.85) * duty
    r_total = tx_coil_ohm + 0.1 + 0.044
    tx_instant_w = ((tx_current_a ** 2) * r_total) / 0.85
    tx_avg_w = round(tx_instant_w * tx_duty_cycle, 2)

    total_avg_w = round(tx_avg_w + rx_afe_w + esp32_proc_w + sd_logging_w + sensors_w + idle_overhead_w, 2)
    usable_wh = round(battery_wh * 0.85, 2)  # 85% DoD safe limit for LiFePO4
    endurance_h = round(usable_wh / max(total_avg_w, 0.1), 2)
    energy_consumed_wh = round(total_avg_w * mission_duration_h, 2)
    remaining_wh = round(max(0.0, usable_wh - energy_consumed_wh), 2)

    breakdown = [
        {"subsystem": "EM Transmitter Stage", "watts": tx_avg_w, "pct": round(100 * tx_avg_w / total_avg_w, 1)},
        {"subsystem": "ESP32-S3 Controller", "watts": esp32_proc_w, "pct": round(100 * esp32_proc_w / total_avg_w, 1)},
        {"subsystem": "RX AFE & ADS1256 ADC", "watts": rx_afe_w, "pct": round(100 * rx_afe_w / total_avg_w, 1)},
        {"subsystem": "Power Reg & Idle", "watts": idle_overhead_w, "pct": round(100 * idle_overhead_w / total_avg_w, 1)},
        {"subsystem": "MicroSD & DS3231", "watts": sd_logging_w, "pct": round(100 * sd_logging_w / total_avg_w, 1)},
        {"subsystem": "RM3100 + Keller + Temp", "watts": sensors_w, "pct": round(100 * sensors_w / total_avg_w, 1)},
    ]

    return {
        "battery_nominal_wh": battery_wh,
        "usable_energy_wh": usable_wh,
        "total_avg_power_w": total_avg_w,
        "estimated_endurance_hours": endurance_h,
        "mission_duration_h": mission_duration_h,
        "energy_consumed_wh": energy_consumed_wh,
        "remaining_energy_wh": remaining_wh,
        "battery_sufficient": remaining_wh > 0,
        "breakdown": breakdown,
    }


def calculate_pressure_envelope(
    depth_m: float = 250.0,
    housing_material: str = "6061-T6 Aluminum",
    outer_diameter_mm: float = 168.0,
    wall_thickness_mm: float = 10.0,
    sensor_rating_bar: float = 100.0,
) -> Dict[str, Any]:
    # Hydrostatic pressure: P(bar) = 1.01325 + rho * g * depth / 1e5
    rho_sw = 1025.0  # kg/m^3 seawater
    g = 9.80665
    pressure_pa = 101325.0 + rho_sw * g * depth_m
    pressure_bar = pressure_pa / 1e5
    pressure_mpa = pressure_pa / 1e6

    # Conceptual thin/thick-wall hoop stress approximation: sigma_h = P * R_outer / t
    r_outer_m = (outer_diameter_mm / 2.0) / 1000.0
    t_m = wall_thickness_mm / 1000.0
    hoop_stress_mpa = (pressure_pa * r_outer_m / max(t_m, 1e-4)) / 1e6

    yield_mpa = 828.0 if "Ti-6Al-4V" in housing_material else 276.0
    conceptual_max_bar = 250.0 if "Ti-6Al-4V" in housing_material else 65.0
    safety_factor = round(yield_mpa / max(hoop_stress_mpa, 0.1), 2)

    warning = None
    if pressure_bar > sensor_rating_bar:
        warning = f"PRESSURE EXCEEDS TRANSDUCER RATING ({pressure_bar:.1f} bar > {sensor_rating_bar:.0f} bar). Upgrade transducer or limit depth."
    elif pressure_bar > conceptual_max_bar:
        warning = f"CONCEPTUAL HOUSING ENVELOPE EXCEEDED for {housing_material} ({pressure_bar:.1f} bar > {conceptual_max_bar:.0f} bar). Requires Ti-6Al-4V + FEA + hyperbaric chamber test."
    elif safety_factor < 2.0:
        warning = f"Safety factor ({safety_factor}x) below 2.0x conceptual marine threshold."

    curve: List[Dict[str, float]] = []
    for d in [0, 100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 4000]:
        p_b = round((101325.0 + rho_sw * g * d) / 1e5, 2)
        hs = round(((101325.0 + rho_sw * g * d) * r_outer_m / max(t_m, 1e-4)) / 1e6, 2)
        curve.append({"depth_m": float(d), "pressure_bar": p_b, "hoop_stress_mpa": hs, "conceptual_limit_bar": conceptual_max_bar})

    return {
        "depth_m": depth_m,
        "ambient_pressure_bar": round(pressure_bar, 2),
        "ambient_pressure_mpa": round(pressure_mpa, 3),
        "housing_material": housing_material,
        "yield_strength_mpa": yield_mpa,
        "estimated_hoop_stress_mpa": round(hoop_stress_mpa, 2),
        "conceptual_safety_factor": safety_factor,
        "conceptual_envelope_bar": conceptual_max_bar,
        "pressure_warning": warning,
        "certification_disclaimer": "CONCEPTUAL ANALYTICAL ESTIMATE ONLY — NOT DEEP-OCEAN CERTIFIED. Physical FEA, buckling analysis, O-ring gland qualification, and hydrostatic chamber testing are required.",
        "pressure_curve": curve,
    }


def calculate_cost_estimate(overrides: Dict[str, float] | None = None) -> Dict[str, Any]:
    ov = overrides or {}
    subsystems: Dict[str, float] = {}
    items_out = []
    for item in BOM_ITEMS:
        sub = item["subsystem"]
        unit_usd = float(ov.get(item["ref"], item["indicative_unit_usd"]))
        ext_usd = round(unit_usd * item["qty"], 2)
        subsystems[sub] = round(subsystems.get(sub, 0.0) + ext_usd, 2)
        items_out.append({**item, "indicative_unit_usd": unit_usd, "extended_usd": ext_usd})

    total_usd = round(sum(subsystems.values()), 2)
    total_inr = round(total_usd * 85.5, 0)
    return {
        "disclaimer": "All prices are indicative engineering budget estimates, NOT confirmed supplier quotations.",
        "total_indicative_usd": total_usd,
        "total_indicative_inr": total_inr,
        "estimated_daily_survey_op_usd": round(total_usd * 0.08 + 120.0, 2),
        "by_subsystem": [{"subsystem": k, "usd": v} for k, v in subsystems.items()],
        "items": items_out,
    }
