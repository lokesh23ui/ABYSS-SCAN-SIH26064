"""
ABYSS-SCAN (SIH26064) — 3-Axis Magnetic Sensing Model (RM3100 Proxy)
Simulates geomagnetic background vector, dipole anomaly perturbation,
sensor heading/tilt rotation, RM3100 13 nT quantization, and time-multiplexing
interference checks against the EM transmitter coil.
"""

from __future__ import annotations
import math
from typing import Dict, Any, List
import numpy as np


def compute_magnetic_profile(
    target_moment_am2: float = 850.0,
    target_x_m: float = 50.0,
    target_y_m: float = 50.0,
    target_depth_below_seabed_m: float = 2.0,
    sensor_altitude_m: float = 1.2,
    heading_deg: float = 0.0,
    noise_nt: float = 15.0,
    tx_blanked_for_mag: bool = True,
    bg_bx_nt: float = 27500.0,
    bg_by_nt: float = 4200.0,
    bg_bz_nt: float = 34800.0,
    seed: int = 42,
) -> Dict[str, Any]:
    rng = np.random.default_rng(seed)

    # Profile along a 100 m transect passing through target_x_m at y = target_y_m
    xs = np.linspace(0.0, 100.0, 51)
    dz = sensor_altitude_m + target_depth_below_seabed_m
    mu0_4pi = 1e-7  # T*m/A -> *1e9 for nT -> 100.0

    # Target dipole moment vector (induced along geomagnetic inclination)
    bg_vec = np.array([bg_bx_nt, bg_by_nt, bg_bz_nt], dtype=float)
    bg_norm = np.linalg.norm(bg_vec)
    m_dir = bg_vec / max(bg_norm, 1.0)
    m_vec = target_moment_am2 * m_dir

    # Sensor rotation matrix for heading
    rad = math.radians(heading_deg)
    rot = np.array([
        [math.cos(rad), math.sin(rad), 0.0],
        [-math.sin(rad), math.cos(rad), 0.0],
        [0.0, 0.0, 1.0],
    ])

    # Residual TX coil coupling if TX is NOT disabled during RM3100 window
    tx_interference_nt = 0.0 if tx_blanked_for_mag else 1850.0

    samples: List[Dict[str, float]] = []
    peak_anomaly_nt = 0.0
    for x in xs:
        r_vec = np.array([float(x) - target_x_m, 0.0, -dz], dtype=float)
        r = float(np.linalg.norm(r_vec))
        r = max(r, 0.5)
        dot_mr = float(np.dot(m_vec, r_vec))
        b_anom_t = mu0_4pi * ((3.0 * dot_mr * r_vec) / (r ** 5) - m_vec / (r ** 3))
        b_anom_nt = b_anom_t * 1e9

        b_total_world = bg_vec + b_anom_nt + np.array([0.0, 0.0, tx_interference_nt])
        b_sensor = rot @ b_total_world + rng.normal(0.0, noise_nt, size=3)

        # Quantize to RM3100 13 nT resolution @ 200 cycle count
        b_q = np.round(b_sensor / 13.0) * 13.0
        total_field = float(np.linalg.norm(b_q))
        anom_scalar = float(total_field - bg_norm)
        if abs(anom_scalar) > abs(peak_anomaly_nt):
            peak_anomaly_nt = anom_scalar

        samples.append({
            "distance_m": round(float(x), 2),
            "bx_nt": round(float(b_q[0]), 2),
            "by_nt": round(float(b_q[1]), 2),
            "bz_nt": round(float(b_q[2]), 2),
            "total_field_nt": round(total_field, 2),
            "anomaly_nt": round(anom_scalar, 2),
        })

    return {
        "sensor_model": "PNI RM3100 (13 nT resolution @ 200CC, +/-800 uT range)",
        "time_multiplexed_tx_off": tx_blanked_for_mag,
        "tx_interference_warning": None if tx_blanked_for_mag else "TX active during mag window: +1850 nT residual coil bias injected",
        "background_total_nt": round(float(bg_norm), 2),
        "peak_anomaly_nt": round(float(peak_anomaly_nt), 2),
        "samples": samples,
    }
