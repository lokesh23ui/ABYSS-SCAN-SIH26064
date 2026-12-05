import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Anchor, Download, Map as MapIcon, PlusCircle } from 'lucide-react';
import { Deployment3D } from '../3d/Deployment3D';
import { SeafloorMap3D, AnomalyMarker } from '../3d/SeafloorMap3D';
import { apiFetch, apiUrl, AuthUser } from '../services/api';

/* ==================== DEPLOYMENT SIMULATOR ==================== */
const DEPLOY_PHASES = [
  'Mission Preparation',
  'Sensor Release',
  'Descent',
  'Depth Calculation',
  'Seafloor Touchdown',
  'Sensor Stabilization',
  'Electronics Activation',
  'Survey Execution',
  'Measurement Collection',
  'Data Logging',
  'Survey Completion',
  'Recovery Ascent',
  'Deck Data Download',
];

export const DeploymentSimPage: React.FC = () => {
  const [targetDepth, setTargetDepth] = useState(250);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [running, setRunning] = useState(false);
  const [depthM, setDepthM] = useState(0);
  const [battPct, setBattPct] = useState(100);
  const [measCount, setMeasCount] = useState(0);
  const [offsetX, setOffsetX] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setPhaseIdx((prev) => {
        if (prev >= DEPLOY_PHASES.length - 1) {
          setRunning(false);
          return prev;
        }
        const next = prev + 1;
        if (next <= 3) {
          setDepthM(Math.round((targetDepth * next) / 4));
        } else if (next >= 4 && next <= 10) {
          setDepthM(targetDepth);
          setOffsetX((next - 7) * 0.7);
          setMeasCount((c) => c + 12);
          setBattPct((b) => Math.max(15, +(b - 2.4).toFixed(1)));
        } else if (next === 11) {
          setDepthM(Math.round(targetDepth * 0.35));
          setOffsetX(0);
        } else {
          setDepthM(0);
        }
        return next;
      });
    }, 900);
    return () => clearInterval(id);
  }, [running, targetDepth]);

  const pressureBar = +(1.013 + (1025 * 9.80665 * depthM) / 1e5).toFixed(2);
  const posUncM = +(0.6 + 0.008 * depthM).toFixed(2);
  const tempC = +(Math.max(1.8, 22 * Math.exp(-depthM / 450) + 1.8)).toFixed(1);
  const progressPct = Math.round((phaseIdx / (DEPLOY_PHASES.length - 1)) * 100);

  const reset = () => {
    setRunning(false);
    setPhaseIdx(0);
    setDepthM(0);
    setBattPct(100);
    setMeasCount(0);
    setOffsetX(0);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-display font-semibold text-cyan-300 flex items-center gap-2">
            <Anchor className="w-5 h-5" /> Underwater Deployment &amp; Recovery Simulator
          </h2>
          <p className="text-xs text-slate-400">
            13-stage state machine using acoustic USBL + dead-reckoning uncertainty (no underwater GPS).
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <button onClick={() => setRunning(true)} className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold inline-flex items-center gap-1"><Play className="w-3.5 h-3.5" /> Start / Resume</button>
          <button onClick={() => setRunning(false)} className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center gap-1"><Pause className="w-3.5 h-3.5" /> Pause</button>
          <button onClick={() => { setRunning(false); setPhaseIdx(11); }} className="px-3 py-1.5 rounded-lg bg-amber-600/20 border border-amber-500/50 text-amber-200">Recover</button>
          <button onClick={() => { setRunning(false); setPhaseIdx(7); setDepthM(targetDepth); }} className="px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/50 text-emerald-200">Survey</button>
          <button onClick={reset} className="px-3 py-1.5 rounded-lg bg-red-950/50 border border-red-700/60 text-red-200 inline-flex items-center gap-1"><RotateCcw className="w-3.5 h-3.5" /> Abort / Reset</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8">
          <Deployment3D phase={DEPLOY_PHASES[phaseIdx]} depthM={depthM} maxDepthM={targetDepth} progressPct={progressPct} sensorOffsetX={offsetX} />
        </div>
        <div className="lg:col-span-4 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4 space-y-3 text-xs">
          <div>
            <label className="text-slate-400 block mb-1">Deployment Depth Target: <span className="font-mono text-cyan-300">{targetDepth} m</span></label>
            <input type="range" min={50} max={2500} step={50} value={targetDepth} onChange={(e) => setTargetDepth(Number(e.target.value))} className="w-full accent-cyan-400" />
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-1.5 font-mono">
            <div className="flex justify-between"><span className="text-slate-400">State:</span><span className="text-cyan-300 font-semibold">{DEPLOY_PHASES[phaseIdx]}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Depth:</span><span>{depthM} m</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Hydrostatic Pressure:</span><span>{pressureBar} bar</span></div>
            <div className="flex justify-between"><span className="text-slate-400">USBL Pos Uncertainty:</span><span>+/- {posUncM} m</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Seawater Temp:</span><span>{tempC} °C</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Battery Remaining:</span><span className="text-emerald-300">{battPct}%</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Logged Packets:</span><span>{measCount}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Progress:</span><span>{progressPct}%</span></div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== MISSION PLANNER ==================== */
export const MissionPlannerPage: React.FC<{ user: AuthUser | null; onMissionCreated: (id: number) => void }> = ({ user, onMissionCreated }) => {
  const [scenarios, setScenarios] = useState<any[]>([]);
  const [missions, setMissions] = useState<any[]>([]);
  const [form, setForm] = useState({ name: 'SIH26064 Custom Survey Run', scenario_id: 'massive_sulphide', region_name: 'Central Indian Ridge (Synthetic)', grid_spacing_m: 16.6, survey_width_m: 100, survey_length_m: 100, tx_current_a: 1.8 });
  const [msg, setMsg] = useState('');

  const load = () => {
    apiFetch<any[]>('/api/scenarios').then(setScenarios).catch(() => {});
    apiFetch<any[]>('/api/missions').then(setMissions).catch(() => {});
  };
  useEffect(load, []);

  const create = async () => {
    setMsg('');
    try {
      const res = await apiFetch<{ id: number; anomaly_count: number }>('/api/missions', { method: 'POST', body: JSON.stringify(form) });
      setMsg(`Mission #${res.id} executed & persisted (${res.anomaly_count} candidate anomalies).`);
      load();
      onMissionCreated(res.id);
    } catch (e: unknown) {
      setMsg(`Error: ${(e as Error).message}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <h2 className="text-lg font-display font-semibold text-cyan-300">Mission Planner &amp; 15-Scenario Simulation Library</h2>
        <p className="text-xs text-slate-400">Generate reproducible synthetic survey grids and persist telemetry to PostgreSQL/DB.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-900/60 border border-slate-800 rounded-xl p-4 text-xs">
        <div>
          <label className="text-slate-400 block mb-1">Mission Name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-100" />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">Scenario (15 Presets)</label>
          <select value={form.scenario_id} onChange={(e) => setForm({ ...form, scenario_id: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-100">
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-slate-400 block mb-1">Survey Region</label>
          <input value={form.region_name} onChange={(e) => setForm({ ...form, region_name: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-100" />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">Grid Spacing: {form.grid_spacing_m} m</label>
          <input type="range" min={10} max={25} step={2.5} value={form.grid_spacing_m} onChange={(e) => setForm({ ...form, grid_spacing_m: Number(e.target.value) })} className="w-full accent-cyan-400" />
        </div>
        <div>
          <label className="text-slate-400 block mb-1">TX Drive Current: {form.tx_current_a} A</label>
          <input type="range" min={0.5} max={3.5} step={0.1} value={form.tx_current_a} onChange={(e) => setForm({ ...form, tx_current_a: Number(e.target.value) })} className="w-full accent-cyan-400" />
        </div>
        <div className="flex items-end">
          <button
            onClick={create}
            disabled={!user || user.role === 'Viewer'}
            className="w-full py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" /> Execute &amp; Log Mission
          </button>
        </div>
      </div>
      {msg && <div className="text-xs font-mono text-cyan-300">{msg}</div>}

      <div className="bg-slate-950/80 border border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-slate-900 text-cyan-300 border-b border-slate-800">
            <tr>
              <th className="p-2.5">ID</th>
              <th className="p-2.5">Mission</th>
              <th className="p-2.5">Scenario</th>
              <th className="p-2.5">Depth (m)</th>
              <th className="p-2.5">Samples</th>
              <th className="p-2.5">Anomalies</th>
              <th className="p-2.5">Max Cond (S/m)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {missions.map((m) => (
              <tr key={m.id} onClick={() => onMissionCreated(m.id)} className="hover:bg-slate-900/60 cursor-pointer">
                <td className="p-2.5 text-slate-400">#{m.id}</td>
                <td className="p-2.5 text-white font-semibold">{m.name}</td>
                <td className="p-2.5 text-cyan-300">{m.scenario_id}</td>
                <td className="p-2.5">{m.target_depth_m}</td>
                <td className="p-2.5">{m.summary?.total_samples ?? '-'}</td>
                <td className="p-2.5 text-amber-300">{m.summary?.anomaly_count ?? 0}</td>
                <td className="p-2.5 text-emerald-300">{m.summary?.max_em_apparent_cond_sm ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ==================== 3D SEAFLOOR MAPPING STUDIO ==================== */
export const SeafloorMappingPage: React.FC<{ missionId: number; onChangeMission: (id: number) => void }> = ({ missionId, onChangeMission }) => {
  const [missions, setMissions] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [exag, setExag] = useState(1.2);
  const [showGrid, setShowGrid] = useState(true);
  const [showTrack, setShowTrack] = useState(true);
  const [showAnom, setShowAnom] = useState(true);
  const [selectedAnom, setSelectedAnom] = useState<AnomalyMarker | null>(null);

  useEffect(() => {
    apiFetch<any[]>('/api/missions').then(setMissions).catch(() => {});
  }, []);

  useEffect(() => {
    apiFetch<any>(`/api/missions/${missionId}`).then((d) => {
      setDetail(d);
      const list = d.mission?.summary?.anomalies || [];
      setSelectedAnom(list[0] || null);
    }).catch(() => {});
  }, [missionId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-display font-semibold text-cyan-300 flex items-center gap-2">
            <MapIcon className="w-5 h-5" /> 3D Seafloor Mapping Studio
          </h2>
          <p className="text-xs text-slate-400">Rendered directly from active survey simulation telemetry. Click orange anomaly spheres to inspect interpretation.</p>
        </div>
        <select
          value={missionId}
          onChange={(e) => onChangeMission(Number(e.target.value))}
          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100"
        >
          {missions.map((m) => (
            <option key={m.id} value={m.id}>#{m.id}: {m.name}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-4 bg-slate-900/60 border border-slate-800 rounded-xl p-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Vertical Exaggeration: {exag}x</span>
          <input type="range" min={0.4} max={3.0} step={0.2} value={exag} onChange={(e) => setExag(Number(e.target.value))} className="accent-cyan-400" />
        </div>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} className="accent-cyan-400" /> Survey Mesh</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={showTrack} onChange={(e) => setShowTrack(e.target.checked)} className="accent-cyan-400" /> Sensor Track</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={showAnom} onChange={(e) => setShowAnom(e.target.checked)} className="accent-cyan-400" /> Anomaly Beacons</label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8">
          {detail && (
            <SeafloorMap3D
              terrain={detail.mission.summary.terrain_grid || []}
              records={detail.records || []}
              anomalies={detail.mission.summary.anomalies || []}
              verticalExaggeration={exag}
              showGrid={showGrid}
              showTrack={showTrack}
              showAnomalies={showAnom}
              onSelectAnomaly={setSelectedAnom}
            />
          )}
        </div>
        <div className="lg:col-span-4 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4 space-y-3 text-xs">
          <h3 className="text-sm font-semibold text-cyan-300">Selected Seabed Anomaly</h3>
          {selectedAnom ? (
            <div className="space-y-2 font-mono">
              <div><span className="text-slate-400">Coords:</span> ({selectedAnom.x_m}m, {selectedAnom.y_m}m) @ {selectedAnom.depth_m}m</div>
              <div><span className="text-slate-400">EM Response:</span> <span className="text-cyan-300">{selectedAnom.em_amplitude_mv} mV</span></div>
              <div><span className="text-slate-400">Apparent σ:</span> <span className="text-emerald-300">{selectedAnom.apparent_conductivity_sm} S/m</span></div>
              <div><span className="text-slate-400">Mag ΔB:</span> <span className="text-purple-300">{selectedAnom.mag_anomaly_nt} nT</span></div>
              <div className="pt-2 border-t border-slate-800 font-sans">
                <div className="text-amber-300 font-semibold">{selectedAnom.interpretation.candidate_target}</div>
                <div className="text-slate-300 mt-1">Confidence Index (Uncalibrated): {selectedAnom.interpretation.model_confidence_index}</div>
                <div className="text-slate-400 mt-1">{selectedAnom.interpretation.suggested_next_investigation}</div>
              </div>
            </div>
          ) : (
            <p className="text-slate-400">No thresholded anomaly selected in this mission.</p>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==================== DATA LOGGER ==================== */
export const DataLoggerPage: React.FC<{ missionId: number; onChangeMission: (id: number) => void }> = ({ missionId, onChangeMission }) => {
  const [missions, setMissions] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);

  useEffect(() => {
    apiFetch<any[]>('/api/missions').then(setMissions).catch(() => {});
  }, []);
  useEffect(() => {
    apiFetch<any>(`/api/missions/${missionId}`).then((d) => setRecords(d.records || [])).catch(() => {});
  }, [missionId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-display font-semibold text-cyan-300">MicroSD &amp; Database Telemetry Logger</h2>
          <p className="text-xs text-slate-400">Synthetic survey packets matching ESP32-S3 SPI3 log format.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={missionId} onChange={(e) => onChangeMission(Number(e.target.value))} className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs">
            {missions.map((m) => <option key={m.id} value={m.id}>#{m.id}: {m.name}</option>)}
          </select>
          <a href={apiUrl(`/api/missions/${missionId}/export/csv`)} className="px-3 py-1.5 rounded-lg bg-cyan-600 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> CSV
          </a>
          <a href={apiUrl(`/api/missions/${missionId}/export/json`)} className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-cyan-200 inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> JSON
          </a>
        </div>
      </div>

      <div className="bg-slate-950/80 border border-slate-800 rounded-xl overflow-x-auto max-h-[500px]">
        <table className="w-full text-left text-[11px] font-mono">
          <thead className="bg-slate-900 text-cyan-300 sticky top-0">
            <tr>
              <th className="p-2">#</th>
              <th className="p-2">X / Y (m)</th>
              <th className="p-2">Depth</th>
              <th className="p-2">Alt</th>
              <th className="p-2">EM I / Q (mV)</th>
              <th className="p-2">App σ</th>
              <th className="p-2">Mag Total (nT)</th>
              <th className="p-2">Temp</th>
              <th className="p-2">Batt</th>
              <th className="p-2">Pos Unc</th>
              <th className="p-2">State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {records.map((r) => (
              <tr key={r.sample_idx} className={r.anomaly_score >= 0.42 ? 'bg-orange-950/30' : 'hover:bg-slate-900/50'}>
                <td className="p-2 text-slate-400">{r.sample_idx}</td>
                <td className="p-2">{r.x_m}, {r.y_m}</td>
                <td className="p-2">{r.depth_m} m</td>
                <td className="p-2">{r.altitude_m} m</td>
                <td className="p-2 text-cyan-300">{r.em_inphase_mv} / {r.em_quad_mv}</td>
                <td className="p-2 text-emerald-300">{r.em_apparent_cond}</td>
                <td className="p-2 text-purple-300">{r.mag_total_nt}</td>
                <td className="p-2">{r.water_temp_c}°C</td>
                <td className="p-2">{r.battery_v}V</td>
                <td className="p-2">±{r.position_uncertainty_m}m</td>
                <td className="p-2 text-slate-400">{r.sensor_state}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
