import React, { useEffect, useState } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts';
import { BatteryCharging, Gauge, DollarSign, FileText, BookOpen, Shield, Download, LogOut, Loader2, UserPlus, CheckCircle2 } from 'lucide-react';
import { apiFetch, apiUrl, AuthUser, SharedHardwareConfig, setStoredAuth } from '../services/api';
import { ENGINEERING_GLOSSARY } from '../hardware/componentCatalog';

/* ==================== POWER & PRESSURE ==================== */
export const PowerPressurePage: React.FC<{ hwConfig: SharedHardwareConfig }> = ({ hwConfig }) => {
  const [txCurrent, setTxCurrent] = useState(hwConfig.tx_current_a);
  const [batteryWh, setBatteryWh] = useState(hwConfig.battery_capacity_wh);
  const [durationH, setDurationH] = useState(4.0);
  const [depthM, setDepthM] = useState(hwConfig.operating_depth_m);
  const [material, setMaterial] = useState('6061-T6 Aluminum');
  const [pwr, setPwr] = useState<any>(null);
  const [pres, setPres] = useState<any>(null);

  useEffect(() => {
    setTxCurrent(hwConfig.tx_current_a);
    setBatteryWh(hwConfig.battery_capacity_wh);
    setDepthM(hwConfig.operating_depth_m);
  }, [hwConfig]);

  useEffect(() => {
    apiFetch('/api/engineering/power', {
      method: 'POST',
      body: JSON.stringify({ battery_wh: batteryWh, tx_current_a: txCurrent, mission_duration_h: durationH }),
    }).then(setPwr).catch(() => {});
  }, [txCurrent, batteryWh, durationH]);

  useEffect(() => {
    const sensorRating = hwConfig.pressure_sensor_type.includes('MS5837') ? 30.0 : 100.0;
    apiFetch('/api/engineering/pressure', {
      method: 'POST',
      body: JSON.stringify({ depth_m: depthM, housing_material: material, sensor_rating_bar: sensorRating }),
    }).then(setPres).catch(() => {});
  }, [depthM, material, hwConfig.pressure_sensor_type]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4 space-y-3">
          <h2 className="text-base font-display font-semibold text-cyan-300 flex items-center gap-2"><BatteryCharging className="w-5 h-5" /> Power Budget &amp; Endurance ({batteryWh} Wh LiFePO4)</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-slate-400">TX Current: {txCurrent} A</label>
              <input type="range" min={0.5} max={3.5} step={0.1} value={txCurrent} onChange={(e) => setTxCurrent(Number(e.target.value))} className="w-full accent-cyan-400" />
            </div>
            <div>
              <label className="text-slate-400">Mission Duration: {durationH} h</label>
              <input type="range" min={1} max={14} step={0.5} value={durationH} onChange={(e) => setDurationH(Number(e.target.value))} className="w-full accent-cyan-400" />
            </div>
          </div>
          {pwr && (
            <>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800"><div className="text-slate-400">Avg Power</div><div className="text-cyan-300 font-bold">{pwr.total_avg_power_w} W</div></div>
                <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800"><div className="text-slate-400">Endurance</div><div className="text-emerald-300 font-bold">{pwr.estimated_endurance_hours} h</div></div>
                <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800"><div className="text-slate-400">Remaining</div><div className="text-amber-300 font-bold">{pwr.remaining_energy_wh} Wh</div></div>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pwr.breakdown} layout="vertical">
                    <CartesianGrid stroke="#1e293b" />
                    <XAxis type="number" stroke="#94a3b8" fontSize={10} />
                    <YAxis type="category" dataKey="subsystem" width={130} stroke="#cbd5e1" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0e7490', fontSize: 11 }} />
                    <Bar dataKey="watts" fill="#22d3ee" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>

        <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4 space-y-3">
          <h2 className="text-base font-display font-semibold text-cyan-300 flex items-center gap-2"><Gauge className="w-5 h-5" /> Hydrostatic Pressure &amp; Conceptual Envelope</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-slate-400">Depth: {depthM} m</label>
              <input type="range" min={10} max={3000} step={25} value={depthM} onChange={(e) => setDepthM(Number(e.target.value))} className="w-full accent-cyan-400" />
            </div>
            <div>
              <label className="text-slate-400">Housing Alloy</label>
              <select value={material} onChange={(e) => setMaterial(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded p-1.5">
                <option>6061-T6 Aluminum</option>
                <option>Ti-6Al-4V Grade 5</option>
              </select>
            </div>
          </div>
          {pres && (
            <>
              {pres.pressure_warning && (
                <div className="bg-red-950/60 border border-red-600/60 rounded-lg p-2.5 text-xs text-red-200 font-mono">
                  {pres.pressure_warning}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800"><div className="text-slate-400">Pressure</div><div className="text-cyan-300 font-bold">{pres.ambient_pressure_bar} bar</div></div>
                <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800"><div className="text-slate-400">Hoop Stress</div><div className="text-amber-300 font-bold">{pres.estimated_hoop_stress_mpa} MPa</div></div>
                <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800"><div className="text-slate-400">Safety Factor</div><div className="text-emerald-300 font-bold">{pres.conceptual_safety_factor}x</div></div>
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={pres.pressure_curve}>
                    <CartesianGrid stroke="#1e293b" />
                    <XAxis dataKey="depth_m" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0e7490', fontSize: 11 }} />
                    <ReferenceLine y={pres.conceptual_envelope_bar} stroke="#ef4444" strokeDasharray="4 4" />
                    <Line type="monotone" dataKey="pressure_bar" name="Ambient Pressure (bar)" stroke="#38bdf8" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] font-mono text-amber-300/80">{pres.certification_disclaimer}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==================== COST ESTIMATOR ==================== */
export const CostEstimatorPage: React.FC = () => {
  const [cost, setCost] = useState<any>(null);
  const [overrides, setOverrides] = useState<Record<string, number>>({});

  useEffect(() => {
    apiFetch('/api/engineering/cost', { method: 'POST', body: JSON.stringify({ overrides }) }).then(setCost).catch(() => {});
  }, [overrides]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-display font-semibold text-cyan-300 flex items-center gap-2"><DollarSign className="w-5 h-5" /> Indicative Hardware BOM &amp; Cost Estimator</h2>
          <p className="text-xs text-amber-300/90">All unit prices are indicative engineering budget estimates, NOT confirmed supplier quotations.</p>
        </div>
        <a href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN_BOM.csv')} download="ABYSS_SCAN_BOM.csv" className="px-3 py-1.5 rounded-lg bg-cyan-600 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5">
          <Download className="w-3.5 h-3.5" /> Export BOM CSV
        </a>
      </div>

      {cost && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4"><div className="text-slate-400">Total Indicative Prototype BOM</div><div className="text-2xl font-mono font-bold text-cyan-300">${cost.total_indicative_usd} (₹{cost.total_indicative_inr.toLocaleString()})</div></div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4"><div className="text-slate-400">Estimated Daily Survey Op Cost</div><div className="text-2xl font-mono font-bold text-emerald-300">${cost.estimated_daily_survey_op_usd} / day</div></div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4"><div className="text-slate-400">Unique BOM Line Items</div><div className="text-2xl font-mono font-bold text-white">{cost.items.length}</div></div>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-900 text-cyan-300">
                <tr>
                  <th className="p-2.5">Ref</th>
                  <th className="p-2.5">Subsystem</th>
                  <th className="p-2.5">Part Number</th>
                  <th className="p-2.5">Manufacturer</th>
                  <th className="p-2.5">Qty</th>
                  <th className="p-2.5">Unit USD (Editable)</th>
                  <th className="p-2.5">Ext USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {cost.items.map((it: any) => (
                  <tr key={it.ref} className="hover:bg-slate-900/50">
                    <td className="p-2.5 text-cyan-300">{it.ref}</td>
                    <td className="p-2.5 text-slate-300">{it.subsystem}</td>
                    <td className="p-2.5 text-white">{it.part_number}</td>
                    <td className="p-2.5 text-slate-400">{it.manufacturer}</td>
                    <td className="p-2.5">{it.qty}</td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        step="0.5"
                        value={it.indicative_unit_usd}
                        onChange={(e) => setOverrides((prev) => ({ ...prev, [it.ref]: Number(e.target.value) || 0 }))}
                        className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-cyan-200"
                      />
                    </td>
                    <td className="p-2.5 text-emerald-300">${it.extended_usd}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

/* ==================== REPORTS ==================== */
export const ReportsPage: React.FC<{ missionId: number }> = ({ missionId }) => {
  const [files, setFiles] = useState<any[]>([]);
  useEffect(() => {
    apiFetch<{ files: any[] }>('/api/hardware/files-status').then((r) => setFiles(r.files || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-4 max-w-5xl">
      <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-5 space-y-3">
        <h2 className="text-lg font-display font-semibold text-cyan-300 flex items-center gap-2"><FileText className="w-5 h-5" /> Engineering Deliverables &amp; Reports Package</h2>
        <p className="text-xs text-slate-300">
          Download the complete editable hardware source package (FreeCAD `.FCStd`/`.step`/`.stl`/`.glb`, KiCad `.kicad_pro`/`.kicad_sch`/`.kicad_pcb`, SPICE `.cir`, ESP32-S3 `.ino`, Pin CSV, BOM CSV, and 18 technical markdown documents) or generate a PDF Survey Report.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <a href={apiUrl('/api/reports/engineering-package.zip')} download="ABYSS_SCAN_SIH26064_Engineering_Package.zip" className="px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-2">
            <Download className="w-4 h-4" /> Download Complete Engineering Package (.ZIP)
          </a>
          <a href={apiUrl(`/api/reports/mission-pdf/${missionId}`)} download={`ABYSS_SCAN_Report_Mission_${missionId}.pdf`} className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs inline-flex items-center gap-2">
            <Download className="w-4 h-4" /> Export Mission #{missionId} PDF Report
          </a>
          <a href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN_Mechanical_Drawing.svg')} download="ABYSS_SCAN_Mechanical_Drawing.svg" className="px-4 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-cyan-200 text-xs inline-flex items-center gap-2">
            <Download className="w-4 h-4" /> Mechanical Cross-Section SVG
          </a>
        </div>
      </div>

      {files.length > 0 && (
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-900 text-cyan-300">
              <tr>
                <th className="p-2.5">File</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5">Size</th>
                <th className="p-2.5">Verification Note</th>
                <th className="p-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {files.map((f) => (
                <tr key={f.filename}>
                  <td className="p-2.5 text-white">{f.filename}</td>
                  <td className="p-2.5">
                    <span className={`px-2 py-0.5 rounded text-[10px] ${
                      f.status === 'Validated' ? 'bg-emerald-950 text-emerald-300' : f.status === 'Needs Review' ? 'bg-amber-950 text-amber-300' : 'bg-cyan-950 text-cyan-300'
                    }`}>{f.status}</span>
                  </td>
                  <td className="p-2.5 text-slate-400">{(f.size_bytes / 1024).toFixed(1)} KB</td>
                  <td className="p-2.5 text-slate-300 font-sans">{f.note}</td>
                  <td className="p-2.5">
                    <a href={apiUrl(f.download_url)} download={f.filename} className="text-cyan-400 hover:underline">Download</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* ==================== RESEARCH & METHODOLOGY ==================== */
export const ResearchPage: React.FC = () => {
  const [q, setQ] = useState('');
  const filtered = ENGINEERING_GLOSSARY.filter(
    (g) => !q.trim() || g.term.toLowerCase().includes(q.toLowerCase()) || g.meaning.toLowerCase().includes(q.toLowerCase()) || g.explanation.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="space-y-4 max-w-5xl text-xs">
      <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-5 space-y-3">
        <h2 className="text-lg font-display font-semibold text-cyan-300 flex items-center gap-2"><BookOpen className="w-5 h-5" /> Scientific Methodology &amp; References</h2>
        <p className="text-slate-300 leading-relaxed">
          ABYSS-SCAN models a compact, low-cost marine electromagnetic induction + 3-axis geomagnetic seabed sensor concept. The simplified EM forward engine applies quasi-static inductive dipole coupling and seawater skin-depth attenuation, inspired by controlled-source marine sulfide exploration research:
        </p>
        <ul className="list-disc list-inside space-y-1.5 font-mono text-cyan-200">
          <li>Ishizu et al. (2024), &quot;A Marine Controlled-Source Electromagnetic Application Using Towed and Seafloor-Based Receivers Capable of Mapping Seafloor and Embedded Massive Sulfides&quot;, Geophysics, DOI: https://doi.org/10.1190/geo2023-0389.1</li>
          <li>Ishizu &amp; Kasaya (2026), &quot;Optimizing Towed Controlled-Source Electromagnetic Surveys for Seafloor and Embedded Massive Sulfides&quot;, The Leading Edge, DOI: https://doi.org/10.1190/tle-2026-1104</li>
        </ul>
        <div className="bg-amber-950/40 border border-amber-700/50 rounded-lg p-3 text-amber-200">
          <strong>Scientific Limitations:</strong> This low-cost virtual sensor prototype is NOT equivalent to a full commercial marine CSEM survey system. All datasets are synthetic/modelled, mechanical pressure ratings are conceptual analytical estimates (untested in hyperbaric chambers), and mineral target scores require physical core/grab sampling.
        </div>
      </div>

      <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-display font-semibold text-cyan-300">Searchable Engineering Glossary</h3>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search abbreviation (e.g. MCPWM, SPI, ADC)..."
            className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 w-64"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950 text-cyan-300">
              <tr>
                <th className="p-2.5">Term</th>
                <th className="p-2.5">Meaning</th>
                <th className="p-2.5">Plain-English Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((g) => (
                <tr key={g.term}>
                  <td className="p-2.5 font-mono font-bold text-cyan-300 whitespace-nowrap">{g.term}</td>
                  <td className="p-2.5 text-white font-medium">{g.meaning}</td>
                  <td className="p-2.5 text-slate-300">{g.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ==================== SETTINGS & RBAC AUTH ==================== */
export const SettingsAuthPage: React.FC<{
  user: AuthUser | null;
  onAuthChange: (u: AuthUser | null) => void;
  onAfterLoginNavigate?: (role: AuthUser['role']) => void;
}> = ({ user, onAuthChange, onAfterLoginNavigate }) => {
  const [username, setUsername] = useState('hw_eng');
  const [password, setPassword] = useState('AbyssHw!2026');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [logs, setLogs] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [newUser, setNewUser] = useState({ username: '', email: '', full_name: '', role: 'Viewer', password: '' });

  const login = async (u = username, p = password) => {
    setLoading(true);
    setErr('');
    setSuccessMsg('');
    try {
      const res = await apiFetch<{ access_token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: u, password: p }),
      });
      setStoredAuth(res.access_token, res.user);
      onAuthChange(res.user);
      setSuccessMsg(`Signed in as ${res.user.full_name} (${res.user.role}).`);
      if (onAfterLoginNavigate) {
        onAfterLoginNavigate(res.user.role);
      }
    } catch (e: unknown) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const loadAdminData = () => {
    if (user && ['Administrator', 'Hardware Design Engineer', 'Geophysical Analyst'].includes(user.role)) {
      apiFetch<any[]>('/api/audit-logs').then(setLogs).catch(() => {});
    } else {
      setLogs([]);
    }
    if (user?.role === 'Administrator') {
      apiFetch<any[]>('/api/users').then(setUsersList).catch(() => {});
    } else {
      setUsersList([]);
    }
  };

  useEffect(loadAdminData, [user]);

  const handleCreateUser = async () => {
    setErr('');
    setSuccessMsg('');
    try {
      await apiFetch('/api/users', { method: 'POST', body: JSON.stringify(newUser) });
      setSuccessMsg(`Created user @${newUser.username} (${newUser.role}).`);
      setNewUser({ username: '', email: '', full_name: '', role: 'Viewer', password: '' });
      loadAdminData();
    } catch (e: unknown) {
      setErr((e as Error).message);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-5 space-y-4 text-xs">
        <h2 className="text-lg font-display font-semibold text-cyan-300 flex items-center gap-2"><Shield className="w-5 h-5" /> Authentication, Role Permissions &amp; Audit Trail</h2>
        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 p-3 rounded-lg border border-emerald-700/50">
            <div>
              <div className="text-white font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {user.full_name} (@{user.username})
              </div>
              <div className="text-emerald-300 font-mono mt-0.5">Authenticated Role: {user.role}</div>
            </div>
            <button
              onClick={() => {
                setStoredAuth(null, null);
                onAuthChange(null);
                setSuccessMsg('');
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-red-300 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" className="bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-100" />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-100" />
              <button
                onClick={() => login()}
                disabled={loading}
                className="rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold p-2 inline-flex items-center justify-center gap-1.5"
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {loading ? 'Authenticating...' : 'Sign In'}
              </button>
            </div>
            {err && <div className="bg-red-950/60 border border-red-700/50 rounded-lg p-2.5 text-red-200 font-mono">{err}</div>}
            {successMsg && <div className="text-emerald-300 font-mono">{successMsg}</div>}
            <div className="pt-1 border-t border-slate-800">
              <div className="text-slate-400 mb-2">Quick Role Sign-In (authenticates via `/api/auth/login` against PostgreSQL seeded accounts):</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['admin', 'AbyssAdmin!2026', 'Administrator'],
                  ['hw_eng', 'AbyssHw!2026', 'Hardware Engineer'],
                  ['operator', 'AbyssOps!2026', 'Survey Operator'],
                  ['geophys', 'AbyssGeo!2026', 'Geophysical Analyst'],
                  ['viewer', 'AbyssView!2026', 'Viewer (Read-Only)'],
                ].map(([u, p, lbl]) => (
                  <button
                    key={u}
                    disabled={loading}
                    onClick={() => {
                      setUsername(u);
                      setPassword(p);
                      login(u, p);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-cyan-200 border border-slate-700"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Admin User Management */}
      {user?.role === 'Administrator' && (
        <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4 space-y-3 text-xs">
          <div className="text-cyan-300 font-semibold flex items-center gap-2"><UserPlus className="w-4 h-4" /> User Management (Administrator)</div>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
            <input value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} placeholder="username" className="bg-slate-950 border border-slate-700 rounded p-2" />
            <input value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} placeholder="email" className="bg-slate-950 border border-slate-700 rounded p-2" />
            <input value={newUser.full_name} onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })} placeholder="Full Name" className="bg-slate-950 border border-slate-700 rounded p-2" />
            <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className="bg-slate-950 border border-slate-700 rounded p-2">
              <option>Administrator</option>
              <option>Hardware Design Engineer</option>
              <option>Survey Operator</option>
              <option>Geophysical Analyst</option>
              <option>Viewer</option>
            </select>
            <div className="flex gap-1.5">
              <input type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} placeholder="password" className="w-full bg-slate-950 border border-slate-700 rounded p-2" />
              <button onClick={handleCreateUser} className="px-3 rounded bg-cyan-500 text-slate-950 font-semibold shrink-0">Add</button>
            </div>
          </div>
          {usersList.length > 0 && (
            <div className="flex flex-wrap gap-2 font-mono text-[11px]">
              {usersList.map((u) => (
                <span key={u.id} className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300">
                  @{u.username} • {u.role}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {logs.length > 0 && (
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-[11px] font-mono max-h-72 overflow-y-auto">
          <div className="text-cyan-300 font-semibold mb-2">System Audit Trail</div>
          {logs.map((l) => (
            <div key={l.id} className="py-1 border-b border-slate-800/60 flex justify-between gap-4">
              <span className="text-slate-300">[{l.role}] {l.username}: {l.action} ({l.resource})</span>
              <span className="text-slate-500">{l.details}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
