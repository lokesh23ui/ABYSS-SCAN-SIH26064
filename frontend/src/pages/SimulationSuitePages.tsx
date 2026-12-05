import React, { useEffect, useState } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, ReferenceLine } from 'recharts';
import { Activity, Compass, Waves, Gem } from 'lucide-react';
import { apiFetch, SharedHardwareConfig } from '../services/api';

/* ==================== EM SIGNAL ANALYSIS ==================== */
export const EmAnalysisPage: React.FC<{ hwConfig: SharedHardwareConfig }> = ({ hwConfig }) => {
  const [params, setParams] = useState({
    tx_radius_m: hwConfig.tx_radius_m,
    tx_turns: hwConfig.tx_turns,
    tx_current_a: hwConfig.tx_current_a,
    rx_radius_m: hwConfig.rx_radius_m,
    rx_turns: hwConfig.rx_turns,
    rx_gain: hwConfig.rx_gain_total,
    freq_hz: hwConfig.tx_frequency_hz,
    target_conductivity_sm: 5.5,
    background_conductivity_sm: 0.15,
    target_radius_m: 6.0,
    target_burial_depth_m: 1.5,
    seawater_conductivity_sm: 3.3,
    sensor_altitude_m: hwConfig.sensor_altitude_m,
    env_noise_uv: 12.0,
  });
  const [res, setRes] = useState<any>(null);

  useEffect(() => {
    setParams((prev) => ({
      ...prev,
      tx_radius_m: hwConfig.tx_radius_m,
      tx_turns: hwConfig.tx_turns,
      tx_current_a: hwConfig.tx_current_a,
      rx_radius_m: hwConfig.rx_radius_m,
      rx_turns: hwConfig.rx_turns,
      rx_gain: hwConfig.rx_gain_total,
      freq_hz: hwConfig.tx_frequency_hz,
      sensor_altitude_m: hwConfig.sensor_altitude_m,
    }));
  }, [hwConfig]);

  const run = async (p = params) => {
    const data = await apiFetch('/api/sim/em', { method: 'POST', body: JSON.stringify(p) });
    setRes(data);
  };
  useEffect(() => { run(params); }, [hwConfig]);

  return (
    <div className="space-y-4">
      <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <h2 className="text-lg font-display font-semibold text-cyan-300 flex items-center gap-2">
          <Waves className="w-5 h-5" /> Electromagnetic Forward Model (Modelled Sensor Response)
        </h2>
        <p className="text-xs text-slate-400">
          Linked to active Sensor Configuration ({params.tx_turns}T TX / {params.rx_turns}T RX, Gain {params.rx_gain}x). Based on simplified quasi-static dipole physics (Ishizu et al., 2024; Ishizu &amp; Kasaya, 2026).
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-900/60 border border-slate-800 rounded-xl p-4 text-xs">
        {[
          ['TX Current (A)', 'tx_current_a', 0.5, 3.5, 0.1],
          ['Frequency (Hz)', 'freq_hz', 50, 3000, 50],
          ['Target Cond. (S/m)', 'target_conductivity_sm', 0.2, 12.0, 0.2],
          ['Target Burial (m)', 'target_burial_depth_m', 0.1, 8.0, 0.2],
          ['Sensor Altitude (m)', 'sensor_altitude_m', 0.4, 4.5, 0.1],
          ['Seawater Cond. (S/m)', 'seawater_conductivity_sm', 2.0, 5.5, 0.1],
          ['Target Radius (m)', 'target_radius_m', 2.0, 14.0, 0.5],
          ['Env Noise (uV)', 'env_noise_uv', 2.0, 100.0, 2.0],
        ].map(([label, key, min, max, step]) => (
          <div key={key as string}>
            <label className="text-slate-400 block mb-1">
              {label}: <span className="font-mono text-cyan-300">{String(params[key as keyof typeof params])}</span>
            </label>
            <input
              type="range"
              min={min as number}
              max={max as number}
              step={step as number}
              value={Number(params[key as keyof typeof params])}
              onChange={(e) => {
                const next = { ...params, [key as string]: Number(e.target.value) };
                setParams(next);
                run(next);
              }}
              className="w-full accent-cyan-400"
            />
          </div>
        ))}
      </div>

      {res && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-xs">
            {[
              ['Amplitude', `${res.amplitude_mv} mV`, 'text-cyan-300'],
              ['Baseline', `${res.baseline_mv} mV`, 'text-slate-300'],
              ['Phase', `${res.phase_deg}°`, 'text-purple-300'],
              ['Apparent σ', `${res.apparent_conductivity_sm} S/m`, 'text-emerald-300'],
              ['SNR', `${res.snr_db} dB`, 'text-amber-300'],
              ['Skin Depth δ', `${res.seawater_skin_depth_m} m`, 'text-sky-300'],
            ].map(([k, v, cls]) => (
              <div key={k} className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
                <div className="text-slate-400">{k}</div>
                <div className={`text-base font-mono font-bold ${cls}`}>{v}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-cyan-200 mb-2">Frequency Response: Target vs Baseline (mV)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={res.frequency_sweep}>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                    <XAxis dataKey="freq_hz" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0e7490', fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="target_mv" name="Target Response (mV)" stroke="#22d3ee" strokeWidth={2} />
                    <Line type="monotone" dataKey="baseline_mv" name="Background Seabed (mV)" stroke="#64748b" strokeDasharray="4 4" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-cyan-200 mb-2">Sensor Altitude Sensitivity (mV vs Altitude m)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={res.altitude_sweep}>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                    <XAxis dataKey="altitude_m" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0e7490', fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="target_mv" name="Target Amplitude (mV)" stroke="#f97316" strokeWidth={2} />
                    <Line type="monotone" dataKey="baseline_mv" name="Baseline (mV)" stroke="#64748b" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          <p className="text-[11px] font-mono text-amber-300/80">{res.model_disclaimer}</p>
        </>
      )}
    </div>
  );
};

/* ==================== MAGNETIC ANALYSIS ==================== */
export const MagneticAnalysisPage: React.FC<{ hwConfig: SharedHardwareConfig }> = ({ hwConfig }) => {
  const [moment, setMoment] = useState(850);
  const [alt, setAlt] = useState(hwConfig.sensor_altitude_m);
  const [txBlanked, setTxBlanked] = useState(true);
  const [res, setRes] = useState<any>(null);

  const run = async (m = moment, a = alt, b = txBlanked) => {
    const data = await apiFetch('/api/sim/magnetic', {
      method: 'POST',
      body: JSON.stringify({ target_moment_am2: m, sensor_altitude_m: a, tx_blanked_for_mag: b }),
    });
    setRes(data);
  };
  useEffect(() => { run(); }, []);

  return (
    <div className="space-y-4">
      <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <h2 className="text-lg font-display font-semibold text-cyan-300 flex items-center gap-2">
          <Compass className="w-5 h-5" /> 3-Axis Magnetic Sensing (PNI RM3100 Model)
        </h2>
        <p className="text-xs text-slate-400">
          110 mm non-magnetic POM-C isolation + time-multiplexed TX blanking window prevents primary coil field saturation.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-900/60 border border-slate-800 rounded-xl p-4 text-xs">
        <div>
          <label className="text-slate-400 block mb-1">Target Magnetic Moment: {moment} A·m²</label>
          <input type="range" min={0} max={2000} step={50} value={moment} onChange={(e) => { const v = Number(e.target.value); setMoment(v); run(v, alt, txBlanked); }} className="w-full accent-purple-400" />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">Sensor Altitude: {alt} m</label>
          <input type="range" min={0.4} max={4.0} step={0.2} value={alt} onChange={(e) => { const v = Number(e.target.value); setAlt(v); run(moment, v, txBlanked); }} className="w-full accent-purple-400" />
        </div>
        <div className="flex items-center gap-2">
          <input id="txb" type="checkbox" checked={txBlanked} onChange={(e) => { setTxBlanked(e.target.checked); run(moment, alt, e.target.checked); }} className="accent-cyan-400" />
          <label htmlFor="txb" className="text-slate-200">Time-Multiplexed TX Off During RM3100 Read</label>
        </div>
      </div>

      {res && (
        <>
          {res.tx_interference_warning && (
            <div className="bg-red-950/60 border border-red-600/60 rounded-xl p-3 text-xs text-red-200 font-mono">
              WARNING: {res.tx_interference_warning}
            </div>
          )}
          <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
            <div className="flex justify-between items-center mb-2 text-xs">
              <span className="font-semibold text-cyan-200">Total Field Anomaly Profile ΔB (nT)</span>
              <span className="font-mono text-purple-300">Peak Anomaly: {res.peak_anomaly_nt} nT | Background: {res.background_total_nt} nT</span>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.samples}>
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                  <XAxis dataKey="distance_m" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#7e22ce', fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="anomaly_nt" name="Total Field Anomaly (nT)" stroke="#c084fc" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

/* ==================== SIGNAL PROCESSING ==================== */
export const SignalProcessingPage: React.FC<{ hwConfig: SharedHardwareConfig }> = ({ hwConfig }) => {
  const [anomMv, setAnomMv] = useState(18);
  const [noiseMv, setNoiseMv] = useState(3.5);
  const [sigma, setSigma] = useState(3.0);
  const [res, setRes] = useState<any>(null);

  const run = async (a = anomMv, n = noiseMv, s = sigma) => {
    const data = await apiFetch('/api/sim/dsp', {
      method: 'POST',
      body: JSON.stringify({ carrier_freq_hz: hwConfig.tx_frequency_hz, anomaly_amplitude_mv: a, noise_std_mv: n, threshold_sigma: s }),
    });
    setRes(data);
  };
  useEffect(() => { run(); }, [hwConfig.tx_frequency_hz]);

  return (
    <div className="space-y-4">
      <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <h2 className="text-lg font-display font-semibold text-cyan-300 flex items-center gap-2">
          <Activity className="w-5 h-5" /> Signal Processing Pipeline ({hwConfig.tx_frequency_hz} Hz Carrier)
        </h2>
        <p className="text-xs text-slate-400">
          Detrend baseline correction → Band-pass filtering → Analytic envelope → Lock-in amplitude/phase → MAD anomaly thresholding → FFT spectrum.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-900/60 border border-slate-800 rounded-xl p-4 text-xs">
        <div>
          <label className="text-slate-400 block mb-1">Synthetic Anomaly Burst: {anomMv} mV</label>
          <input type="range" min={0} max={40} step={2} value={anomMv} onChange={(e) => { const v = Number(e.target.value); setAnomMv(v); run(v, noiseMv, sigma); }} className="w-full accent-cyan-400" />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">Ambient Noise Std: {noiseMv} mV</label>
          <input type="range" min={0.5} max={12} step={0.5} value={noiseMv} onChange={(e) => { const v = Number(e.target.value); setNoiseMv(v); run(anomMv, v, sigma); }} className="w-full accent-cyan-400" />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">MAD Detection Threshold: {sigma} σ</label>
          <input type="range" min={1.5} max={6} step={0.5} value={sigma} onChange={(e) => { const v = Number(e.target.value); setSigma(v); run(anomMv, noiseMv, v); }} className="w-full accent-cyan-400" />
        </div>
      </div>

      {res && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-400">Lock-In Amplitude</div>
              <div className="text-base font-mono font-bold text-cyan-300">{res.metrics.lockin_amplitude_mv} mV</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-400">Lock-In Phase</div>
              <div className="text-base font-mono font-bold text-purple-300">{res.metrics.lockin_phase_deg}°</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-400">Estimated SNR</div>
              <div className="text-base font-mono font-bold text-emerald-300">{res.metrics.snr_db} dB</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-400">Detection Threshold</div>
              <div className="text-base font-mono font-bold text-amber-300">{res.metrics.threshold_mv} mV</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-400">Anomaly Trigger</div>
              <div className={`text-base font-mono font-bold ${res.metrics.anomaly_detected ? 'text-orange-400' : 'text-slate-400'}`}>
                {res.metrics.anomaly_detected ? 'DETECTED' : 'NOMINAL'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-cyan-200 mb-2">Raw vs Filtered Envelope &amp; Detection Threshold</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={res.time_series}>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                    <XAxis dataKey="t_ms" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0e7490', fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine y={res.metrics.threshold_mv} stroke="#f97316" strokeDasharray="4 4" />
                    <Line type="monotone" dataKey="raw_mv" name="Raw Signal (mV)" stroke="#475569" dot={false} />
                    <Line type="monotone" dataKey="envelope_mv" name="Envelope (mV)" stroke="#22d3ee" dot={false} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-cyan-200 mb-2">FFT Power Spectrum (Raw vs Band-Pass Filtered)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={res.spectrum}>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                    <XAxis dataKey="freq_hz" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0e7490', fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="raw_mag" name="Raw FFT" stroke="#64748b" dot={false} />
                    <Line type="monotone" dataKey="filtered_mag" name="BPF FFT" stroke="#10b981" dot={false} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

/* ==================== MINERAL TARGET ANALYSIS ==================== */
export const MineralAnalysisPage: React.FC = () => {
  const [inp, setInp] = useState({
    em_amplitude_mv: 28.4,
    em_phase_deg: -34.0,
    apparent_conductivity_sm: 3.2,
    mag_anomaly_nt: 180.0,
    water_depth_m: 1850.0,
    terrain_slope_deg: 4.5,
    acoustic_backscatter_db: -16.0,
    sediment_thickness_m: 0.7,
    synthetic_assay_context: 'Cu-Zn-Fe Sulphide Proxy',
  });
  const [res, setRes] = useState<any>(null);

  const run = async (payload = inp) => {
    const data = await apiFetch('/api/sim/mineral-interpret', { method: 'POST', body: JSON.stringify(payload) });
    setRes(data);
  };
  useEffect(() => { run(); }, []);

  const applyPreset = (type: 'sulphide' | 'nodule' | 'crust' | 'ree') => {
    const presets = {
      sulphide: { em_amplitude_mv: 34, em_phase_deg: -32, apparent_conductivity_sm: 4.1, mag_anomaly_nt: 210, water_depth_m: 1850, terrain_slope_deg: 4.5, acoustic_backscatter_db: -16, sediment_thickness_m: 0.6, synthetic_assay_context: 'Cu-Zn-Fe Sulphide Proxy' },
      nodule: { em_amplitude_mv: 3.2, em_phase_deg: -10, apparent_conductivity_sm: 0.28, mag_anomaly_nt: 15, water_depth_m: 4100, terrain_slope_deg: 1.5, acoustic_backscatter_db: -11.5, sediment_thickness_m: 0.6, synthetic_assay_context: 'Mn-Ni-Cu-Co Nodule Proxy' },
      crust: { em_amplitude_mv: 4.5, em_phase_deg: -14, apparent_conductivity_sm: 0.42, mag_anomaly_nt: 120, water_depth_m: 1600, terrain_slope_deg: 16.5, acoustic_backscatter_db: -12, sediment_thickness_m: 0.1, synthetic_assay_context: 'Co-Mn Crust Proxy' },
      ree: { em_amplitude_mv: 2.1, em_phase_deg: -8, apparent_conductivity_sm: 0.22, mag_anomaly_nt: 12, water_depth_m: 3950, terrain_slope_deg: 2.0, acoustic_backscatter_db: -24, sediment_thickness_m: 4.8, synthetic_assay_context: 'REE-Phosphate Pelagic Clay Proxy' },
    };
    const next = presets[type];
    setInp(next);
    run(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-display font-semibold text-cyan-300 flex items-center gap-2">
            <Gem className="w-5 h-5" /> Multi-Class Mineral Target Interpretation Engine
          </h2>
          <p className="text-xs text-slate-400">
            Combines EM conductivity, magnetic dipole context, bathymetry slope, backscatter, and sediment thickness. EM alone cannot confirm all 4 classes.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button onClick={() => applyPreset('sulphide')} className="px-2.5 py-1.5 rounded bg-orange-600/20 border border-orange-500/40 text-xs text-orange-200">Sulphide</button>
          <button onClick={() => applyPreset('nodule')} className="px-2.5 py-1.5 rounded bg-cyan-600/20 border border-cyan-500/40 text-xs text-cyan-200">Nodules</button>
          <button onClick={() => applyPreset('crust')} className="px-2.5 py-1.5 rounded bg-purple-600/20 border border-purple-500/40 text-xs text-purple-200">Co Crust</button>
          <button onClick={() => applyPreset('ree')} className="px-2.5 py-1.5 rounded bg-emerald-600/20 border border-emerald-500/40 text-xs text-emerald-200">REE Sediment</button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-900/60 border border-slate-800 rounded-xl p-4 text-xs">
        {[
          ['Apparent Cond (S/m)', 'apparent_conductivity_sm', 0.1, 8.0, 0.1],
          ['Mag Anomaly (nT)', 'mag_anomaly_nt', 0, 400, 10],
          ['Terrain Slope (deg)', 'terrain_slope_deg', 0, 30, 0.5],
          ['Water Depth (m)', 'water_depth_m', 100, 4500, 50],
          ['Backscatter (dB)', 'acoustic_backscatter_db', -30, -8, 0.5],
          ['Sediment Thick (m)', 'sediment_thickness_m', 0, 8, 0.2],
        ].map(([lbl, key, min, max, step]) => (
          <div key={key as string}>
            <label className="text-slate-400 block mb-1">{lbl}: <span className="font-mono text-cyan-300">{String(inp[key as keyof typeof inp])}</span></label>
            <input
              type="range"
              min={min as number}
              max={max as number}
              step={step as number}
              value={Number(inp[key as keyof typeof inp])}
              onChange={(e) => {
                const next = { ...inp, [key as string]: Number(e.target.value) };
                setInp(next);
                run(next);
              }}
              className="w-full accent-cyan-400"
            />
          </div>
        ))}
      </div>

      {res && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4 space-y-3 text-xs">
            <div className="text-cyan-400 font-mono uppercase">{res.anomaly_category}</div>
            <h3 className="text-lg font-display font-bold text-white">{res.candidate_target}</h3>
            <div className="text-slate-300">Model Compatibility Index (Uncalibrated): <span className="font-mono font-bold text-emerald-300">{res.model_confidence_index}</span></div>
            <div>
              <div className="text-emerald-300 font-semibold mb-1">Supporting Evidence:</div>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                {res.supporting_evidence.map((e: string, i: number) => <li key={i}>{e}</li>)}
              </ul>
            </div>
            <div>
              <div className="text-amber-300 font-semibold mb-1">Next Investigation:</div>
              <p className="text-slate-300">{res.suggested_next_investigation}</p>
            </div>
            <p className="text-[11px] font-mono text-amber-300/80 border-t border-slate-800 pt-2">{res.uncertainty_note}</p>
          </div>

          <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-cyan-200 mb-2">Geological Compatibility Index by Deposit Class</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={Object.entries(res.class_compatibility_scores).map(([name, score]) => ({ name, score }))} layout="vertical">
                  <CartesianGrid stroke="#1e293b" />
                  <XAxis type="number" domain={[0, 1]} stroke="#94a3b8" fontSize={10} />
                  <YAxis type="category" dataKey="name" width={150} stroke="#cbd5e1" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0e7490', fontSize: 11 }} />
                  <Bar dataKey="score" fill="#22d3ee" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
