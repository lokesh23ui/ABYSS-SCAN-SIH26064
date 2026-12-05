import React, { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { Play, Save, Cpu, FileCode2, Loader2 } from 'lucide-react';
import { apiFetch, AuthUser, SharedHardwareConfig } from '../services/api';

interface BenchResult {
  scenario: string;
  scenario_label: string;
  spice_netlist_ref: string;
  simulation_method: string;
  summary: {
    freq_hz: number;
    supply_v: number;
    peak_coil_current_a: number;
    rms_coil_current_a: number;
    rx_total_gain_db: number;
    blanking_window_us: number;
    filtered_rms_mv: number;
    adc_peak_counts: number;
    estimated_noise_floor_mv: number;
  };
  waveforms: Array<{
    t_ms: number;
    tx_pwm_v: number;
    coil_current_a: number;
    ina180_curr_v: number;
    rx_raw_mv: number;
    amp1_out_v: number;
    filtered_out_v: number;
    adc_code: number;
  }>;
}

export const ElectronicsBenchPage: React.FC<{ user: AuthUser | null; hwConfig: SharedHardwareConfig }> = ({ user, hwConfig }) => {
  const [scenario, setScenario] = useState('conductive_target');
  const [freqHz, setFreqHz] = useState(hwConfig.tx_frequency_hz);
  const [supplyV, setSupplyV] = useState(12.8);
  const [blankingUs, setBlankingUs] = useState(80);
  const [result, setResult] = useState<BenchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [spiceText, setSpiceText] = useState('');
  const [fwText, setFwText] = useState('');
  const [showCode, setShowCode] = useState<'none' | 'spice' | 'firmware'>('none');

  useEffect(() => {
    setFreqHz(hwConfig.tx_frequency_hz);
  }, [hwConfig.tx_frequency_hz]);

  const runBench = async (sc = scenario, f = freqHz, v = supplyV, blk = blankingUs) => {
    setLoading(true);
    setErr('');
    try {
      const res = await apiFetch<BenchResult>('/api/sim/circuit', {
        method: 'POST',
        body: JSON.stringify({ scenario: sc, freq_hz: f, supply_v: v, blanking_us: blk }),
      });
      setResult(res);
    } catch (e: unknown) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runBench();
    apiFetch<{ content: string }>('/api/hardware/spice-netlist').then((r) => setSpiceText(r.content)).catch(() => {});
    apiFetch<{ content: string }>('/api/hardware/firmware').then((r) => setFwText(r.content)).catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-display font-semibold text-cyan-300">Electronic Test Bench — TX Driver, Blanking &amp; RX AFE Simulation</h2>
          <p className="text-xs text-slate-400">
            Synchronized with Sensor Configuration ({hwConfig.tx_frequency_hz} Hz TX, {hwConfig.rx_gain_total}x RX gain). Matches `hardware/spice/abyss_scan_tx_rx.cir`.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCode(showCode === 'spice' ? 'none' : 'spice')}
            className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-cyan-200 inline-flex items-center gap-1.5"
          >
            <FileCode2 className="w-3.5 h-3.5" /> SPICE Netlist
          </button>
          <button
            onClick={() => setShowCode(showCode === 'firmware' ? 'none' : 'firmware')}
            className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-emerald-200 inline-flex items-center gap-1.5"
          >
            <Cpu className="w-3.5 h-3.5" /> ESP32-S3 Firmware
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 bg-slate-900/60 border border-slate-800 rounded-xl p-4 text-xs">
        <div>
          <label className="text-slate-400 block mb-1">Test Scenario</label>
          <select
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-slate-100"
          >
            <option value="no_target">No Target (Baseline)</option>
            <option value="conductive_target">Conductive Target</option>
            <option value="weak_target">Weak / Buried Target</option>
            <option value="high_noise">High-Noise Environment</option>
            <option value="high_current">Elevated TX Current (3.2 A)</option>
            <option value="high_freq">High Frequency (1200 Hz)</option>
          </select>
        </div>
        <div>
          <label className="text-slate-400 block mb-1">TX Frequency: {freqHz} Hz</label>
          <input type="range" min={100} max={2000} step={50} value={freqHz} onChange={(e) => setFreqHz(Number(e.target.value))} className="w-full accent-cyan-400" />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">Battery Bus: {supplyV.toFixed(1)} V</label>
          <input type="range" min={10.5} max={14.4} step={0.1} value={supplyV} onChange={(e) => setSupplyV(Number(e.target.value))} className="w-full accent-cyan-400" />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">RX Blanking Gate: {blankingUs} us</label>
          <input type="range" min={20} max={200} step={10} value={blankingUs} onChange={(e) => setBlankingUs(Number(e.target.value))} className="w-full accent-cyan-400" />
        </div>
        <div className="flex items-end">
          <button
            onClick={() => runBench()}
            disabled={loading}
            className="w-full py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold inline-flex items-center justify-center gap-1.5"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {loading ? 'Simulating...' : 'Simulate Circuit'}
          </button>
        </div>
      </div>

      {err && <div className="bg-red-950/60 border border-red-700/60 rounded-xl p-3 text-xs text-red-200 font-mono">Simulation Error: {err}</div>}

      {showCode !== 'none' && (
        <pre className="bg-slate-950 border border-cyan-900/50 rounded-xl p-4 text-[11px] font-mono text-cyan-200 overflow-x-auto max-h-72">
          {showCode === 'spice' ? spiceText : fwText}
        </pre>
      )}

      {result && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-400">Peak Coil Current</div>
              <div className="text-lg font-mono font-bold text-orange-400">{result.summary.peak_coil_current_a} A</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-400">Filtered RX RMS</div>
              <div className="text-lg font-mono font-bold text-cyan-300">{result.summary.filtered_rms_mv} mV</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-400">ADS1256 Peak Counts</div>
              <div className="text-lg font-mono font-bold text-emerald-400">{result.summary.adc_peak_counts.toLocaleString()}</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-400">Noise Floor (60dB Out)</div>
              <div className="text-lg font-mono font-bold text-amber-300">{result.summary.estimated_noise_floor_mv} mV</div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
              <div className="text-slate-400">Total AFE Gain</div>
              <div className="text-lg font-mono font-bold text-purple-300">{result.summary.rx_total_gain_db} dB</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-cyan-200 mb-2">Transmitter Stage: Gate Drive &amp; Coil Current (A)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={result.waveforms}>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                    <XAxis dataKey="t_ms" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0e7490', fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="stepAfter" dataKey="tx_pwm_v" name="Gate Drive (V)" stroke="#a855f7" dot={false} />
                    <Line type="monotone" dataKey="coil_current_a" name="TX Coil Current (A)" stroke="#f97316" dot={false} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-cyan-200 mb-2">Receiver Chain: Amplifier &amp; Filtered ADC Input (V)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={result.waveforms}>
                    <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                    <XAxis dataKey="t_ms" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} domain={[0, 5]} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0e7490', fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="amp1_out_v" name="INA826 Out (V)" stroke="#eab308" dot={false} />
                    <Line type="monotone" dataKey="filtered_out_v" name="BPF + ADC AIN0 (V)" stroke="#22d3ee" dot={false} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Method: {result.simulation_method} | Netlist: {result.spice_netlist_ref} | User: {user ? `${user.username} (${user.role})` : 'Guest'}
          </div>
        </>
      )}
    </div>
  );
};

export const SensorConfigPage: React.FC<{
  user: AuthUser | null;
  hwConfig: SharedHardwareConfig;
  onConfigSaved: (next: SharedHardwareConfig) => void;
}> = ({ user, hwConfig, onConfigSaved }) => {
  const [cfg, setCfg] = useState<SharedHardwareConfig>(hwConfig);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [isErr, setIsErr] = useState(false);

  useEffect(() => {
    setCfg(hwConfig);
  }, [hwConfig]);

  const canEdit = Boolean(user && ['Administrator', 'Hardware Design Engineer', 'Survey Operator'].includes(user.role));

  const saveCfg = async () => {
    setSaving(true);
    setMsg('');
    setIsErr(false);
    try {
      await apiFetch('/api/hardware/config', { method: 'PUT', body: JSON.stringify(cfg) });
      onConfigSaved(cfg);
      setMsg('Confirmed: Hardware configuration saved to database and synchronized across EM, Circuit, Power & Pressure modules.');
    } catch (e: unknown) {
      setIsErr(true);
      setMsg(`Save failed: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <h2 className="text-lg font-display font-semibold text-cyan-300">Sensor Hardware Configuration</h2>
        <p className="text-xs text-slate-400">
          Shared physical parameters feeding the EM forward model, test bench, power endurance calculator, and pressure model.
          {!user ? ' Sign in as Hardware Engineer, Operator, or Administrator to save changes.' : user.role === 'Viewer' ? ' Viewer role is read-only.' : ''}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-900/60 border border-slate-800 rounded-xl p-4 text-xs">
        {[
          ['TX Frequency (Hz)', 'tx_frequency_hz', 50, 4000, 50],
          ['TX Current (A)', 'tx_current_a', 0.2, 4.0, 0.1],
          ['TX Coil Turns', 'tx_turns', 40, 300, 10],
          ['RX Coil Turns', 'rx_turns', 80, 600, 20],
          ['RX Total Gain (V/V)', 'rx_gain_total', 100, 5000, 100],
          ['Sensor Altitude (m)', 'sensor_altitude_m', 0.3, 5.0, 0.1],
          ['Operating Depth (m)', 'operating_depth_m', 10, 4000, 50],
          ['Battery Pack (Wh)', 'battery_capacity_wh', 20, 200, 2],
        ].map(([lbl, key, min, max, step]) => (
          <div key={key as string}>
            <label className="text-slate-400 block mb-1">
              {lbl}: <span className="text-cyan-300 font-mono">{String(cfg[key as keyof SharedHardwareConfig])}</span>
            </label>
            <input
              type="range"
              min={min as number}
              max={max as number}
              step={step as number}
              value={Number(cfg[key as keyof SharedHardwareConfig])}
              onChange={(e) => setCfg((prev) => ({ ...prev, [key as string]: Number(e.target.value) }))}
              className="w-full accent-cyan-400"
            />
          </div>
        ))}
        <div>
          <label className="text-slate-400 block mb-1">Pressure Transducer</label>
          <select
            value={cfg.pressure_sensor_type}
            onChange={(e) => setCfg((p) => ({ ...p, pressure_sensor_type: e.target.value }))}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-100"
          >
            <option value="Keller 7LD-100bar">Keller 7LD (0-100 bar / ~1000m)</option>
            <option value="MS5837-30BA">MS5837-30BA (0-30 bar / ~300m shelf)</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={saveCfg}
          disabled={!canEdit || saving}
          className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-xs inline-flex items-center gap-2"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving to Database...' : 'Save Configuration'}
        </button>
        {msg && <span className={`text-xs font-mono ${isErr ? 'text-red-400' : 'text-emerald-300'}`}>{msg}</span>}
      </div>
    </div>
  );
};
