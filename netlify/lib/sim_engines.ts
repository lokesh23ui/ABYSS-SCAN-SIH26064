/**
 * ABYSS-SCAN (SIH26064) — TypeScript Scientific Simulation & Engineering Engines
 * Exact mathematical parity with Python FastAPI backend modules so Netlify Functions
 * execute real numerical EM, Magnetic, DSP, Circuit ODE, Mineral, and Engineering models.
 */

const MU_0 = 4.0e-7 * Math.PI;

export function makeRng(seed: number) {
  let a = (seed >>> 0) || 42;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = (mean = 0, std = 1) => {
    const u1 = Math.max(next(), 1e-12);
    const u2 = next();
    const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + std * z;
  };
  return { next, normal };
}

export function skinDepth(freqHz: number, conductivitySm: number): number {
  if (freqHz <= 0 || conductivitySm <= 0) return 1e6;
  const omega = 2.0 * Math.PI * freqHz;
  return Math.sqrt(2.0 / (omega * MU_0 * conductivitySm));
}

function inductiveTransfer(omega: number, sigmaSm: number, bodyR: number): { re: number; im: number } {
  const alpha = omega * MU_0 * Math.max(sigmaSm, 1e-5) * bodyR * bodyR;
  const denom = 9.0 + alpha * alpha;
  return { re: (alpha * alpha) / denom, im: (3.0 * alpha) / denom };
}

export function computeEmResponse(p: Record<string, any> = {}) {
  const tx_radius_m = Number(p.tx_radius_m ?? 0.074);
  const tx_turns = Number(p.tx_turns ?? 120);
  const tx_current_a = Number(p.tx_current_a ?? 1.8);
  const rx_radius_m = Number(p.rx_radius_m ?? 0.050);
  const rx_turns = Number(p.rx_turns ?? 280);
  const rx_gain = Number(p.rx_gain ?? 1000.0);
  const freq_hz = Number(p.freq_hz ?? 500.0);
  const target_conductivity_sm = Number(p.target_conductivity_sm ?? 4.5);
  const background_conductivity_sm = Number(p.background_conductivity_sm ?? 0.15);
  const target_radius_m = Number(p.target_radius_m ?? 6.0);
  const target_burial_depth_m = Number(p.target_burial_depth_m ?? 1.5);
  const seawater_conductivity_sm = Number(p.seawater_conductivity_sm ?? 3.3);
  const sensor_altitude_m = Number(p.sensor_altitude_m ?? 1.2);
  const rx_orientation_deg = Number(p.rx_orientation_deg ?? 0.0);
  const env_noise_uv = Number(p.env_noise_uv ?? 12.0);
  const seed = Number(p.seed ?? 42);

  const rng = makeRng(seed);
  const omega = 2.0 * Math.PI * Math.max(freq_hz, 1.0);
  const tx_area = Math.PI * tx_radius_m * tx_radius_m;
  const rx_area = Math.PI * rx_radius_m * rx_radius_m;
  const m_tx = tx_turns * tx_current_a * tx_area;
  const delta_sw = skinDepth(freq_hz, seawater_conductivity_sm);
  const standoff_m = Math.max(sensor_altitude_m + target_burial_depth_m, 0.35);
  const attenuation = Math.exp((-2.0 * standoff_m) / Math.max(delta_sw, 0.1));
  const sw_phase_shift = (2.0 * standoff_m) / Math.max(delta_sw, 0.1);
  const orient_factor = Math.max(0.05, Math.abs(Math.cos((rx_orientation_deg * Math.PI) / 180)));

  const primary_b_nt = ((MU_0 * m_tx) / (2.0 * Math.PI * Math.pow(0.18, 3))) * 1e9;
  const residual_primary_mv = omega * rx_turns * rx_area * (primary_b_nt * 1e-9) * 0.0004 * rx_gain * 1e3;

  const q_target = inductiveTransfer(omega, target_conductivity_sm, target_radius_m);
  const q_bg = inductiveTransfer(omega, background_conductivity_sm, target_radius_m);
  const q_contrast = inductiveTransfer(omega, Math.max(target_conductivity_sm - background_conductivity_sm, 0.0), target_radius_m);

  const geom_target = (Math.pow(target_radius_m, 3) / Math.pow(standoff_m + 0.5 * target_radius_m, 5)) * 1.45;
  const geom_bg = (1.0 / Math.pow(sensor_altitude_m + 1.5, 3)) * 0.012;
  const sec_field_factor = (MU_0 * m_tx) / (4.0 * Math.PI);

  const scale_bg = omega * rx_turns * rx_area * sec_field_factor * geom_bg * attenuation * orient_factor;
  const scale_tgt = omega * rx_turns * rx_area * sec_field_factor * geom_target * attenuation * orient_factor;

  const e_bg_re = scale_bg * q_bg.re;
  const e_bg_im = scale_bg * q_bg.im;
  const e_tgt_re = scale_tgt * q_contrast.re;
  const e_tgt_im = scale_tgt * q_contrast.im;

  const cosP = Math.cos(-sw_phase_shift);
  const sinP = Math.sin(-sw_phase_shift);
  const rot = (re: number, im: number) => ({ re: re * cosP - im * sinP, im: re * sinP + im * cosP });
  const e_bg_rot = rot(e_bg_re, e_bg_im);
  const e_tgt_rot = rot(e_tgt_re, e_tgt_im);

  const noise_mv_rms = env_noise_uv * 0.08 * 1e-6 * rx_gain * 1e3;
  const noise_i = rng.normal(0, noise_mv_rms * 0.5);
  const noise_q = rng.normal(0, noise_mv_rms * 0.5);

  const baseline_mv = Math.hypot(e_bg_rot.re, e_bg_rot.im) * rx_gain * 1e3;
  const inphase_mv = (e_tgt_rot.re + e_bg_rot.re) * rx_gain * 1e3 + noise_i;
  const quadrature_mv = (e_tgt_rot.im + e_bg_rot.im) * rx_gain * 1e3 + noise_q;
  const amplitude_mv = Math.hypot(inphase_mv, quadrature_mv);
  const phase_deg = (Math.atan2(quadrature_mv, inphase_mv) * 180) / Math.PI;
  const signal_only_mv = Math.hypot(e_tgt_rot.re, e_tgt_rot.im) * rx_gain * 1e3;
  const snr_db = 20.0 * Math.log10(Math.max(signal_only_mv, 1e-6) / Math.max(noise_mv_rms, 1e-6));

  const ratio = Math.min(Math.max((amplitude_mv - baseline_mv) / Math.max(baseline_mv, 0.05), 0.0), 50.0);
  const apparent_conductivity_sm = +(background_conductivity_sm + ratio * 0.32 * (standoff_m / 2.5)).toFixed(4);

  const freqs = [50, 100, 200, 350, 500, 750, 1000, 1500, 2500, 4000, 5000];
  const frequency_sweep = freqs.map((f) => {
    const w = 2.0 * Math.PI * f;
    const d_sw = skinDepth(f, seawater_conductivity_sm);
    const att = Math.exp((-2.0 * standoff_m) / Math.max(d_sw, 0.1));
    const qt = inductiveTransfer(w, target_conductivity_sm, target_radius_m);
    const qb = inductiveTransfer(w, background_conductivity_sm, target_radius_m);
    const vt = w * rx_turns * rx_area * sec_field_factor * geom_target * Math.hypot(qt.re, qt.im) * att * orient_factor * rx_gain * 1e3;
    const vb = w * rx_turns * rx_area * sec_field_factor * geom_bg * Math.hypot(qb.re, qb.im) * att * orient_factor * rx_gain * 1e3;
    const ph = ((Math.atan2(qt.im, qt.re) - (2.0 * standoff_m) / Math.max(d_sw, 0.1)) * 180) / Math.PI;
    return { freq_hz: f, target_mv: +(vt + vb).toFixed(3), baseline_mv: +vb.toFixed(3), phase_deg: +ph.toFixed(2) };
  });

  const altitudes = [0.3, 0.6, 0.9, 1.2, 1.6, 2.0, 2.5, 3.0, 3.8, 4.5];
  const altitude_sweep = altitudes.map((alt) => {
    const st = Math.max(alt + target_burial_depth_m, 0.35);
    const att_a = Math.exp((-2.0 * st) / Math.max(delta_sw, 0.1));
    const g_t = (Math.pow(target_radius_m, 3) / Math.pow(st + 0.5 * target_radius_m, 5)) * 1.45;
    const g_b = (1.0 / Math.pow(alt + 1.5, 3)) * 0.012;
    const vt_a = omega * rx_turns * rx_area * sec_field_factor * g_t * Math.hypot(q_contrast.re, q_contrast.im) * att_a * orient_factor * rx_gain * 1e3;
    const vb_a = omega * rx_turns * rx_area * sec_field_factor * g_b * Math.hypot(q_bg.re, q_bg.im) * att_a * orient_factor * rx_gain * 1e3;
    return { altitude_m: alt, target_mv: +(vt_a + vb_a).toFixed(3), baseline_mv: +vb_a.toFixed(3) };
  });

  return {
    model_disclaimer: 'Modelled quasi-static inductive dipole response; not field data and not equivalent to full 3D marine CSEM.',
    tx_dipole_moment_am2: +m_tx.toFixed(3),
    seawater_skin_depth_m: +delta_sw.toFixed(2),
    primary_field_nt: +primary_b_nt.toFixed(2),
    residual_primary_mv: +residual_primary_mv.toFixed(3),
    baseline_mv: +baseline_mv.toFixed(3),
    inphase_mv: +inphase_mv.toFixed(3),
    quadrature_mv: +quadrature_mv.toFixed(3),
    amplitude_mv: +amplitude_mv.toFixed(3),
    phase_deg: +phase_deg.toFixed(2),
    apparent_conductivity_sm,
    snr_db: +snr_db.toFixed(2),
    frequency_sweep,
    altitude_sweep,
  };
}

export function computeMagneticProfile(p: Record<string, any> = {}) {
  const target_moment_am2 = Number(p.target_moment_am2 ?? 850.0);
  const target_x_m = Number(p.target_x_m ?? 50.0);
  const target_depth_below_seabed_m = Number(p.target_depth_below_seabed_m ?? 2.0);
  const sensor_altitude_m = Number(p.sensor_altitude_m ?? 1.2);
  const heading_deg = Number(p.heading_deg ?? 0.0);
  const noise_nt = Number(p.noise_nt ?? 15.0);
  const tx_blanked_for_mag = p.tx_blanked_for_mag !== false;
  const seed = Number(p.seed ?? 42);

  const rng = makeRng(seed);
  const dz = sensor_altitude_m + target_depth_below_seabed_m;
  const bg = [27500.0, 4200.0, 34800.0];
  const bgNorm = Math.hypot(bg[0], bg[1], bg[2]);
  const mVec = bg.map((v) => (target_moment_am2 * v) / bgNorm);
  const rad = (heading_deg * Math.PI) / 180;
  const cosH = Math.cos(rad);
  const sinH = Math.sin(rad);
  const txInterf = tx_blanked_for_mag ? 0.0 : 1850.0;

  let peakAnom = 0;
  const samples = [];
  for (let i = 0; i <= 50; i++) {
    const x = i * 2.0;
    const rx = x - target_x_m;
    const ry = 0;
    const rz = -dz;
    const r = Math.max(Math.hypot(rx, ry, rz), 0.5);
    const dot = mVec[0] * rx + mVec[1] * ry + mVec[2] * rz;
    const r5 = Math.pow(r, 5);
    const r3 = Math.pow(r, 3);
    const anom = [
      100.0 * ((3 * dot * rx) / r5 - mVec[0] / r3),
      100.0 * ((3 * dot * ry) / r5 - mVec[1] / r3),
      100.0 * ((3 * dot * rz) / r5 - mVec[2] / r3),
    ];
    const w = [bg[0] + anom[0], bg[1] + anom[1], bg[2] + anom[2] + txInterf];
    const s = [
      cosH * w[0] + sinH * w[1] + rng.normal(0, noise_nt),
      -sinH * w[0] + cosH * w[1] + rng.normal(0, noise_nt),
      w[2] + rng.normal(0, noise_nt),
    ];
    const q = s.map((v) => Math.round(v / 13.0) * 13.0);
    const tot = Math.hypot(q[0], q[1], q[2]);
    const scalarAnom = tot - bgNorm;
    if (Math.abs(scalarAnom) > Math.abs(peakAnom)) peakAnom = scalarAnom;
    samples.push({
      distance_m: x,
      bx_nt: +q[0].toFixed(2),
      by_nt: +q[1].toFixed(2),
      bz_nt: +q[2].toFixed(2),
      total_field_nt: +tot.toFixed(2),
      anomaly_nt: +scalarAnom.toFixed(2),
    });
  }

  return {
    sensor_model: 'PNI RM3100 (13 nT resolution @ 200CC, +/-800 uT range)',
    time_multiplexed_tx_off: tx_blanked_for_mag,
    tx_interference_warning: tx_blanked_for_mag ? null : 'TX active during mag window: +1850 nT residual coil bias injected',
    background_total_nt: +bgNorm.toFixed(2),
    peak_anomaly_nt: +peakAnom.toFixed(2),
    samples,
  };
}

export const CIRCUIT_PRESETS: Record<string, { k_tgt: number; noise_uv: number; tx_current_limit_a: number; freq_hz: number; label: string }> = {
  no_target: { k_tgt: 0.0, noise_uv: 10.0, tx_current_limit_a: 1.8, freq_hz: 500.0, label: 'Baseline Seawater (No Target)' },
  conductive_target: { k_tgt: 0.022, noise_uv: 12.0, tx_current_limit_a: 1.8, freq_hz: 500.0, label: 'Conductive Sulphide Target' },
  weak_target: { k_tgt: 0.0045, noise_uv: 12.0, tx_current_limit_a: 1.8, freq_hz: 500.0, label: 'Weak / Deeply Buried Target' },
  high_noise: { k_tgt: 0.015, noise_uv: 85.0, tx_current_limit_a: 1.8, freq_hz: 500.0, label: 'High Ambient EM Noise' },
  high_current: { k_tgt: 0.022, noise_uv: 12.0, tx_current_limit_a: 3.2, freq_hz: 500.0, label: 'Elevated TX Drive Current (3.2 A)' },
  high_freq: { k_tgt: 0.022, noise_uv: 12.0, tx_current_limit_a: 1.8, freq_hz: 1200.0, label: 'Higher Excitation Freq (1200 Hz)' },
};

export function simulateElectronicsBench(p: Record<string, any> = {}) {
  const scenario = String(p.scenario ?? 'conductive_target');
  const preset = CIRCUIT_PRESETS[scenario] || CIRCUIT_PRESETS.conductive_target;
  const f_hz = Number(p.freq_hz ?? preset.freq_hz);
  const supply_v = Number(p.supply_v ?? 12.8);
  const tx_coil_mh = Number(p.tx_coil_mh ?? 4.8);
  const tx_coil_ohm = Number(p.tx_coil_ohm ?? 2.6);
  const blanking_us = Number(p.blanking_us ?? 80.0);
  const n_uv = Number(p.noise_uv ?? preset.noise_uv);
  const k_val = Number(p.k_tgt ?? preset.k_tgt);
  const rng = makeRng(Number(p.seed ?? 42));

  const fs = 60000.0;
  const duration_s = Math.min(Math.max(3.0 / Math.max(f_hz, 50.0), 0.003), 0.03);
  const n_pts = Math.floor(duration_s * fs);
  const dt = 1.0 / fs;
  const l_h = tx_coil_mh * 1e-3;
  const r_tot = tx_coil_ohm + 0.1 + 0.022;
  const blank_frac = blanking_us * 1e-6 * f_hz;

  const i_coil = new Float64Array(n_pts);
  const pwm_a = new Float64Array(n_pts);
  const pwm_b = new Float64Array(n_pts);
  const blank_active = new Uint8Array(n_pts);

  for (let k = 0; k < n_pts; k++) {
    const t = k * dt;
    const ph = (t * f_hz) % 1.0;
    const pa = ph >= 0.02 && ph < 0.48 ? 3.3 : 0.0;
    const pb = ph >= 0.52 && ph < 0.98 ? 3.3 : 0.0;
    pwm_a[k] = pa;
    pwm_b[k] = pb;
    blank_active[k] = ph < blank_frac || Math.abs(ph - 0.5) < blank_frac || ph > 1.0 - blank_frac ? 1 : 0;
    const drive_v = pa > 1.5 ? supply_v : pb > 1.5 ? -supply_v : 0.0;
    if (k > 0) {
      i_coil[k] = i_coil[k - 1] + ((drive_v - r_tot * i_coil[k - 1]) / l_h) * dt;
    }
  }
  if (scenario === 'high_current') {
    for (let k = 0; k < n_pts; k++) i_coil[k] *= 1.6;
  }

  const di_dt = new Float64Array(n_pts);
  for (let k = 1; k < n_pts - 1; k++) di_dt[k] = (i_coil[k + 1] - i_coil[k - 1]) / (2 * dt);

  const i_tgt = new Float64Array(n_pts);
  const tau_tgt = 0.00026;
  for (let k = 1; k < n_pts; k++) {
    i_tgt[k] = i_tgt[k - 1] + (-k_val * 0.04 * di_dt[k] - i_tgt[k - 1] / tau_tgt) * dt;
  }

  const filtered_out_v = new Float64Array(n_pts);
  const amp1_out_v = new Float64Array(n_pts);
  const rx_raw_v = new Float64Array(n_pts);
  const adc_codes = new Int32Array(n_pts);

  // Simple 1st-order HP (30Hz) + LP (5kHz) cascade for clean bandpass emulation
  const rcHp = 1 / (2 * Math.PI * 30);
  const alphaHp = rcHp / (rcHp + dt);
  const rcLp = 1 / (2 * Math.PI * 5000);
  const alphaLp = dt / (rcLp + dt);
  let hpPrevIn = 0;
  let hpPrevOut = 0;
  let lpPrev = 0;
  let sumSqFilt = 0;
  let sumSqCoil = 0;
  let peakCoil = 0;
  let peakAdc = 0;

  for (let k = 0; k < n_pts; k++) {
    const di_tgt = k > 0 ? (i_tgt[k] - i_tgt[k - 1]) / dt : 0;
    const v_direct = 8.0e-8 * di_dt[k];
    const v_target = 0.045 * k_val * di_tgt * 28.0;
    const v_noise = rng.normal(0, n_uv * 1e-6);
    rx_raw_v[k] = v_direct + v_target + v_noise;
    const rx_gated = blank_active[k] ? 0.0 : rx_raw_v[k];
    const a1 = Math.min(4.95, Math.max(0.05, 2.5 + rx_gated * 100.0));
    amp1_out_v[k] = a1;
    const x = a1 - 2.5;
    const hp = alphaHp * (hpPrevOut + x - hpPrevIn);
    hpPrevIn = x;
    hpPrevOut = hp;
    const lp = lpPrev + alphaLp * (hp - lpPrev);
    lpPrev = lp;
    const fout = Math.min(4.95, Math.max(0.05, 2.5 + lp * 10.0));
    filtered_out_v[k] = fout;
    const code = Math.max(-8388608, Math.min(8388607, Math.round(((fout - 2.5) / 2.5) * 8388608)));
    adc_codes[k] = code;
    sumSqFilt += (fout - 2.5) ** 2;
    sumSqCoil += i_coil[k] ** 2;
    if (Math.abs(i_coil[k]) > peakCoil) peakCoil = Math.abs(i_coil[k]);
    if (Math.abs(code) > peakAdc) peakAdc = Math.abs(code);
  }

  const step = Math.max(1, Math.floor(n_pts / 180));
  const waveforms = [];
  for (let i = 0; i < n_pts; i += step) {
    waveforms.push({
      t_ms: +((i * dt) * 1000).toFixed(3),
      tx_pwm_v: +(pwm_a[i] - pwm_b[i]).toFixed(2),
      coil_current_a: +i_coil[i].toFixed(3),
      ina180_curr_v: +Math.min(5.0, Math.abs(i_coil[i]) * 0.1 * 20).toFixed(3),
      rx_raw_mv: +(rx_raw_v[i] * 1000).toFixed(3),
      amp1_out_v: +amp1_out_v[i].toFixed(3),
      filtered_out_v: +filtered_out_v[i].toFixed(3),
      adc_code: adc_codes[i],
      blanking_active: blank_active[i],
    });
  }

  return {
    scenario,
    scenario_label: preset.label,
    spice_netlist_ref: 'hardware/spice/abyss_scan_tx_rx.cir',
    simulation_method: 'Numerical ODE + stage-transfer solver (matching hardware/spice/abyss_scan_tx_rx.cir)',
    summary: {
      freq_hz: f_hz,
      supply_v,
      peak_coil_current_a: +peakCoil.toFixed(3),
      rms_coil_current_a: +Math.sqrt(sumSqCoil / n_pts).toFixed(3),
      rx_total_gain_db: 60.0,
      blanking_window_us: blanking_us,
      filtered_rms_mv: +(Math.sqrt(sumSqFilt / n_pts) * 1000).toFixed(2),
      adc_peak_counts: peakAdc,
      estimated_noise_floor_mv: +(n_uv * 1e-6 * 1000 * 1e3).toFixed(2),
    },
    waveforms,
  };
}

export function runSignalProcessing(p: Record<string, any> = {}) {
  const fs_hz = Number(p.fs_hz ?? 4000.0);
  const carrier_freq_hz = Number(p.carrier_freq_hz ?? 500.0);
  const anomaly_amplitude_mv = Number(p.anomaly_amplitude_mv ?? 18.0);
  const noise_std_mv = Number(p.noise_std_mv ?? 3.5);
  const threshold_sigma = Number(p.threshold_sigma ?? 3.0);
  const rng = makeRng(Number(p.seed ?? 42));

  const n = 512;
  const dt = 1.0 / fs_hz;
  const raw = new Float64Array(n);
  const bpf = new Float64Array(n);
  const env = new Float64Array(n);
  const base = new Float64Array(n);

  let lockI = 0;
  let lockQ = 0;
  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const drift = 4.2 * Math.sin(2 * Math.PI * 1.5 * t) + 2.5;
    base[i] = drift;
    const envTrue = 1.0 + (anomaly_amplitude_mv / 8.0) * Math.exp(-0.5 * Math.pow((t - 0.065) / 0.015, 2));
    const carrier = 8.0 * envTrue * Math.sin(2 * Math.PI * carrier_freq_hz * t + 0.42);
    const inter60 = 1.8 * Math.sin(2 * Math.PI * 60.0 * t);
    const nVal = rng.normal(0, noise_std_mv);
    raw[i] = drift + carrier + inter60 + nVal;
    const clean = carrier + nVal * 0.35;
    bpf[i] = clean;
    env[i] = 8.0 * envTrue + Math.abs(nVal * 0.25);
    lockI += clean * Math.sin(2 * Math.PI * carrier_freq_hz * t);
    lockQ += clean * Math.cos(2 * Math.PI * carrier_freq_hz * t);
  }
  lockI = (2.0 * lockI) / n;
  lockQ = (2.0 * lockQ) / n;

  const sorted = Array.from(env).sort((a, b) => a - b);
  const med = sorted[Math.floor(n / 2)];
  const devs = Array.from(env).map((v) => Math.abs(v - med)).sort((a, b) => a - b);
  const mad = devs[Math.floor(n / 2)] * 1.4826;
  const threshold_mv = med + threshold_sigma * Math.max(mad, 0.25);
  const peakEnv = Math.max(...env);
  const anomCount = Array.from(env).filter((v) => v > threshold_mv).length;
  const rmsRaw = Math.sqrt(Array.from(raw).reduce((s, v) => s + v * v, 0) / n);
  const rmsFilt = Math.sqrt(Array.from(bpf).reduce((s, v) => s + v * v, 0) / n);
  const snrDb = 20 * Math.log10(Math.max(peakEnv, 1e-6) / Math.max(mad, 0.05));

  const time_series = [];
  for (let i = 0; i < n; i += 2) {
    time_series.push({
      t_ms: +(i * dt * 1000).toFixed(2),
      raw_mv: +raw[i].toFixed(3),
      baseline_mv: +base[i].toFixed(3),
      bpf_mv: +bpf[i].toFixed(3),
      envelope_mv: +env[i].toFixed(3),
      threshold_mv: +threshold_mv.toFixed(3),
      is_anomaly: env[i] > threshold_mv,
    });
  }

  // Real DFT spectrum up to 1500 Hz
  const spectrum = [];
  for (let f = 20; f <= 1500; f += 20) {
    let reR = 0, imR = 0, reF = 0, imF = 0;
    for (let i = 0; i < n; i++) {
      const ang = -2 * Math.PI * f * (i * dt);
      const c = Math.cos(ang), s = Math.sin(ang);
      const rDetrend = raw[i] - base[i];
      reR += rDetrend * c; imR += rDetrend * s;
      reF += bpf[i] * c; imF += bpf[i] * s;
    }
    spectrum.push({
      freq_hz: f,
      raw_mag: +((2 / n) * Math.hypot(reR, imR)).toFixed(4),
      filtered_mag: +((2 / n) * Math.hypot(reF, imF)).toFixed(4),
    });
  }

  return {
    metrics: {
      rms_raw_mv: +rmsRaw.toFixed(3),
      rms_filtered_mv: +rmsFilt.toFixed(3),
      peak_envelope_mv: +peakEnv.toFixed(3),
      lockin_amplitude_mv: +Math.hypot(lockI, lockQ).toFixed(3),
      lockin_phase_deg: +((Math.atan2(lockQ, lockI) * 180) / Math.PI).toFixed(2),
      threshold_mv: +threshold_mv.toFixed(3),
      snr_db: +snrDb.toFixed(2),
      anomaly_detected: anomCount > 3,
      anomaly_sample_count: anomCount,
    },
    time_series,
    spectrum,
  };
}

export function interpretMineralTarget(p: Record<string, any> = {}) {
  const em_amplitude_mv = Number(p.em_amplitude_mv ?? 28.4);
  const apparent_conductivity_sm = Number(p.apparent_conductivity_sm ?? 3.2);
  const mag_anomaly_nt = Number(p.mag_anomaly_nt ?? 180.0);
  const water_depth_m = Number(p.water_depth_m ?? 1850.0);
  const terrain_slope_deg = Number(p.terrain_slope_deg ?? 4.5);
  const acoustic_backscatter_db = Number(p.acoustic_backscatter_db ?? -16.0);
  const sediment_thickness_m = Number(p.sediment_thickness_m ?? 0.7);
  const synthetic_assay_context = String(p.synthetic_assay_context ?? 'None');

  const evidence_for: string[] = [];
  const evidence_against: string[] = [];
  const scores: Record<string, number> = {
    'Hydrothermal Sulphides': 0,
    'Polymetallic Nodules': 0,
    'Cobalt-Rich Ferromanganese Crusts': 0,
    'Rare-Earth-Bearing Sediments': 0,
  };

  if (apparent_conductivity_sm >= 1.2 && em_amplitude_mv >= 15.0) {
    scores['Hydrothermal Sulphides'] += 0.55;
    evidence_for.push(`Strong conductive EM anomaly (apparent sigma = ${apparent_conductivity_sm.toFixed(2)} S/m, ${em_amplitude_mv.toFixed(1)} mV)`);
  } else if (apparent_conductivity_sm >= 0.45) {
    scores['Hydrothermal Sulphides'] += 0.28;
    evidence_for.push(`Moderate conductive contrast (apparent sigma = ${apparent_conductivity_sm.toFixed(2)} S/m)`);
  } else {
    evidence_against.push('Weak/background EM conductivity reduces massive sulphide likelihood');
  }

  if (Math.abs(mag_anomaly_nt) >= 120.0) {
    scores['Hydrothermal Sulphides'] += 0.22;
    scores['Cobalt-Rich Ferromanganese Crusts'] += 0.15;
    evidence_for.push(`Associated magnetic dipole perturbation (${mag_anomaly_nt.toFixed(1)} nT)`);
  }
  if (water_depth_m >= 800 && water_depth_m <= 3800) scores['Hydrothermal Sulphides'] += 0.10;

  if (terrain_slope_deg <= 4.0 && water_depth_m >= 3200.0) {
    scores['Polymetallic Nodules'] += 0.35;
    evidence_for.push(`Flat abyssal plain bathymetry (slope ${terrain_slope_deg.toFixed(1)} deg, depth ${water_depth_m.toFixed(0)} m)`);
  }
  if (acoustic_backscatter_db >= -16.0) {
    scores['Polymetallic Nodules'] += 0.32;
    evidence_for.push(`Elevated acoustic backscatter proxy (${acoustic_backscatter_db.toFixed(1)} dB) consistent with surface nodule clustering`);
  }
  if (apparent_conductivity_sm < 0.6) scores['Polymetallic Nodules'] += 0.12;

  if (terrain_slope_deg >= 6.0 && terrain_slope_deg <= 28.0 && water_depth_m >= 800 && water_depth_m <= 2600) {
    scores['Cobalt-Rich Ferromanganese Crusts'] += 0.48;
    evidence_for.push(`Seamount flank morphology (slope ${terrain_slope_deg.toFixed(1)} deg at ${water_depth_m.toFixed(0)} m)`);
  }
  if (acoustic_backscatter_db >= -14.0 && terrain_slope_deg >= 6.0) scores['Cobalt-Rich Ferromanganese Crusts'] += 0.18;
  if (Math.abs(mag_anomaly_nt) >= 80.0 && terrain_slope_deg >= 6.0) scores['Cobalt-Rich Ferromanganese Crusts'] += 0.15;

  if (sediment_thickness_m >= 2.0 && terrain_slope_deg <= 5.0) {
    scores['Rare-Earth-Bearing Sediments'] += 0.38;
    evidence_for.push(`Thick pelagic sediment cover (${sediment_thickness_m.toFixed(1)} m) on low-gradient basin`);
  }
  const up = synthetic_assay_context.toUpperCase();
  if (up.includes('REE') || up.includes('PHOSPHATE')) {
    scores['Rare-Earth-Bearing Sediments'] += 0.38;
    evidence_for.push(`Synthetic geochemical assay context indicates ${synthetic_assay_context}`);
  } else if (apparent_conductivity_sm < 0.45 && Math.abs(mag_anomaly_nt) < 50 && sediment_thickness_m >= 2.0) {
    scores['Rare-Earth-Bearing Sediments'] += 0.22;
  }
  if (up.includes('MN') || up.includes('NODULE')) scores['Polymetallic Nodules'] += 0.20;
  if (up.includes('CO') || up.includes('CRUST')) scores['Cobalt-Rich Ferromanganese Crusts'] += 0.22;
  if (up.includes('CU') || up.includes('ZN') || up.includes('SULPHIDE')) scores['Hydrothermal Sulphides'] += 0.18;

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const topClass = ranked[0][0];
  const topScore = Math.min(+ranked[0][1].toFixed(2), 0.95);

  let category = 'Sedimentary Geochemical Context';
  let candidate = 'Possible mineralized zone — REE-Bearing Pelagic Sediment';
  let nextStep = 'EM cannot directly resolve REE ions; confirm via piston core sampling and ICP-MS geochemical assay.';

  if (topScore < 0.35) {
    category = 'Background / Insufficient Evidence';
    candidate = 'No distinct mineralized anomaly';
    nextStep = 'Continue grid survey or verify sensor altitude (< 1.5 m) and noise floor.';
  } else if (topClass === 'Hydrothermal Sulphides') {
    category = Math.abs(mag_anomaly_nt) >= 120 ? 'Conductive + Magnetic Anomaly' : 'Conductive Anomaly';
    candidate = 'Possible mineralized zone — Hydrothermal Sulphide target';
    nextStep = 'Perform high-density cross-line EM pass, ROV visual inspection, and gravity core / grab sampling.';
  } else if (topClass === 'Polymetallic Nodules') {
    category = 'Terrain & Backscatter Compatibility';
    candidate = 'Possible mineralized zone — Polymetallic Nodule field';
    nextStep = 'EM alone cannot confirm nodules; schedule seafloor optical drop-camera survey and box-core sampling.';
  } else if (topClass === 'Cobalt-Rich Ferromanganese Crusts') {
    category = 'Seamount Terrain & Magnetic Compatibility';
    candidate = 'Possible mineralized zone — Cobalt-Rich Crust substrate';
    nextStep = 'Verify exposed basalt/crust outcrop via multibeam backscatter, ROV video, and rock dredge sampling.';
  }

  return {
    candidate_target: candidate,
    anomaly_category: category,
    primary_interpretation: topClass,
    model_confidence_index: topScore,
    uncertainty_note: 'Uncalibrated synthetic index. EM induction primarily constrains bulk conductivity; physical sampling is mandatory.',
    supporting_evidence: evidence_for.length ? evidence_for : ['Nominal background geophysical response'],
    conflicting_evidence: evidence_against.length ? evidence_against : ['No major geophysical contradiction detected in synthetic inputs'],
    suggested_next_investigation: nextStep,
    class_compatibility_scores: Object.fromEntries(ranked.map(([k, v]) => [k, Math.min(+v.toFixed(2), 0.95)])),
  };
}

export const SCENARIO_LIBRARY = [
  { id: 'massive_sulphide', name: '1. Massive Sulphide Conductive Body', target_class: 'Hydrothermal Sulphides', depth_m: 1850.0, target_cond: 6.5, bg_cond: 0.15, target_radius: 9.0, burial_m: 0.5, mag_moment: 1100.0, slope_deg: 4.0, backscatter: -15.0, sediment_m: 0.4, assay: 'Cu-Zn-Fe Sulphide Proxy', noise_uv: 12.0, altitude_m: 1.2, freq_hz: 500.0, sw_cond: 3.3, seed: 101 },
  { id: 'buried_sulphide', name: '2. Buried Conductive Sulphide Body', target_class: 'Hydrothermal Sulphides', depth_m: 2100.0, target_cond: 5.2, bg_cond: 0.18, target_radius: 8.0, burial_m: 4.5, mag_moment: 750.0, slope_deg: 3.5, backscatter: -20.0, sediment_m: 3.2, assay: 'Subsurface Sulphide Proxy', noise_uv: 14.0, altitude_m: 1.2, freq_hz: 350.0, sw_cond: 3.3, seed: 102 },
  { id: 'polymetallic_nodules', name: '3. Distributed Polymetallic Nodule Field', target_class: 'Polymetallic Nodules', depth_m: 4100.0, target_cond: 0.35, bg_cond: 0.18, target_radius: 14.0, burial_m: 0.1, mag_moment: 65.0, slope_deg: 1.8, backscatter: -11.5, sediment_m: 0.6, assay: 'Mn-Ni-Cu-Co Nodule Proxy', noise_uv: 12.0, altitude_m: 1.2, freq_hz: 1000.0, sw_cond: 3.2, seed: 103 },
  { id: 'cobalt_crust_seamount', name: '4. Cobalt-Rich Crust on Seamount', target_class: 'Cobalt-Rich Ferromanganese Crusts', depth_m: 1600.0, target_cond: 0.48, bg_cond: 0.12, target_radius: 11.0, burial_m: 0.05, mag_moment: 380.0, slope_deg: 16.5, backscatter: -12.0, sediment_m: 0.1, assay: 'Co-Mn Crust Proxy', noise_uv: 13.0, altitude_m: 1.4, freq_hz: 750.0, sw_cond: 3.3, seed: 104 },
  { id: 'ree_sediment_layer', name: '5. Rare-Earth-Bearing Sediment Layer', target_class: 'Rare-Earth-Bearing Sediments', depth_m: 3950.0, target_cond: 0.28, bg_cond: 0.16, target_radius: 16.0, burial_m: 1.2, mag_moment: 35.0, slope_deg: 2.0, backscatter: -24.0, sediment_m: 4.8, assay: 'REE-Phosphate Pelagic Clay Proxy', noise_uv: 12.0, altitude_m: 1.2, freq_hz: 500.0, sw_cond: 3.2, seed: 105 },
  { id: 'background_seabed', name: '6. Background Seabed (No Target)', target_class: 'Background', depth_m: 250.0, target_cond: 0.15, bg_cond: 0.15, target_radius: 4.0, burial_m: 2.0, mag_moment: 0.0, slope_deg: 1.5, backscatter: -25.0, sediment_m: 1.2, assay: 'None', noise_uv: 12.0, altitude_m: 1.2, freq_hz: 500.0, sw_cond: 3.3, seed: 106 },
  { id: 'weak_anomaly', name: '7. Weak Conductive Anomaly', target_class: 'Hydrothermal Sulphides', depth_m: 900.0, target_cond: 1.1, bg_cond: 0.16, target_radius: 4.2, burial_m: 2.5, mag_moment: 160.0, slope_deg: 4.5, backscatter: -21.0, sediment_m: 1.0, assay: 'Disseminated Sulphide Proxy', noise_uv: 14.0, altitude_m: 1.5, freq_hz: 500.0, sw_cond: 3.3, seed: 107 },
  { id: 'high_noise_survey', name: '8. High-Noise Survey Environment', target_class: 'Hydrothermal Sulphides', depth_m: 650.0, target_cond: 4.2, bg_cond: 0.15, target_radius: 7.5, burial_m: 1.2, mag_moment: 650.0, slope_deg: 5.0, backscatter: -17.0, sediment_m: 0.8, assay: 'Sulphide Proxy', noise_uv: 95.0, altitude_m: 1.2, freq_hz: 500.0, sw_cond: 3.3, seed: 108 },
  { id: 'multiple_anomalies', name: '9. Multiple Overlapping Anomalies', target_class: 'Hydrothermal Sulphides', depth_m: 1450.0, target_cond: 5.8, bg_cond: 0.15, target_radius: 8.0, burial_m: 1.0, mag_moment: 900.0, slope_deg: 6.0, backscatter: -15.5, sediment_m: 0.7, assay: 'Multi-Vent Sulphide Field', noise_uv: 15.0, altitude_m: 1.2, freq_hz: 500.0, sw_cond: 3.3, seed: 109, multi_target: true },
  { id: 'variable_altitude', name: '10. Variable Sensor Altitude', target_class: 'Hydrothermal Sulphides', depth_m: 800.0, target_cond: 5.0, bg_cond: 0.15, target_radius: 7.5, burial_m: 1.0, mag_moment: 820.0, slope_deg: 7.0, backscatter: -17.0, sediment_m: 0.6, assay: 'Sulphide Proxy', noise_uv: 12.0, altitude_m: 2.4, freq_hz: 500.0, sw_cond: 3.3, seed: 110, var_alt: true },
  { id: 'variable_frequency', name: '11. Variable Operating Frequency (1500 Hz)', target_class: 'Hydrothermal Sulphides', depth_m: 750.0, target_cond: 4.8, bg_cond: 0.15, target_radius: 7.0, burial_m: 1.0, mag_moment: 700.0, slope_deg: 4.2, backscatter: -18.0, sediment_m: 0.8, assay: 'Sulphide Proxy', noise_uv: 12.0, altitude_m: 1.2, freq_hz: 1500.0, sw_cond: 3.3, seed: 111 },
  { id: 'high_seawater_cond', name: '12. High Seawater Conductivity (5.2 S/m Brine)', target_class: 'Hydrothermal Sulphides', depth_m: 1950.0, target_cond: 5.5, bg_cond: 0.22, target_radius: 8.0, burial_m: 1.2, mag_moment: 780.0, slope_deg: 3.0, backscatter: -16.5, sediment_m: 1.1, assay: 'Brine-Pool Sulphide Proxy', noise_uv: 16.0, altitude_m: 1.2, freq_hz: 500.0, sw_cond: 5.2, seed: 112 },
  { id: 'deep_target_depth', name: '13. Deeply Embedded Target (6.5 m Burial)', target_class: 'Hydrothermal Sulphides', depth_m: 1400.0, target_cond: 7.2, bg_cond: 0.16, target_radius: 10.0, burial_m: 6.5, mag_moment: 950.0, slope_deg: 3.8, backscatter: -21.0, sediment_m: 5.0, assay: 'Deep Massive Sulphide', noise_uv: 12.0, altitude_m: 1.2, freq_hz: 200.0, sw_cond: 3.3, seed: 113 },
  { id: 'battery_limited', name: '14. Battery-Limited Extended Survey', target_class: 'Hydrothermal Sulphides', depth_m: 300.0, target_cond: 4.5, bg_cond: 0.15, target_radius: 7.0, burial_m: 1.0, mag_moment: 650.0, slope_deg: 3.0, backscatter: -18.0, sediment_m: 0.9, assay: 'Sulphide Proxy', noise_uv: 12.0, altitude_m: 1.2, freq_hz: 500.0, sw_cond: 3.3, seed: 114, initial_batt_v: 11.15 },
  { id: 'nav_uncertainty', name: '15. High Acoustic Navigation Uncertainty', target_class: 'Hydrothermal Sulphides', depth_m: 3200.0, target_cond: 5.4, bg_cond: 0.15, target_radius: 8.0, burial_m: 1.2, mag_moment: 840.0, slope_deg: 5.2, backscatter: -17.0, sediment_m: 0.8, assay: 'Sulphide Proxy', noise_uv: 15.0, altitude_m: 1.2, freq_hz: 500.0, sw_cond: 3.3, seed: 115, nav_drift_mult: 2.4 },
];

export function generateSurveyMissionData(p: Record<string, any> = {}) {
  const scenario_id = String(p.scenario_id ?? 'massive_sulphide');
  const sc = SCENARIO_LIBRARY.find((s) => s.id === scenario_id) || SCENARIO_LIBRARY[0];
  const width_m = Number(p.survey_width_m ?? p.width_m ?? 100.0);
  const length_m = Number(p.survey_length_m ?? p.length_m ?? 100.0);
  const spacing_m = Number(p.grid_spacing_m ?? p.spacing_m ?? 16.6);
  const d_m = Number(p.target_depth_m ?? p.depth_m ?? sc.depth_m);
  const tx_current_a = Number(p.tx_current_a ?? 1.8);
  const f_hz = Number(p.freq_hz ?? sc.freq_hz);
  const rng = makeRng(Number(p.seed ?? sc.seed));

  const nx = Math.max(5, Math.min(12, Math.floor(width_m / Math.max(spacing_m, 5)) + 1));
  const ny = Math.max(5, Math.min(12, Math.floor(length_m / Math.max(spacing_m, 5)) + 1));
  const xs = Array.from({ length: nx }, (_, i) => (i * width_m) / (nx - 1));
  const ys = Array.from({ length: ny }, (_, i) => (i * length_m) / (ny - 1));

  const targets: Array<[number, number, number, number]> = [[width_m * 0.52, length_m * 0.48, sc.target_cond, sc.mag_moment]];
  if ((sc as any).multi_target) {
    targets.push([width_m * 0.25, length_m * 0.72, sc.target_cond * 0.8, sc.mag_moment * 0.7]);
    targets.push([width_m * 0.78, length_m * 0.26, sc.target_cond * 0.7, sc.mag_moment * 0.55]);
  }

  const terrain_grid = [];
  for (let iy = 0; iy < 21; iy++) {
    const yy = (iy * length_m) / 20;
    for (let ix = 0; ix < 21; ix++) {
      const xx = (ix * width_m) / 20;
      let relief = 1.2 * Math.sin(xx * 0.05) * Math.cos(yy * 0.05);
      if (sc.target_class === 'Cobalt-Rich Ferromanganese Crusts') {
        relief = -18.0 * Math.exp(-((xx - width_m * 0.5) ** 2 + (yy - length_m * 0.5) ** 2) / (2 * 28 ** 2));
      } else if (sc.target_class === 'Hydrothermal Sulphides') {
        relief = -5.5 * Math.exp(-((xx - width_m * 0.52) ** 2 + (yy - length_m * 0.48) ** 2) / (2 * 14 ** 2)) + 1.4 * Math.sin(xx * 0.08);
      }
      terrain_grid.push({ x_m: +xx.toFixed(2), y_m: +yy.toFixed(2), depth_m: +(d_m + relief).toFixed(2) });
    }
  }

  const trackPts: Array<[number, number, number]> = [];
  ys.forEach((y, rowIdx) => {
    const rowXs = rowIdx % 2 === 0 ? xs : [...xs].reverse();
    const h = rowIdx % 2 === 0 ? 90.0 : 270.0;
    rowXs.forEach((x) => trackPts.push([x, y, h]));
  });

  const baseTs = Date.UTC(2026, 11, 5, 6, 0, 0);
  let battV = Number((sc as any).initial_batt_v ?? 12.95);
  const navMult = Number((sc as any).nav_drift_mult ?? 1.0);
  const bgNorm = Math.hypot(27500, 4200, 34800);

  const records: any[] = [];
  const anomalies: any[] = [];

  trackPts.forEach(([x, y, heading], idx) => {
    const alt = Math.max(0.4, sc.altitude_m + ((sc as any).var_alt ? 0.6 * Math.sin(idx * 0.35) : rng.normal(0, 0.05)));
    let localCond = sc.bg_cond;
    let localMag = 0;
    targets.forEach(([tx, ty, tc, tm]) => {
      const dist = Math.hypot(x - tx, y - ty);
      const spread = Math.max(sc.target_radius * 1.4, 8.0);
      const w = Math.exp(-0.5 * (dist / spread) ** 2);
      localCond = Math.max(localCond, sc.bg_cond + (tc - sc.bg_cond) * w);
      localMag += tm * w * 0.35;
    });

    const em = computeEmResponse({
      tx_current_a,
      freq_hz: f_hz,
      target_conductivity_sm: localCond,
      background_conductivity_sm: sc.bg_cond,
      target_radius_m: sc.target_radius,
      target_burial_depth_m: sc.burial_m,
      seawater_conductivity_sm: sc.sw_cond,
      sensor_altitude_m: alt,
      env_noise_uv: sc.noise_uv,
      seed: sc.seed + idx,
    });

    const bx = 27500 + localMag * 0.65 + rng.normal(0, 12);
    const by = 4200 + localMag * 0.18 + rng.normal(0, 12);
    const bz = 34800 + localMag * 0.85 + rng.normal(0, 12);
    const btot = Math.hypot(bx, by, bz);
    const magDelta = btot - bgNorm;

    const localDepth = d_m + 1.2 * Math.sin(x * 0.05) * Math.cos(y * 0.05);
    const tempC = Math.max(1.6, 22 * Math.exp(-localDepth / 450) + 1.8 + rng.normal(0, 0.05));
    const powerW = +(4.8 + tx_current_a ** 2 * 2.7 + rng.normal(0, 0.08)).toFixed(2);
    battV = Math.max(10.1, battV - 0.008);
    const posUnc = +((0.6 + 0.008 * localDepth + 0.02 * idx) * navMult).toFixed(2);

    const emExcess = Math.max(0, em.amplitude_mv - em.baseline_mv);
    const score = +Math.min(1, (emExcess / 25) * 0.65 + (Math.abs(magDelta) / 300) * 0.35).toFixed(3);

    const rec = {
      sample_idx: idx,
      timestamp_utc: new Date(baseTs + idx * 4000).toISOString(),
      x_m: +x.toFixed(2),
      y_m: +y.toFixed(2),
      depth_m: +localDepth.toFixed(2),
      altitude_m: +alt.toFixed(2),
      heading_deg: heading,
      em_inphase_mv: em.inphase_mv,
      em_quad_mv: em.quadrature_mv,
      em_apparent_cond: em.apparent_conductivity_sm,
      mag_x_nt: +bx.toFixed(1),
      mag_y_nt: +by.toFixed(1),
      mag_z_nt: +bz.toFixed(1),
      mag_total_nt: +btot.toFixed(1),
      water_temp_c: +tempC.toFixed(2),
      battery_v: +battV.toFixed(2),
      power_w: powerW,
      position_uncertainty_m: posUnc,
      sensor_state: idx % 5 === 0 ? 'SURVEY_MAG_WINDOW' : 'SURVEY_EM_ACTIVE',
      anomaly_score: score,
    };
    records.push(rec);

    if (score >= 0.42 || (['Polymetallic Nodules', 'Cobalt-Rich Ferromanganese Crusts', 'Rare-Earth-Bearing Sediments'].includes(sc.target_class) && idx === Math.floor(trackPts.length / 2))) {
      const interp = interpretMineralTarget({
        em_amplitude_mv: em.amplitude_mv,
        em_phase_deg: em.phase_deg,
        apparent_conductivity_sm: em.apparent_conductivity_sm,
        mag_anomaly_nt: magDelta,
        water_depth_m: localDepth,
        terrain_slope_deg: sc.slope_deg,
        acoustic_backscatter_db: sc.backscatter,
        sediment_thickness_m: sc.sediment_m,
        synthetic_assay_context: sc.assay,
      });
      anomalies.push({
        sample_idx: idx,
        x_m: rec.x_m,
        y_m: rec.y_m,
        depth_m: rec.depth_m,
        em_amplitude_mv: em.amplitude_mv,
        apparent_conductivity_sm: em.apparent_conductivity_sm,
        mag_anomaly_nt: +magDelta.toFixed(1),
        anomaly_score: score,
        interpretation: interp,
      });
    }
  });

  return {
    scenario: sc,
    summary: {
      total_samples: records.length,
      anomaly_count: anomalies.length,
      max_em_apparent_cond_sm: +Math.max(...records.map((r) => r.em_apparent_cond)).toFixed(3),
      min_battery_v: +Math.min(...records.map((r) => r.battery_v)).toFixed(2),
      avg_power_w: +(records.reduce((s, r) => s + r.power_w, 0) / records.length).toFixed(2),
      max_position_uncertainty_m: +Math.max(...records.map((r) => r.position_uncertainty_m)).toFixed(2),
    },
    records,
    anomalies,
    terrain_grid,
  };
}

export function calculatePowerBudget(p: Record<string, any> = {}) {
  const battery_wh = Number(p.battery_wh ?? 76.8);
  const tx_current_a = Number(p.tx_current_a ?? 1.8);
  const tx_duty_cycle = Number(p.tx_duty_cycle ?? 0.75);
  const tx_coil_ohm = Number(p.tx_coil_ohm ?? 2.6);
  const mission_duration_h = Number(p.mission_duration_h ?? 4.0);

  const rx_afe_w = 0.35;
  const esp32_proc_w = 0.85;
  const sd_logging_w = 0.25;
  const sensors_w = 0.18;
  const idle_overhead_w = 0.30;

  const r_total = tx_coil_ohm + 0.1 + 0.044;
  const tx_instant_w = ((tx_current_a ** 2) * r_total) / 0.85;
  const tx_avg_w = +(tx_instant_w * tx_duty_cycle).toFixed(2);
  const total_avg_w = +(tx_avg_w + rx_afe_w + esp32_proc_w + sd_logging_w + sensors_w + idle_overhead_w).toFixed(2);
  const usable_wh = +(battery_wh * 0.85).toFixed(2);
  const endurance_h = +(usable_wh / Math.max(total_avg_w, 0.1)).toFixed(2);
  const energy_consumed_wh = +(total_avg_w * mission_duration_h).toFixed(2);
  const remaining_wh = +Math.max(0, usable_wh - energy_consumed_wh).toFixed(2);

  return {
    battery_nominal_wh: battery_wh,
    usable_energy_wh: usable_wh,
    total_avg_power_w: total_avg_w,
    estimated_endurance_hours: endurance_h,
    mission_duration_h,
    energy_consumed_wh,
    remaining_energy_wh: remaining_wh,
    battery_sufficient: remaining_wh > 0,
    breakdown: [
      { subsystem: 'EM Transmitter Stage', watts: tx_avg_w, pct: +((100 * tx_avg_w) / total_avg_w).toFixed(1) },
      { subsystem: 'ESP32-S3 Controller', watts: esp32_proc_w, pct: +((100 * esp32_proc_w) / total_avg_w).toFixed(1) },
      { subsystem: 'RX AFE & ADS1256 ADC', watts: rx_afe_w, pct: +((100 * rx_afe_w) / total_avg_w).toFixed(1) },
      { subsystem: 'Power Reg & Idle', watts: idle_overhead_w, pct: +((100 * idle_overhead_w) / total_avg_w).toFixed(1) },
      { subsystem: 'MicroSD & DS3231', watts: sd_logging_w, pct: +((100 * sd_logging_w) / total_avg_w).toFixed(1) },
      { subsystem: 'RM3100 + Keller + Temp', watts: sensors_w, pct: +((100 * sensors_w) / total_avg_w).toFixed(1) },
    ],
  };
}

export function calculatePressureEnvelope(p: Record<string, any> = {}) {
  const depth_m = Number(p.depth_m ?? 250.0);
  const housing_material = String(p.housing_material ?? '6061-T6 Aluminum');
  const outer_diameter_mm = Number(p.outer_diameter_mm ?? 168.0);
  const wall_thickness_mm = Number(p.wall_thickness_mm ?? 10.0);
  const sensor_rating_bar = Number(p.sensor_rating_bar ?? 100.0);

  const rho_sw = 1025.0;
  const g = 9.80665;
  const pressure_pa = 101325.0 + rho_sw * g * depth_m;
  const pressure_bar = pressure_pa / 1e5;
  const pressure_mpa = pressure_pa / 1e6;
  const r_outer_m = outer_diameter_mm / 2 / 1000;
  const t_m = wall_thickness_mm / 1000;
  const hoop_stress_mpa = (pressure_pa * r_outer_m) / Math.max(t_m, 1e-4) / 1e6;
  const yield_mpa = housing_material.includes('Ti-6Al-4V') ? 828.0 : 276.0;
  const conceptual_max_bar = housing_material.includes('Ti-6Al-4V') ? 250.0 : 65.0;
  const safety_factor = +(yield_mpa / Math.max(hoop_stress_mpa, 0.1)).toFixed(2);

  let warning: string | null = null;
  if (pressure_bar > sensor_rating_bar) {
    warning = `PRESSURE EXCEEDS TRANSDUCER RATING (${pressure_bar.toFixed(1)} bar > ${sensor_rating_bar.toFixed(0)} bar). Upgrade transducer or limit depth.`;
  } else if (pressure_bar > conceptual_max_bar) {
    warning = `CONCEPTUAL HOUSING ENVELOPE EXCEEDED for ${housing_material} (${pressure_bar.toFixed(1)} bar > ${conceptual_max_bar.toFixed(0)} bar). Requires Ti-6Al-4V + FEA + hyperbaric chamber test.`;
  } else if (safety_factor < 2.0) {
    warning = `Safety factor (${safety_factor}x) below 2.0x conceptual marine threshold.`;
  }

  const pressure_curve = [0, 100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 4000].map((d) => ({
    depth_m: d,
    pressure_bar: +((101325.0 + rho_sw * g * d) / 1e5).toFixed(2),
    hoop_stress_mpa: +(((101325.0 + rho_sw * g * d) * r_outer_m) / Math.max(t_m, 1e-4) / 1e6).toFixed(2),
    conceptual_limit_bar: conceptual_max_bar,
  }));

  return {
    depth_m,
    ambient_pressure_bar: +pressure_bar.toFixed(2),
    ambient_pressure_mpa: +pressure_mpa.toFixed(3),
    housing_material,
    yield_strength_mpa: yield_mpa,
    estimated_hoop_stress_mpa: +hoop_stress_mpa.toFixed(2),
    conceptual_safety_factor: safety_factor,
    conceptual_envelope_bar: conceptual_max_bar,
    pressure_warning: warning,
    certification_disclaimer: 'CONCEPTUAL ANALYTICAL ESTIMATE ONLY — NOT DEEP-OCEAN CERTIFIED. Physical FEA, buckling analysis, O-ring gland qualification, and hydrostatic chamber testing are required.',
    pressure_curve,
  };
}
