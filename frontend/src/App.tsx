import React, { useEffect, useState } from 'react';
import {
  Cpu, Box, GitBranch, Cable, CircuitBoard, Activity, Sliders, Anchor,
  MapPin, Waves, Compass, Radio, Gem, Globe, Database, BatteryCharging,
  DollarSign, FileText, BookOpen, Settings, Menu, X, ShieldCheck
} from 'lucide-react';
import { HARDWARE_COMPONENTS, HardwareComponentSpec } from './hardware/componentCatalog';
import { CircuitSchematicView } from './hardware/CircuitSchematicView';
import { WiringView, PinConnection } from './hardware/WiringView';
import { PcbDesignView } from './hardware/PcbDesignView';
import { HardwareStudioPage } from './pages/HardwareStudioPage';
import { ElectronicsBenchPage, SensorConfigPage } from './pages/ElectronicsBenchPage';
import { EmAnalysisPage, MagneticAnalysisPage, SignalProcessingPage, MineralAnalysisPage } from './pages/SimulationSuitePages';
import { DeploymentSimPage, MissionPlannerPage, SeafloorMappingPage, DataLoggerPage } from './pages/OperationsPages';
import { PowerPressurePage, CostEstimatorPage, ReportsPage, ResearchPage, SettingsAuthPage } from './pages/EngineeringReportsPages';
import { apiFetch, AuthUser, getStoredUser } from './services/api';

const NAV_ITEMS = [
  { id: 'studio', label: 'Hardware Design Studio', icon: Cpu, group: 'Hardware Engineering' },
  { id: 'command', label: 'Command Centre', icon: Globe, group: 'Hardware Engineering' },
  { id: 'assembly', label: '3D Sensor Assembly', icon: Box, group: 'Hardware Engineering' },
  { id: 'schematic', label: 'Circuit Schematic', icon: GitBranch, group: 'Hardware Engineering' },
  { id: 'wiring', label: 'Wiring & Pin Mapping', icon: Cable, group: 'Hardware Engineering' },
  { id: 'pcb', label: 'PCB Design', icon: CircuitBoard, group: 'Hardware Engineering' },
  { id: 'testbench', label: 'Electronics Test Bench', icon: Activity, group: 'Hardware Engineering' },
  { id: 'sensorconfig', label: 'Sensor Configuration', icon: Sliders, group: 'Hardware Engineering' },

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

export function App() {
  const [activeTab, setActiveTab] = useState<string>('studio');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedComp, setSelectedComp] = useState<HardwareComponentSpec>(HARDWARE_COMPONENTS[0]);
  const [connections, setConnections] = useState<PinConnection[]>([]);
  const [activeMissionId, setActiveMissionId] = useState<number>(1);
  const [user, setUser] = useState<AuthUser | null>(getStoredUser());
  const [apiStatus, setApiStatus] = useState<'connecting' | 'online' | 'offline'>('connecting');
  const [dbDialect, setDbDialect] = useState<string>('');

  useEffect(() => {
    apiFetch<{ status: string; database: { dialect: string } }>('/api/health')
      .then((h) => {
        setApiStatus('online');
        setDbDialect(h.database?.dialect || 'connected');
      })
      .catch(() => setApiStatus('offline'));

    apiFetch<{ pin_connections: PinConnection[] }>('/api/hardware/summary')
      .then((hw) => setConnections(hw.pin_connections || []))
      .catch(() => {});

    apiFetch<any[]>('/api/missions')
      .then((ms) => {
        if (ms.length > 0) setActiveMissionId(ms[0].id);
      })
      .catch(() => {});
  }, []);

  const groups = ['Hardware Engineering', 'Simulation & Exploration', 'Assessment & Docs'];

  const renderPage = () => {
    switch (activeTab) {
      case 'command':
        return <HardwareStudioPage mode="command" selectedComp={selectedComp} onSelectComp={setSelectedComp} onNavigate={setActiveTab} />;
      case 'studio':
        return <HardwareStudioPage mode="studio" selectedComp={selectedComp} onSelectComp={setSelectedComp} onNavigate={setActiveTab} />;
      case 'assembly':
        return <HardwareStudioPage mode="assembly" selectedComp={selectedComp} onSelectComp={setSelectedComp} onNavigate={setActiveTab} />;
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
        return <ElectronicsBenchPage user={user} />;
      case 'sensorconfig':
        return <SensorConfigPage user={user} />;
      case 'deployment':
        return <DeploymentSimPage />;
      case 'missions':
        return (
          <MissionPlannerPage
            user={user}
            onMissionCreated={(id) => {
              setActiveMissionId(id);
            }}
          />
        );
      case 'em':
        return <EmAnalysisPage />;
      case 'magnetic':
        return <MagneticAnalysisPage />;
      case 'dsp':
        return <SignalProcessingPage />;
      case 'mineral':
        return <MineralAnalysisPage />;
      case 'mapping':
        return <SeafloorMappingPage missionId={activeMissionId} onChangeMission={setActiveMissionId} />;
      case 'logger':
        return <DataLoggerPage missionId={activeMissionId} onChangeMission={setActiveMissionId} />;
      case 'powerpressure':
        return <PowerPressurePage />;
      case 'cost':
        return <CostEstimatorPage />;
      case 'reports':
        return <ReportsPage missionId={activeMissionId} />;
      case 'research':
        return <ResearchPage />;
      case 'settings':
        return <SettingsAuthPage user={user} onAuthChange={setUser} />;
      default:
        return <HardwareStudioPage mode="studio" selectedComp={selectedComp} onSelectComp={setSelectedComp} onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#030b17] text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-40 h-14 border-b border-cyan-900/50 bg-[#041022]/95 backdrop-blur px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => setMobileMenu((v) => !v)} className="lg:hidden p-1.5 rounded bg-slate-900 text-cyan-300">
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

        <div className="flex items-center gap-2.5 text-[11px] font-mono">
          <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-700/40 text-amber-200">
            Synthetic / Modelled Telemetry
          </span>
          <span
            className={`px-2.5 py-1 rounded-full border ${
              apiStatus === 'online'
                ? 'bg-emerald-950/50 border-emerald-700/50 text-emerald-300'
                : 'bg-red-950/50 border-red-700/50 text-red-300'
            }`}
          >
            API: {apiStatus.toUpperCase()} {dbDialect ? `(${dbDialect})` : ''}
          </span>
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
        {/* Sidebar Navigation (21 modules) */}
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

        {/* Main Workspace */}
        <main className="flex-1 p-4 md:p-6 overflow-x-hidden">{renderPage()}</main>
      </div>
    </div>
  );
}

export default App;
