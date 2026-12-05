import React, { useEffect, useState } from 'react';
import {
  Cpu, Box, GitBranch, Cable, CircuitBoard, Activity, Sliders, Anchor,
  MapPin, Waves, Compass, Radio, Gem, Globe, Database, BatteryCharging,
  DollarSign, FileText, BookOpen, Settings, Menu, X, ShieldCheck, RefreshCw
} from 'lucide-react';
import { HARDWARE_COMPONENTS, HardwareComponentSpec, ENGINEERING_GLOSSARY } from './hardware/componentCatalog';
import { CircuitSchematicView } from './hardware/CircuitSchematicView';
import { WiringView, PinConnection } from './hardware/WiringView';
import { PcbDesignView } from './hardware/PcbDesignView';
import { HardwareStudioPage } from './pages/HardwareStudioPage';
import { ElectronicsBenchPage, SensorConfigPage } from './pages/ElectronicsBenchPage';
import { EmAnalysisPage, MagneticAnalysisPage, SignalProcessingPage, MineralAnalysisPage } from './pages/SimulationSuitePages';
import { DeploymentSimPage, MissionPlannerPage, SeafloorMappingPage, DataLoggerPage } from './pages/OperationsPages';
import { PowerPressurePage, CostEstimatorPage, ReportsPage, ResearchPage, SettingsAuthPage } from './pages/EngineeringReportsPages';
import { API_BASE, apiFetch, AuthUser, DEFAULT_HW_CONFIG, getStoredToken, getStoredUser, setStoredAuth, SharedHardwareConfig } from './services/api';

const NAV_ITEMS = [
  { id: 'studio', label: 'Hardware Design Studio', icon: Cpu, group: 'Hardware Engineering' },
  { id: 'assembly', label: '3D Sensor Assembly', icon: Box, group: 'Hardware Engineering' },
  { id: 'schematic', label: 'Circuit Schematic', icon: GitBranch, group: 'Hardware Engineering' },
  { id: 'wiring', label: 'Wiring & Pin Mapping', icon: Cable, group: 'Hardware Engineering' },
  { id: 'pcb', label: 'PCB Design', icon: CircuitBoard, group: 'Hardware Engineering' },
  { id: 'testbench', label: 'Electronics Test Bench', icon: Activity, group: 'Hardware Engineering' },
  { id: 'sensorconfig', label: 'Sensor Configuration', icon: Sliders, group: 'Hardware Engineering' },

  { id: 'command', label: 'Command Centre', icon: Globe, group: 'Simulation & Exploration' },
  { id: 'deployment', label: 'Deployment Simulator', icon: Anchor, group: 'Simulation & Exploration' },
  { id: 'missions', label: 'Mission Planner', icon: MapPin, group: 'Simulation & Exploration' },
  { id: 'em', label: 'EM Signal Analysis', icon: Waves, group: 'Simulation & Exploration' },
  { id: 'magnetic', label: 'Magnetic Analysis', icon: Compass, group: 'Simulation & Exploration' },
  { id: 'dsp', label: 'Signal Processing', icon: Radio, group: 'Simulation & Exploration' },
  { id: 'mineral', label: 'Mineral Target Analysis', icon: Gem, group: 'Simulation & Exploration' },
  { id: 'mapping', label: 'Seafloor Mapping', icon: Globe, group: 'Simulation & Exploration' },
  { id: 'logger', label: 'Data Logger', icon: Database, group: 'Simulation & Exploration' },

  { id: 'powerpressure', label: 'Power & Pressure', icon: BatteryCharging, group: 'Assessment & Docs' },
  { id: 'cost', label: 'Cost Estimator', icon: DollarSign, group: 'Assessment & Docs' },
  { id: 'reports', label: 'Reports', icon: FileText, group: 'Assessment & Docs' },
  { id: 'research', label: 'Research & Methodology', icon: BookOpen, group: 'Assessment & Docs' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'Assessment & Docs' },
];

type ApiState = 'Connecting' | 'Connected' | 'Offline' | 'Error';

export function App() {
  const [activeTab, setActiveTab] = useState<string>('studio');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedComp, setSelectedComp] = useState<HardwareComponentSpec>(HARDWARE_COMPONENTS[0]);
  const [connections, setConnections] = useState<PinConnection[]>([]);
  const [activeMissionId, setActiveMissionId] = useState<number>(1);
  const [user, setUser] = useState<AuthUser | null>(getStoredUser());
  const [hwConfig, setHwConfig] = useState<SharedHardwareConfig>(DEFAULT_HW_CONFIG);

  const [apiState, setApiState] = useState<ApiState>('Connecting');
  const [apiDiag, setApiDiag] = useState<{ db: string; latencyMs: number; detail: string; checkedAt: string }>({
    db: 'checking...',
    latencyMs: 0,
    detail: '',
    checkedAt: '',
  });
  const [showApiPopover, setShowApiPopover] = useState(false);
  const [showGlossary, setShowGlossary] = useState(false);
  const [glossaryQuery, setGlossaryQuery] = useState('');

  const checkApiHealth = async () => {
    setApiState('Connecting');
    const t0 = performance.now();
    try {
      const res = await fetch(`${API_BASE}/api/health`);
      const ms = Math.round(performance.now() - t0);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setApiState('Error');
        setApiDiag({
          db: data?.database?.status || 'error',
          latencyMs: ms,
          detail: data?.database?.detail || `HTTP ${res.status}`,
          checkedAt: new Date().toLocaleTimeString(),
        });
        return;
      }
      if (data.status === 'ok' && data.database?.status === 'connected') {
        setApiState('Connected');
      } else {
        setApiState('Error');
      }
      setApiDiag({
        db: data.database?.dialect || 'unknown',
        latencyMs: ms,
        detail: data.database?.detail || 'Healthy',
        checkedAt: new Date().toLocaleTimeString(),
      });
    } catch (e: unknown) {
      setApiState('Offline');
      setApiDiag({
        db: 'unreachable',
        latencyMs: Math.round(performance.now() - t0),
        detail: (e as Error).message || 'Network failure',
        checkedAt: new Date().toLocaleTimeString(),
      });
    }
  };

  useEffect(() => {
    checkApiHealth();
    // Validate persisted session on refresh
    if (getStoredToken()) {
      apiFetch<AuthUser>('/api/auth/me')
        .then((u) => {
          setUser(u);
          setStoredAuth(getStoredToken(), u);
        })
        .catch(() => {
          setUser(null);
          setStoredAuth(null, null);
        });
    }

    apiFetch<{ pin_connections: PinConnection[] }>('/api/hardware/summary')
      .then((hw) => setConnections(hw.pin_connections || []))
      .catch(() => {});

    apiFetch<SharedHardwareConfig>('/api/hardware/config')
      .then(setHwConfig)
      .catch(() => {});

    apiFetch<any[]>('/api/missions')
      .then((ms) => {
        if (ms.length > 0) setActiveMissionId(ms[0].id);
      })
      .catch(() => {});
  }, []);

  const groups = ['Hardware Engineering', 'Simulation & Exploration', 'Assessment & Docs'];

  const handleRoleLanding = (role: AuthUser['role']) => {
    if (role === 'Survey Operator') setActiveTab('deployment');
    else if (role === 'Geophysical Analyst') setActiveTab('em');
    else if (role === 'Hardware Design Engineer') setActiveTab('studio');
    else if (role === 'Administrator') setActiveTab('command');
    else setActiveTab('studio');
  };

  const renderPage = () => {
    switch (activeTab) {
      case 'command':
        return <HardwareStudioPage mode="command" selectedComp={selectedComp} onSelectComp={setSelectedComp} onNavigate={setActiveTab} onOpenGlossary={() => setShowGlossary(true)} />;
      case 'studio':
        return <HardwareStudioPage mode="studio" selectedComp={selectedComp} onSelectComp={setSelectedComp} onNavigate={setActiveTab} onOpenGlossary={() => setShowGlossary(true)} />;
      case 'assembly':
        return <HardwareStudioPage mode="assembly" selectedComp={selectedComp} onSelectComp={setSelectedComp} onNavigate={setActiveTab} onOpenGlossary={() => setShowGlossary(true)} />;
      case 'schematic':
        return (
          <CircuitSchematicView
            highlightedBomRef={selectedComp.bomRef}
            onSelectRef={(ref) => {
              const found = HARDWARE_COMPONENTS.find((c) => c.bomRef.includes(ref));
              if (found) setSelectedComp(found);
            }}
          />
        );
      case 'wiring':
        return <WiringView connections={connections} highlightedBomRef={selectedComp.bomRef} />;
      case 'pcb':
        return <PcbDesignView />;
      case 'testbench':
        return <ElectronicsBenchPage user={user} hwConfig={hwConfig} />;
      case 'sensorconfig':
        return <SensorConfigPage user={user} hwConfig={hwConfig} onConfigSaved={setHwConfig} />;
      case 'deployment':
        return <DeploymentSimPage hwConfig={hwConfig} />;
      case 'missions':
        return <MissionPlannerPage user={user} hwConfig={hwConfig} onMissionCreated={(id) => setActiveMissionId(id)} />;
      case 'em':
        return <EmAnalysisPage hwConfig={hwConfig} />;
      case 'magnetic':
        return <MagneticAnalysisPage hwConfig={hwConfig} />;
      case 'dsp':
        return <SignalProcessingPage hwConfig={hwConfig} />;
      case 'mineral':
        return <MineralAnalysisPage />;
      case 'mapping':
        return <SeafloorMappingPage missionId={activeMissionId} onChangeMission={setActiveMissionId} />;
      case 'logger':
        return <DataLoggerPage missionId={activeMissionId} onChangeMission={setActiveMissionId} />;
      case 'powerpressure':
        return <PowerPressurePage hwConfig={hwConfig} />;
      case 'cost':
        return <CostEstimatorPage />;
      case 'reports':
        return <ReportsPage missionId={activeMissionId} />;
      case 'research':
        return <ResearchPage />;
      case 'settings':
        return <SettingsAuthPage user={user} onAuthChange={setUser} onAfterLoginNavigate={handleRoleLanding} />;
      default:
        return <HardwareStudioPage mode="studio" selectedComp={selectedComp} onSelectComp={setSelectedComp} onNavigate={setActiveTab} onOpenGlossary={() => setShowGlossary(true)} />;
    }
  };

  const apiBadgeCls =
    apiState === 'Connected'
      ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300'
      : apiState === 'Connecting'
      ? 'bg-cyan-950/60 border-cyan-600/60 text-cyan-300'
      : apiState === 'Error'
      ? 'bg-amber-950/60 border-amber-600/60 text-amber-300'
      : 'bg-red-950/60 border-red-600/60 text-red-300';

  return (
    <div className="min-h-screen flex flex-col bg-[#030b17] text-slate-100">
      <header className="sticky top-0 z-40 h-14 border-b border-cyan-900/50 bg-[#041022]/95 backdrop-blur px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => setMobileMenu((v) => !v)} className="lg:hidden p-1.5 rounded bg-slate-900 text-cyan-300" aria-label="Toggle Navigation">
            {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center font-display font-bold text-slate-950 text-sm shadow shadow-cyan-500/30">
            AS
          </div>
          <div>
            <div className="font-display font-bold text-sm tracking-wide text-white flex items-center gap-2">
              ABYSS-SCAN
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/60">SIH26064</span>
            </div>
            <div className="text-[10px] text-slate-400 hidden sm:block">
              Intelligent Sensing. Deeper Exploration. Better Seafloor Insights.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono relative">
          <button
            onClick={() => setShowGlossary(true)}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
          >
            <BookOpen className="w-3 h-3 text-cyan-400" /> Glossary
          </button>

          <button
            onClick={() => setShowApiPopover((v) => !v)}
            title="Click to inspect backend & database connection diagnostics"
            className={`px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 ${apiBadgeCls}`}
          >
            <span className={`w-2 h-2 rounded-full ${apiState === 'Connected' ? 'bg-emerald-400' : apiState === 'Connecting' ? 'bg-cyan-400 animate-pulse' : apiState === 'Error' ? 'bg-amber-400' : 'bg-red-400'}`} />
            API: {apiState}
          </button>

          {showApiPopover && (
            <div className="absolute right-0 top-11 w-80 bg-slate-950 border border-cyan-700/70 rounded-xl p-3 shadow-2xl z-50 text-[11px] space-y-1.5">
              <div className="flex items-center justify-between font-semibold text-cyan-300">
                <span>Backend Connection Diagnostics</span>
                <button onClick={checkApiHealth} className="text-cyan-300 hover:text-white inline-flex items-center gap-1">
                  <RefreshCw className="w-3 h-3" /> Check
                </button>
              </div>
              <div><span className="text-slate-400">Status:</span> {apiState} ({apiDiag.latencyMs} ms)</div>
              <div><span className="text-slate-400">Endpoint:</span> {API_BASE || window.location.origin}/api</div>
              <div><span className="text-slate-400">Database:</span> {apiDiag.db}</div>
              <div><span className="text-slate-400">Detail:</span> {apiDiag.detail}</div>
              <div className="text-slate-500">Checked: {apiDiag.checkedAt}</div>
            </div>
          )}

          <button
            onClick={() => setActiveTab('settings')}
            className="px-2.5 py-1 rounded-full bg-slate-900 border border-cyan-800/60 text-cyan-200 inline-flex items-center gap-1 hover:border-cyan-400"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
            {user ? `${user.username} (${user.role.split(' ')[0]})` : 'Sign In'}
          </button>
        </div>
      </header>

      <div className="flex flex-1">
        <aside
          className={`${
            mobileMenu ? 'fixed inset-y-14 left-0 z-30 block w-64' : 'hidden'
          } lg:block lg:w-60 shrink-0 border-r border-cyan-900/40 bg-[#040e1d] p-3 overflow-y-auto`}
        >
          {groups.map((grp) => (
            <div key={grp} className="mb-4">
              <div className="px-2.5 mb-1.5 text-[10px] font-mono uppercase tracking-wider text-cyan-500/80">{grp}</div>
              <div className="space-y-0.5">
                {NAV_ITEMS.filter((n) => n.group === grp).map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenu(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs transition ${
                        active
                          ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 font-semibold'
                          : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        <main className="flex-1 p-4 md:p-6 overflow-x-hidden">{renderPage()}</main>
      </div>

      {/* Searchable Engineering Glossary Modal */}
      {showGlossary && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#061426] border border-cyan-700/60 rounded-2xl max-w-3xl w-full max-h-[82vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base text-cyan-300">ABYSS-SCAN Engineering Glossary</h3>
                <p className="text-xs text-slate-400">Plain-English explanations for every technical abbreviation used across the platform.</p>
              </div>
              <button onClick={() => setShowGlossary(false)} className="p-1.5 rounded-lg bg-slate-900 text-slate-300 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-slate-800">
              <input
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="Search terms (e.g. MCPWM, SPI, LNA, ADC, USBL)..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div className="p-4 overflow-y-auto space-y-2 text-xs">
              {ENGINEERING_GLOSSARY.filter(
                (g) =>
                  !glossaryQuery.trim() ||
                  g.term.toLowerCase().includes(glossaryQuery.toLowerCase()) ||
                  g.meaning.toLowerCase().includes(glossaryQuery.toLowerCase()) ||
                  g.explanation.toLowerCase().includes(glossaryQuery.toLowerCase()),
              ).map((g) => (
                <div key={g.term} className="p-3 rounded-lg bg-slate-950/80 border border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono font-bold">{g.term}</span>
                    <span className="font-semibold text-white">{g.meaning}</span>
                  </div>
                  <p className="text-slate-300 mt-1">{g.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
