"""
ABYSS-SCAN (SIH26064) — SciPy/NumPy Signal Processing Pipeline
Performs DC baseline correction, moving average, Butterworth LPF & BPF,
normalization, RMS, FFT spectrum, lock-in amplitude/phase extraction,
SNR estimation, and MAD/Z-score anomaly thresholding.
"""

from __future__ import annotations
import math
from typing import Dict, Any, List, Optional
import numpy as np
from scipy import signal


def run_signal_processing(
    fs_hz: float = 4000.0,
    carrier_freq_hz: float = 500.0,
    anomaly_amplitude_mv: float = 18.0,
    noise_std_mv: float = 3.5,
    lpf_cutoff_hz: float = 900.0,
    bpf_low_hz: float = 350.0,
    bpf_high_hz: float = 650.0,
    moving_avg_window: int = 9,
    threshold_sigma: float = 3.0,
    seed: int = 42,
    external_signal: Optional[List[float]] = None,
) -> Dict[str, Any]:
    rng = np.random.default_rng(seed)
    n_samples = 1024
    t = np.arange(n_samples) / fs_hz

    if external_signal and len(external_signal) >= 64:
        raw = np.array(external_signal, dtype=float)
        n_samples = len(raw)
        t = np.arange(n_samples) / fs_hz
    else:
        # Synthetic modulated survey signal with slow seawater drift + conductive target burst
        drift = 4.2 * np.sin(2.0 * np.pi * 1.5 * t) + 2.5
        envelope = 1.0 + (anomaly_amplitude_mv / 8.0) * np.exp(-0.5 * ((t - 0.14) / 0.025) ** 2)
        carrier = 8.0 * envelope * np.sin(2.0 * np.pi * carrier_freq_hz * t + 0.42)
        interference_60hz = 1.8 * np.sin(2.0 * np.pi * 60.0 * t)
        noise = rng.normal(0.0, noise_std_mv, size=n_samples)
        raw = drift + carrier + interference_60hz + noise

    # 1. Baseline drift removal via detrending + low-frequency estimate
    detrended = signal.detrend(raw, type="linear")
    baseline = raw - detrended

    # 2. Moving average smoothing (on envelope / low-rate)
    k = max(3, int(moving_avg_window) | 1)
    kernel = np.ones(k) / k
    moving_avg = np.convolve(detrended, kernel, mode="same")

    # 3. Butterworth Low-Pass Filter
    nyq = 0.5 * fs_hz
    lpf_norm = min(max(lpf_cutoff_hz / nyq, 0.02), 0.95)
    b_lp, a_lp = signal.butter(4, lpf_norm, btype="low")
    lpf_sig = signal.filtfilt(b_lp, a_lp, detrended)

    # 4. Butterworth Band-Pass Filter around carrier
    low_n = min(max(bpf_low_hz / nyq, 0.01), 0.85)
    high_n = min(max(bpf_high_hz / nyq, low_n + 0.05), 0.96)
    b_bp, a_bp = signal.butter(4, [low_n, high_n], btype="band")
    bpf_sig = signal.filtfilt(b_bp, a_bp, detrended)

    # 5. Hilbert analytic envelope & lock-in amplitude/phase extraction
    analytic = signal.hilbert(bpf_sig)
    envelope_mv = np.abs(analytic)
    inst_phase = np.unwrap(np.angle(analytic))

    # Reference lock-in demodulation
    ref_i = np.sin(2.0 * np.pi * carrier_freq_hz * t)
    ref_q = np.cos(2.0 * np.pi * carrier_freq_hz * t)
    lock_i = 2.0 * np.mean(bpf_sig * ref_i)
    lock_q = 2.0 * np.mean(bpf_sig * ref_q)
    lock_amp = float(math.hypot(lock_i, lock_q))
    lock_phase_deg = float(math.degrees(math.atan2(lock_q, lock_i)))

    # 6. Normalization & RMS
    rms_raw = float(np.sqrt(np.mean(raw ** 2)))
    rms_filtered = float(np.sqrt(np.mean(bpf_sig ** 2)))
    norm_env = envelope_mv / max(float(np.max(envelope_mv)), 1e-9)

    # 7. Anomaly thresholding via robust Median Absolute Deviation (MAD)
    med = float(np.median(envelope_mv))
    mad = float(np.median(np.abs(envelope_mv - med))) * 1.4826
    threshold_mv = med + threshold_sigma * max(mad, 0.25)
    anomaly_indices = np.where(envelope_mv > threshold_mv)[0]
    anomaly_detected = len(anomaly_indices) > 3

    # 8. SNR estimation
    noise_est = max(mad, 0.05)
    peak_env = float(np.max(envelope_mv))
    snr_db = float(20.0 * math.log10(max(peak_env, 1e-6) / noise_est))

    # 9. FFT Power Spectrum
    freqs = np.fft.rfftfreq(n_samples, d=1.0 / fs_hz)
    fft_raw = (2.0 / n_samples) * np.abs(np.fft.rfft(detrended))
    fft_filt = (2.0 / n_samples) * np.abs(np.fft.rfft(bpf_sig))

    # Downsample time series for crisp UI rendering (256 points)
    step = max(1, n_samples // 256)
    time_series = [
        {
            "t_ms": round(float(t[i] * 1000.0), 2),
            "raw_mv": round(float(raw[i]), 3),
            "baseline_mv": round(float(baseline[i]), 3),
            "lpf_mv": round(float(lpf_sig[i]), 3),
            "bpf_mv": round(float(bpf_sig[i]), 3),
            "moving_avg_mv": round(float(moving_avg[i]), 3),
            "envelope_mv": round(float(envelope_mv[i]), 3),
            "normalized": round(float(norm_env[i]), 4),
            "threshold_mv": round(float(threshold_mv), 3),
            "is_anomaly": bool(envelope_mv[i] > threshold_mv),
        }
        for i in range(0, n_samples, step)
    ]

    # Spectrum up to 1500 Hz
    spec_mask = freqs <= min(1600.0, fs_hz / 2.0)
    spec_freqs = freqs[spec_mask]
    spec_raw = fft_raw[spec_mask]
    spec_filt = fft_filt[spec_mask]
    spec_step = max(1, len(spec_freqs) // 160)
    spectrum = [
        {
            "freq_hz": round(float(spec_freqs[i]), 1),
            "raw_mag": round(float(spec_raw[i]), 4),
            "filtered_mag": round(float(spec_filt[i]), 4),
        }
        for i in range(0, len(spec_freqs), spec_step)
    ]

    return {
        "metrics": {
            "rms_raw_mv": round(rms_raw, 3),
            "rms_filtered_mv": round(rms_filtered, 3),
            "peak_envelope_mv": round(peak_env, 3),
            "lockin_amplitude_mv": round(lock_amp, 3),
            "lockin_phase_deg": round(lock_phase_deg, 2),
            "threshold_mv": round(threshold_mv, 3),
            "snr_db": round(snr_db, 2),
            "anomaly_detected": anomaly_detected,
            "anomaly_sample_count": int(len(anomaly_indices)),
        },
        "time_series": time_series,
        "spectrum": spectrum,
    }
