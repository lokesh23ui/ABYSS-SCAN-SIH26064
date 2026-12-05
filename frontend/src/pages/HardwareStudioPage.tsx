import React, { useState } from 'react';
import { Eye, EyeOff, Layers, Download, Zap, Cpu, ArrowRight, RotateCcw } from 'lucide-react';
import { SensorAssembly3D, ASSEMBLY_VIEW_MODES, AssemblyViewMode } from '../3d/SensorAssembly3D';
import { HARDWARE_COMPONENTS, AssemblyLayer, HardwareComponentSpec } from '../hardware/componentCatalog';
import { apiUrl } from '../services/api';

interface Props {
  selectedComp: HardwareComponentSpec;
  onSelectComp: (spec: HardwareComponentSpec) => void;
  onNavigate: (tab: string) => void;
  mode?: 'command' | 'studio' | 'assembly';
}

const LAYER_LABELS: { key: AssemblyLayer; label: string }[] = [
  { key: 'mechanical', label: 'Pressure Housing & Skid' },
  { key: 'electronics', label: 'PCB, ESP32 & AFE' },
  { key: 'sensing', label: 'Coils, Mag & Pressure' },
  { key: 'power', label: '4S2P LiFePO4 Battery' },
];

export const HardwareStudioPage: React.FC<Props> = ({ selectedComp, onSelectComp, onNavigate, mode = 'studio' }) => {
  const [viewMode, setViewMode] = useState<AssemblyViewMode>('Complete Assembly');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [housingTransparent, setHousingTransparent] = useState<boolean>(false);
  const [txPulsePreview, setTxPulsePreview] = useState<boolean>(false);
  const [visibleLayers, setVisibleLayers] = useState<Record<AssemblyLayer, boolean>>({
    mechanical: true,
    sealing: true,
    electronics: true,
    sensing: true,
    power: true,
    connectors: true,
  });

  const toggleLayer = (k: AssemblyLayer) => {
    setVisibleLayers((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const resetView = () => {
    setViewMode('Complete Assembly');
    setHousingTransparent(false);
    setShowLabels(true);
    setTxPulsePreview(false);
    setVisibleLayers({ mechanical: true, sealing: true, electronics: true, sensing: true, power: true, connectors: true });
  };

  return (
    <div className="space-y-4">
      {/* Top engineering banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#071a30] to-[#0a2540] border border-cyan-800/60 rounded-xl p-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono text-[11px] border border-cyan-500/40">
              SIH26064 • VIRTUAL HARDWARE PROTOTYPE
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono text-[11px] border border-amber-500/30">
              UNVALIDATED CONCEPTUAL DESIGN
            </span>
          </div>
          <h1 className="text-xl font-display font-bold text-white mt-1">
            {mode === 'command'
              ? 'ABYSS-SCAN Command Centre & Virtual Sensor Prototype'
              : mode === 'assembly'
              ? '3D Mechanical & Electronic Sensor Assembly'
              : 'Hardware Design Studio — Low-Cost Deployable Seafloor Sensor'}
          </h1>
          <p className="text-xs text-slate-300">
            Click any subsystem in the 3D assembly to inspect datasheet specs, pin assignments, and jump directly to schematic & wiring traces.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN_Assembly.FCStd')} className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-cyan-800/50 text-xs text-cyan-200 inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> FreeCAD (.FCStd)
          </a>
          <a href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN_Assembly.step')} className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-cyan-800/50 text-xs text-cyan-200 inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> STEP
          </a>
          <a href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN_Assembly.glb')} className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-cyan-800/50 text-xs text-cyan-200 inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> GLB
          </a>
          <a href={apiUrl('/api/reports/engineering-package.zip')} className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-xs text-slate-950 font-semibold inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> Full Engineering ZIP
          </a>
        </div>
      </div>

      {/* View Mode Selector Bar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-900/70 border border-slate-800 rounded-xl p-2">
        {ASSEMBLY_VIEW_MODES.map((m) => (
          <button
            key={m}
            onClick={() => setViewMode(m)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
              viewMode === m
                ? 'bg-cyan-500 text-slate-950 font-semibold shadow shadow-cyan-500/30'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {m}
          </button>
        ))}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setHousingTransparent((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs border inline-flex items-center gap-1 ${
              housingTransparent ? 'bg-cyan-950 border-cyan-400 text-cyan-300' : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            {housingTransparent ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            X-Ray Housing
          </button>
          <button
            onClick={() => setShowLabels((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs border ${
              showLabels ? 'bg-cyan-950 border-cyan-400 text-cyan-300' : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            Labels
          </button>
          <button
            onClick={() => setTxPulsePreview((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs border inline-flex items-center gap-1 ${
              txPulsePreview ? 'bg-orange-950/60 border-orange-400 text-orange-300' : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            <Zap className="w-3.5 h-3.5" /> TX Field
          </button>
          <button
            onClick={resetView}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-700 bg-slate-900 text-slate-300 hover:text-white inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reassemble
          </button>
        </div>
      </div>

      {/* Main 3D Viewport + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 flex flex-col gap-3">
          <div className="h-[540px]">
            <SensorAssembly3D
              selectedId={selectedComp.id}
              onSelectComponent={onSelectComp}
              viewMode={viewMode}
              showLabels={showLabels}
              housingTransparent={housingTransparent}
              visibleLayers={visibleLayers}
              txPulsePreview={txPulsePreview}
            />
          </div>

          {/* Layer toggles & quick component pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/60 border border-slate-800 rounded-xl p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-cyan-400" /> Layers:
              </span>
              {LAYER_LABELS.map((l) => (
                <button
                  key={l.key}
                  onClick={() => toggleLayer(l.key)}
                  className={`px-2 py-1 rounded text-[11px] border transition ${
                    visibleLayers[l.key]
                      ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-500 line-through'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              Drag: Rotate | Scroll: Zoom | Right-Drag: Pan | Click: Inspect
            </div>
          </div>
        </div>

        {/* Component Engineering Inspector */}
        <div className="xl:col-span-4 bg-slate-900/80 border border-cyan-900/50 rounded-xl p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono text-xs border border-cyan-700/60">
                {selectedComp.bomRef} • {selectedComp.layer.toUpperCase()}
              </span>
              <span className="text-[11px] font-mono text-slate-400">{selectedComp.dimensionsMm}</span>
            </div>

            <div>
              <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
                {selectedComp.label}
              </h2>
              <div className="text-xs font-mono text-cyan-400 mt-0.5">{selectedComp.partNumber}</div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{selectedComp.functionSummary}</p>

            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-1.5 text-xs">
              <div className="text-cyan-300 font-semibold">Datasheet Specifications</div>
              <ul className="list-disc list-inside space-y-1 text-slate-300 text-[11px]">
                {selectedComp.specs.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-1.5 text-[11px] font-mono">
              <div><span className="text-slate-400">Power:</span> <span className="text-rose-300">{selectedComp.powerRail}</span></div>
              <div><span className="text-slate-400">Bus:</span> <span className="text-emerald-300">{selectedComp.commBus}</span></div>
              <div className="pt-1 border-t border-slate-800 text-cyan-300">Pin Assignments:</div>
              {selectedComp.pinAssignments.map((p, i) => (
                <div key={i} className="text-slate-300">• {p}</div>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-[11px] text-slate-400 font-medium">Jump to Linked Engineering View:</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onNavigate('schematic')}
                className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-200 flex items-center justify-between"
              >
                Circuit Schematic <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onNavigate('wiring')}
                className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-200 flex items-center justify-between"
              >
                Wiring & Pins <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onNavigate('pcb')}
                className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-200 flex items-center justify-between"
              >
                PCB Layout <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onNavigate('testbench')}
                className="px-2.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs text-slate-950 font-semibold flex items-center justify-between"
              >
                Run Test Bench <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Component Quick Selector Strip */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3">
        <div className="text-xs text-slate-400 mb-2">Direct Component Selection ({HARDWARE_COMPONENTS.length} major virtual hardware assemblies):</div>
        <div className="flex flex-wrap gap-1.5">
          {HARDWARE_COMPONENTS.map((c) => (
            <button
              key={c.id}
              onClick={() => onSelectComp(c)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition ${
                selectedComp.id === c.id
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-semibold'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-cyan-700'
              }`}
            >
              {c.bomRef}: {c.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
