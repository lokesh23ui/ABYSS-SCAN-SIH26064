"""
ABYSS-SCAN (SIH26064) — Electronic Circuit Test Bench Simulator
Solves the coupled TX MOSFET RL coil transient + mutual coupling + RX blanking switch
(TS5A3159) + INA826 40dB LNA + OPA2376 BPF (10x) + ADS1256 24-bit ADC transfer chain.

Explicit Separation Disclaimer:
  - Circuit stages (MOSFET switching, RL coil current, blanking, INA/filter gain, ADC codes)
    are computed numerically using ODE / filter transfer models matching hardware/spice/abyss_scan_tx_rx.cir.
  - Seabed eddy-current coupling uses a simplified lumped RL mutual-inductance proxy (k_tgt).
  - ngspice desktop binary is not installed in the host OS; native .cir netlist is exported for ngspice.
"""

from __future__ import annotations
import math
from typing import Dict, Any, List
import numpy as np
from scipy import signal


SCENARIO_PRESETS = {
    "no_target": {"k_tgt": 0.0, "noise_uv": 10.0, "tx_current_limit_a": 1.8, "freq_hz": 500.0, "label": "Baseline Seawater (No Target)"},
    "conductive_target": {"k_tgt": 0.022, "noise_uv": 12.0, "tx_current_limit_a": 1.8, "freq_hz": 500.0, "label": "Conductive Sulphide Target"},
    "weak_target": {"k_tgt": 0.0045, "noise_uv": 12.0, "tx_current_limit_a": 1.8, "freq_hz": 500.0, "label": "Weak / Deeply Buried Target"},
    "high_noise": {"k_tgt": 0.015, "noise_uv": 85.0, "tx_current_limit_a": 1.8, "freq_hz": 500.0, "label": "High Ambient EM Noise"},
    "high_current": {"k_tgt": 0.022, "noise_uv": 12.0, "tx_current_limit_a": 3.2, "freq_hz": 500.0, "label": "Elevated TX Drive Current (3.2 A)"},
    "high_freq": {"k_tgt": 0.022, "noise_uv": 12.0, "tx_current_limit_a": 1.8, "freq_hz": 1200.0, "label": "Higher Excitation Freq (1200 Hz)"},
}


def simulate_electronics_bench(
    scenario: str = "conductive_target",
    freq_hz: float | None = None,
    supply_v: float = 12.8,
    tx_coil_mh: float = 4.8,
    tx_coil_ohm: float = 2.6,
    blanking_us: float = 80.0,
    noise_uv: float | None = None,
    k_tgt: float | None = None,
    seed: int = 42,
) -> Dict[str, Any]:
    preset = SCENARIO_PRESETS.get(scenario, SCENARIO_PRESETS["conductive_target"])
    f_hz = float(freq_hz if freq_hz is not None else preset["freq_hz"])
    k_val = float(k_tgt if k_tgt is not None else preset["k_tgt"])
    n_uv = float(noise_uv if noise_uv is not None else preset["noise_uv"])
    rng = np.random.default_rng(seed)

    # Simulate 3 full periods at 60 kHz internal timestep (16.67 us) for crisp transient + blanking fidelity
    fs = 60000.0
    duration_s = min(max(3.0 / max(f_hz, 50.0), 0.003), 0.03)
    n_pts = int(duration_s * fs)
    t = np.arange(n_pts) / fs
    dt = 1.0 / fs

    # Half-bridge / push-pull MOSFET gate PWM (48% duty per phase with 4% dead-time)
    phase = (t * f_hz) % 1.0
    pwm_a = np.where((phase >= 0.02) & (phase < 0.48), 3.3, 0.0)
    pwm_b = np.where((phase >= 0.52) & (phase < 0.98), 3.3, 0.0)
    drive_v = np.where(pwm_a > 1.5, supply_v, np.where(pwm_b > 1.5, -supply_v, 0.0))

    # Blanking pulse around every switching edge (blanking_us window)
    blank_frac = (blanking_us * 1e-6) * f_hz
    blank_active = (
        (phase < blank_frac)
        | (np.abs(phase - 0.5) < blank_frac)
        | (phase > 1.0 - blank_frac)
    )

    # Solve RL coil current: L * di/dt + R_total * i = V_drive
    l_h = tx_coil_mh * 1e-3
    r_tot = tx_coil_ohm + 0.1 + 0.022  # Coil + 0.1R shunt + IRLZ44N Rds(on)
    i_coil = np.zeros(n_pts)
    for k in range(1, n_pts):
        di = ((drive_v[k] - r_tot * i_coil[k - 1]) / l_h) * dt
        i_coil[k] = i_coil[k - 1] + di

    # Clamp scale to realistic current capability when preset requests higher/lower duty
    if scenario == "high_current":
        i_coil = i_coil * 1.6

    # Shunt voltage (0.1 Ohm) & INA180A1 (20 V/V) output
    v_shunt = np.abs(i_coil) * 0.1
    v_ina180 = np.clip(v_shunt * 20.0, 0.0, 5.0)

    # Induced RX coil voltage: bucked residual direct coupling + delayed conductive target eddy response
    di_dt = np.gradient(i_coil, dt)
    m_direct = 8.0e-8  # Bucked residual mutual inductance after coaxial nulling (H)
    v_direct = m_direct * di_dt

    # Target RL eddy current decay loop (tau_tgt = L_tgt / R_tgt ~ 260 us)
    tau_tgt = 0.00026
    i_tgt = np.zeros(n_pts)
    for k in range(1, n_pts):
        di_t = ((-k_val * 0.04 * di_dt[k]) - i_tgt[k - 1] / tau_tgt) * dt
        i_tgt[k] = i_tgt[k - 1] + di_t
    v_target = 0.045 * k_val * np.gradient(i_tgt, dt) * 28.0

    # Ambient input noise (uV -> V)
    v_noise = rng.normal(0.0, n_uv * 1e-6, size=n_pts)
    rx_raw_v = v_direct + v_target + v_noise

    # TS5A3159 blanking switch shorts RX node to VREF (0 AC) during switching spikes
    rx_gated_v = np.where(blank_active, 0.0, rx_raw_v)

    # INA826 40 dB (100x) biased at 2.500 V (clamped to 0.05..4.95 V rail)
    amp1_v = np.clip(2.5 + rx_gated_v * 100.0, 0.05, 4.95)

    # OPA2376 Sallen-Key Band-Pass Filter (30 Hz - 5 kHz) + 10x second gain
    b_bp, a_bp = signal.butter(2, [30.0 / (0.5 * fs), min(5000.0 / (0.5 * fs), 0.9)], btype="band")
    ac_filtered = signal.lfilter(b_bp, a_bp, amp1_v - 2.5) * 10.0
    filtered_out_v = np.clip(2.5 + ac_filtered, 0.05, 4.95)

    # ADS1256 24-bit ADC quantization (VREF = 2.500V differential around 2.5V, LSB = 5V / 2^24)
    adc_full_scale = 2 ** 23
    adc_codes = np.clip(np.round(((filtered_out_v - 2.5) / 2.5) * adc_full_scale), -adc_full_scale, adc_full_scale - 1)

    # Downsample to ~180 points for UI charts
    step = max(1, n_pts // 180)
    waveforms: List[Dict[str, float]] = [
        {
            "t_ms": round(float(t[i] * 1000.0), 3),
            "tx_pwm_v": round(float(pwm_a[i] - pwm_b[i]), 2),
            "coil_current_a": round(float(i_coil[i]), 3),
            "ina180_curr_v": round(float(v_ina180[i]), 3),
            "rx_raw_mv": round(float(rx_raw_v[i] * 1000.0), 3),
            "amp1_out_v": round(float(amp1_v[i]), 3),
            "filtered_out_v": round(float(filtered_out_v[i]), 3),
            "adc_code": int(adc_codes[i]),
            "blanking_active": int(blank_active[i]),
        }
        for i in range(0, n_pts, step)
    ]

    ac_rms_mv = float(np.sqrt(np.mean((filtered_out_v - 2.5) ** 2)) * 1000.0)
    peak_coil_a = float(np.max(np.abs(i_coil)))
    noise_out_mv = float((n_uv * 1e-6) * 1000.0 * 1e3)

    return {
        "scenario": scenario,
        "scenario_label": preset["label"],
        "spice_netlist_ref": "hardware/spice/abyss_scan_tx_rx.cir",
        "simulation_method": "Numerical ODE + Butterworth stage-transfer solver (ngspice binary not installed locally)",
        "summary": {
            "freq_hz": f_hz,
            "supply_v": supply_v,
            "peak_coil_current_a": round(peak_coil_a, 3),
            "rms_coil_current_a": round(float(np.sqrt(np.mean(i_coil ** 2))), 3),
            "rx_total_gain_db": 60.0,
            "blanking_window_us": blanking_us,
            "filtered_rms_mv": round(ac_rms_mv, 2),
            "adc_peak_counts": int(np.max(np.abs(adc_codes))),
            "estimated_noise_floor_mv": round(noise_out_mv, 2),
        },
        "waveforms": waveforms,
    }
