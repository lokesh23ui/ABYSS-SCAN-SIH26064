"""
ABYSS-SCAN (SIH26064) — Electromagnetic Sensing Forward Model
Simplified controlled-source / inductive marine EM response model inspired by:
  - Ishizu et al. (2024), Geophysics, DOI: 10.1190/geo2023-0389.1
  - Ishizu & Kasaya (2026), The Leading Edge, DOI: 10.1190/tle-2026-1104

Explicit Engineering Limitation:
  This is a simplified quasi-static inductive dipole forward model for a
  low-cost compact seabed sensor. It is NOT equivalent to a full 3D finite-element
  marine CSEM inversion/survey system.
"""

from __future__ import annotations
import math
from typing import Dict, Any, List
import numpy as np

MU_0 = 4.0e-7 * math.pi  # Vacuum magnetic permeability (H/m)


def skin_depth(freq_hz: float, conductivity_sm: float) -> float:
    if freq_hz <= 0 or conductivity_sm <= 0:
        return 1e6
    omega = 2.0 * math.pi * freq_hz
    return math.sqrt(2.0 / (omega * MU_0 * conductivity_sm))


def compute_em_response(
    tx_radius_m: float = 0.074,
    tx_turns: int = 120,
    tx_current_a: float = 1.8,
    rx_radius_m: float = 0.050,
    rx_turns: int = 280,
    rx_gain: float = 1000.0,
    freq_hz: float = 500.0,
    target_conductivity_sm: float = 4.5,
    background_conductivity_sm: float = 0.15,
    target_radius_m: float = 6.0,
    target_burial_depth_m: float = 1.5,
    seawater_conductivity_sm: float = 3.3,
    sensor_altitude_m: float = 1.2,
    rx_orientation_deg: float = 0.0,
    env_noise_uv: float = 12.0,
    seed: int = 42,
) -> Dict[str, Any]:
    rng = np.random.default_rng(seed)
    omega = 2.0 * math.pi * max(freq_hz, 1.0)

    # Transmitter magnetic dipole moment (A*m^2)
    tx_area = math.pi * (tx_radius_m ** 2)
    rx_area = math.pi * (rx_radius_m ** 2)
    m_tx = tx_turns * tx_current_a * tx_area

    # Seawater electromagnetic skin depth & propagation attenuation
    delta_sw = skin_depth(freq_hz, seawater_conductivity_sm)
    standoff_m = max(sensor_altitude_m + target_burial_depth_m, 0.35)
    attenuation = math.exp(-2.0 * standoff_m / max(delta_sw, 0.1))
    sw_phase_shift = (2.0 * standoff_m / max(delta_sw, 0.1))

    # Orientation coupling cos(theta)
    orient_factor = max(0.05, abs(math.cos(math.radians(rx_orientation_deg))))

    # Primary geometric coupling (residual bucked coupling ~0.04% after coaxial nulling & blanking)
    primary_b_nt = (MU_0 * m_tx) / (2.0 * math.pi * (0.18 ** 3)) * 1e9
    residual_primary_mv = (omega * rx_turns * rx_area * (primary_b_nt * 1e-9) * 0.0004) * rx_gain * 1e3

    # Inductive response parameter alpha = omega * mu0 * sigma * a^2 (Ward & Hohmann proxy)
    def inductive_transfer(sigma_sm: float, body_r: float) -> complex:
        alpha = omega * MU_0 * max(sigma_sm, 1e-5) * (body_r ** 2)
        q = (1j * alpha) / (3.0 + 1j * alpha)
        return q

    q_target = inductive_transfer(target_conductivity_sm, target_radius_m)
    q_bg = inductive_transfer(background_conductivity_sm, target_radius_m)
    q_contrast = inductive_transfer(max(target_conductivity_sm - background_conductivity_sm, 0.0), target_radius_m)

    # Geometric coupling factor scaled for realistic 1-3 m standoff compact CSEM loop response
    geom_target = ((target_radius_m ** 3) / ((standoff_m + 0.5 * target_radius_m) ** 5)) * 1.45
    geom_bg = (1.0 / ((sensor_altitude_m + 1.5) ** 3)) * 0.012

    # Induced secondary EMF at RX coil terminals (V), amplified by rx_gain -> mV
    sec_field_factor = (MU_0 * m_tx) / (4.0 * math.pi)
    e_bg = omega * rx_turns * rx_area * sec_field_factor * geom_bg * q_bg * attenuation * orient_factor
    e_tgt = omega * rx_turns * rx_area * sec_field_factor * geom_target * q_contrast * attenuation * orient_factor

    # Apply seawater propagation phase rotation
    phase_rot = complex(math.cos(-sw_phase_shift), math.sin(-sw_phase_shift))
    e_bg_rot = e_bg * phase_rot
    e_tgt_rot = e_tgt * phase_rot

    # Effective lock-in filtered noise floor (narrowband integration reduces env_noise_uv by ~10x)
    noise_mv_rms = (env_noise_uv * 0.08 * 1e-6) * rx_gain * 1e3
    noise_i = float(rng.normal(0, noise_mv_rms * 0.5))
    noise_q = float(rng.normal(0, noise_mv_rms * 0.5))

    baseline_mv = abs(e_bg_rot) * rx_gain * 1e3
    sec_complex_mv = (e_tgt_rot + e_bg_rot) * rx_gain * 1e3
    inphase_mv = float(sec_complex_mv.real + noise_i)
    quadrature_mv = float(sec_complex_mv.imag + noise_q)
    amplitude_mv = float(math.hypot(inphase_mv, quadrature_mv))
    phase_deg = float(math.degrees(math.atan2(quadrature_mv, inphase_mv)))

    signal_only_mv = abs(e_tgt_rot) * rx_gain * 1e3
    snr_db = float(20.0 * math.log10(max(signal_only_mv, 1e-6) / max(noise_mv_rms, 1e-6)))

    # Apparent conductivity estimate from quadrature/amplitude ratio
    ratio = min(max((amplitude_mv - baseline_mv) / max(baseline_mv, 0.05), 0.0), 50.0)
    apparent_cond_sm = round(background_conductivity_sm + ratio * 0.32 * (standoff_m / 2.5), 4)

    # Frequency sweep (50 Hz to 5000 Hz)
    freqs = [50, 100, 200, 350, 500, 750, 1000, 1500, 2500, 4000, 5000]
    freq_sweep: List[Dict[str, float]] = []
    for f in freqs:
        w = 2.0 * math.pi * f
        d_sw = skin_depth(f, seawater_conductivity_sm)
        att = math.exp(-2.0 * standoff_m / max(d_sw, 0.1))
        qt = inductive_transfer(target_conductivity_sm, target_radius_m)
        qb = inductive_transfer(background_conductivity_sm, target_radius_m)
        vt = abs(w * rx_turns * rx_area * sec_field_factor * geom_target * qt * att * orient_factor) * rx_gain * 1e3
        vb = abs(w * rx_turns * rx_area * sec_field_factor * geom_bg * qb * att * orient_factor) * rx_gain * 1e3
        ph = math.degrees(math.atan2(qt.imag, qt.real)) - math.degrees(2.0 * standoff_m / max(d_sw, 0.1))
        freq_sweep.append({
            "freq_hz": float(f),
            "target_mv": round(vt + vb, 3),
            "baseline_mv": round(vb, 3),
            "phase_deg": round(ph, 2),
        })

    # Altitude sensitivity sweep (0.3 m to 4.5 m)
    altitudes = [0.3, 0.6, 0.9, 1.2, 1.6, 2.0, 2.5, 3.0, 3.8, 4.5]
    altitude_sweep: List[Dict[str, float]] = []
    for alt in altitudes:
        st = max(alt + target_burial_depth_m, 0.35)
        att_a = math.exp(-2.0 * st / max(delta_sw, 0.1))
        g_t = ((target_radius_m ** 3) / ((st + 0.5 * target_radius_m) ** 5)) * 1.45
        g_b = (1.0 / ((alt + 1.5) ** 3)) * 0.012
        vt_a = abs(omega * rx_turns * rx_area * sec_field_factor * g_t * q_contrast * att_a * orient_factor) * rx_gain * 1e3
        vb_a = abs(omega * rx_turns * rx_area * sec_field_factor * g_b * q_bg * att_a * orient_factor) * rx_gain * 1e3
        altitude_sweep.append({
            "altitude_m": alt,
            "target_mv": round(vt_a + vb_a, 3),
            "baseline_mv": round(vb_a, 3),
        })

    return {
        "model_disclaimer": "Modelled quasi-static inductive dipole response; not field data and not equivalent to full 3D marine CSEM.",
        "tx_dipole_moment_am2": round(m_tx, 3),
        "seawater_skin_depth_m": round(delta_sw, 2),
        "primary_field_nt": round(primary_b_nt, 2),
        "residual_primary_mv": round(residual_primary_mv, 3),
        "baseline_mv": round(baseline_mv, 3),
        "inphase_mv": round(inphase_mv, 3),
        "quadrature_mv": round(quadrature_mv, 3),
        "amplitude_mv": round(amplitude_mv, 3),
        "phase_deg": round(phase_deg, 2),
        "apparent_conductivity_sm": apparent_cond_sm,
        "snr_db": round(snr_db, 2),
        "frequency_sweep": freq_sweep,
        "altitude_sweep": altitude_sweep,
    }
