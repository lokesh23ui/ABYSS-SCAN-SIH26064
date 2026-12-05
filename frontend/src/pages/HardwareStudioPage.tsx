import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Layers, Download, Zap, Cpu, ArrowRight, RotateCcw, Maximize2, ChevronDown, ChevronRight, BookOpen, FileCheck2 } from 'lucide-react';
import { SensorAssembly3D, ASSEMBLY_VIEW_MODES, AssemblyViewMode } from '../3d/SensorAssembly3D';
import { HARDWARE_COMPONENTS, AssemblyLayer, HardwareComponentSpec } from '../hardware/componentCatalog';
import { apiFetch, apiUrl } from '../services/api';

interface Props {
  selectedComp: HardwareComponentSpec;
  onSelectComp: (spec: HardwareComponentSpec) => void;
  onNavigate: (tab: string) => void;
  onOpenGlossary: () => void;
  mode?: 'command' | 'studio' | 'assembly';
}

interface FileStatusItem {
  filename: string;
  exists: boolean;
  size_bytes: number;
  status: 'Available' | 'Validated' | 'Needs Review' | 'Not Yet Generated';
  note: string;
  download_url: string;
}

const LAYER_LABELS: { key: AssemblyLayer; label: string }[] = [
  { key: 'mechanical', label: 'Housing & Frame' },
  { key: 'electronics', label: 'Electronics & PCB' },
  { key: 'sensing', label: 'Coils & Sensors' },
  { key: 'power', label: 'Battery Pack' },
];

export const HardwareStudioPage: React.FC<Props> = ({ selectedComp, onSelectComp, onNavigate, onOpenGlossary, mode = 'studio' }) => {
  const [viewMode, setViewMode] = useState<AssemblyViewMode>('Complete Assembly');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [housingTransparent, setHousingTransparent] = useState<boolean>(false);
  const [txPulsePreview, setTxPulsePreview] = useState<boolean>(false);
  const [fitSignal, setFitSignal] = useState<number>(0);
  const [resetCamSignal, setResetCamSignal] = useState<number>(0);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [filesStatus, setFilesStatus] = useState<FileStatusItem[]>([]);
  const [visibleLayers, setVisibleLayers] = useState<Record<AssemblyLayer, boolean>>({
    mechanical: true,
    sealing: true,
    electronics: true,
    sensing: true,
    power: true,
    connectors: true,
  });

  useEffect(() => {
    apiFetch<{ files: FileStatusItem[] }>('/api/hardware/files-status')
      .then((r) => setFilesStatus(r.files || []))
      .catch(() => {});
  }, []);

  const toggleLayer = (k: AssemblyLayer) => {
    setVisibleLayers((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const reassemble = () => {
    setViewMode('Complete Assembly');
    setHousingTransparent(false);
    setShowLabels(true);
    setTxPulsePreview(false);
    setVisibleLayers({ mechanical: true, sealing: true, electronics: true, sensing: true, power: true, connectors: true });
    setResetCamSignal((n) => n + 1);
  };

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#071a30] to-[#0a2540] border border-cyan-800/60 rounded-xl p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono text-[11px] border border-cyan-500/40">
              SIH26064 • VIRTUAL HARDWARE PROTOTYPE
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono text-[11px] border border-amber-500/30">
              CONCEPTUAL MODEL (NOT PHYSICALLY TESTED)
            </span>
          </div>
          <h1 className="text-xl font-display font-bold text-white mt-1">
            {mode === 'command'
              ? 'ABYSS-SCAN Command Centre & Virtual Sensor Prototype'
              : mode === 'assembly'
              ? '3D Mechanical & Electronic Sensor Assembly'
              : 'Hardware Design Studio — Underwater Metal Detection Sensor'}
          </h1>
          <p className="text-xs text-slate-300">
            Rotate, zoom, explode, or cut open the 3D prototype. Click any numbered marker or component to read its plain-English role or expand datasheet specs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={onOpenGlossary}
            className="px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-cyan-700/60 text-xs text-cyan-200 inline-flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" /> Engineering Glossary
          </button>
          <a
            href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN_Assembly.FCStd')}
            download="ABYSS_SCAN_Assembly.FCStd"
            className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-cyan-800/50 text-xs text-cyan-200 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> FreeCAD (.FCStd)
          </a>
          <a
            href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN_Assembly.step')}
            download="ABYSS_SCAN_Assembly.step"
            className="px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-cyan-800/50 text-xs text-cyan-200 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> STEP
          </a>
          <a
            href={apiUrl('/api/reports/engineering-package.zip')}
            download="ABYSS_SCAN_SIH26064_Engineering_Package.zip"
            className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-xs text-slate-950 font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Full Engineering ZIP
          </a>
        </div>
      </div>

      {/* View Modes & Camera Controls */}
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
            {showLabels ? 'Hide Labels' : 'Show Labels'}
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
            onClick={() => setFitSignal((n) => n + 1)}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-700 bg-slate-900 text-slate-300 hover:text-white inline-flex items-center gap-1"
          >
            <Maximize2 className="w-3.5 h-3.5" /> Fit Model
          </button>
          <button
            onClick={() => setResetCamSignal((n) => n + 1)}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-700 bg-slate-900 text-slate-300 hover:text-white inline-flex items-center gap-1"
          >
            Reset Camera
          </button>
          <button
            onClick={reassemble}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-emerald-700/60 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/50 inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reassemble
          </button>
        </div>
      </div>

      {/* Main 3D Viewport + Two-Level Component Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 flex flex-col gap-3">
          <div className="h-[580px]">
            <SensorAssembly3D
              selectedId={selectedComp.id}
              onSelectComponent={onSelectComp}
              viewMode={viewMode}
              showLabels={showLabels}
              housingTransparent={housingTransparent}
              visibleLayers={visibleLayers}
              txPulsePreview={txPulsePreview}
              fitSignal={fitSignal}
              resetCamSignal={resetCamSignal}
            />
          </div>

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
              Drag: Rotate • Scroll: Zoom • Right-Drag: Pan • Click marker or part
            </div>
          </div>
        </div>

        {/* Two-Level Component Inspector */}
        <div className="xl:col-span-4 bg-slate-900/80 border border-cyan-900/50 rounded-xl p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono text-xs border border-cyan-700/60">
                #{selectedComp.markerNum} • {selectedComp.bomRef}
              </span>
              <span className="text-[11px] font-mono text-slate-400">{selectedComp.dimensionsMm}</span>
            </div>

            <div>
              <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
                {selectedComp.simpleTitle}
              </h2>
            </div>

            {/* LEVEL 1: Simple Plain-English Explanation (Visible by Default) */}
            <div className="bg-cyan-950/30 border border-cyan-800/50 rounded-lg p-3 space-y-2 text-xs">
              <p className="text-slate-100 leading-relaxed">{selectedComp.simpleExplanation}</p>
              <div className="pt-1 border-t border-cyan-900/50 space-y-1 text-[11px]">
                <div><span className="text-cyan-300 font-semibold">Purpose:</span> <span className="text-slate-300">{selectedComp.purposePlain}</span></div>
                <div><span className="text-cyan-300 font-semibold">Location:</span> <span className="text-slate-300">{selectedComp.locationInAssembly}</span></div>
                <div><span className="text-cyan-300 font-semibold">Power Need:</span> <span className="text-slate-300">{selectedComp.powerSimple}</span></div>
                <div><span className="text-cyan-300 font-semibold">Connections:</span> <span className="text-slate-300">{selectedComp.connectionsPlain}</span></div>
              </div>
            </div>

            {/* LEVEL 2: Expandable Advanced Engineering Details */}
            <div className="border border-slate-800 rounded-lg bg-slate-950/70 overflow-hidden">
              <button
                onClick={() => setShowAdvanced((v) => !v)}
                className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-cyan-300 hover:bg-slate-900/80"
              >
                <span>Advanced Engineering Details</span>
                {showAdvanced ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
              {showAdvanced && (
                <div className="p-3 pt-1 border-t border-slate-800 space-y-2 text-[11px] font-mono">
                  <div><span className="text-slate-400">Model / Part:</span> <span className="text-cyan-300">{selectedComp.partNumber}</span></div>
                  <div><span className="text-slate-400">Schematic Ref:</span> <span className="text-slate-200">{selectedComp.schematicRef}</span></div>
                  <div><span className="text-slate-400">Power Rail:</span> <span className="text-rose-300">{selectedComp.powerRail}</span></div>
                  <div><span className="text-slate-400">Protocol / Bus:</span> <span className="text-emerald-300">{selectedComp.commBus}</span></div>
                  <div className="pt-1 text-cyan-300 font-sans font-semibold">Datasheet Specifications:</div>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-300 font-sans">
                    {selectedComp.specs.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                  <div className="pt-1 text-cyan-300 font-sans font-semibold">Pin Assignments:</div>
                  {selectedComp.pinAssignments.map((p, i) => <div key={i} className="text-slate-300">• {p}</div>)}
                  <div className="pt-1 text-amber-300/90 font-sans">Note: {selectedComp.engineeringNotes}</div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-[11px] text-slate-400 font-medium">Trace in Linked Engineering Views:</div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => onNavigate('schematic')} className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-200 flex items-center justify-between">
                Circuit Schematic <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => onNavigate('wiring')} className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-200 flex items-center justify-between">
                Wiring &amp; Pins <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => onNavigate('pcb')} className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-200 flex items-center justify-between">
                PCB Layout <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => onNavigate('testbench')} className="px-2.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs text-slate-950 font-semibold flex items-center justify-between">
                Run Test Bench <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Separate Component Directory List */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3">
        <div className="text-xs text-slate-300 font-medium mb-2">Component Directory ({HARDWARE_COMPONENTS.length} Assemblies):</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2">
          {HARDWARE_COMPONENTS.map((c) => (
            <button
              key={c.id}
              onClick={() => onSelectComp(c)}
              className={`px-2.5 py-2 rounded-lg text-left text-xs border transition flex items-center gap-2 ${
                selectedComp.id === c.id
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-semibold'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-cyan-700'
              }`}
            >
              <span className={`w-5 h-5 rounded-full text-[10px] font-mono font-bold flex items-center justify-center shrink-0 ${
                selectedComp.id === c.id ? 'bg-slate-950 text-cyan-300' : 'bg-cyan-950 text-cyan-300'
              }`}>
                {c.markerNum}
              </span>
              <span className="truncate">{c.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Hardware File Inventory & Validation Status */}
      {filesStatus.length > 0 && (
        <div className="bg-slate-900/60 border border-cyan-900/40 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 mb-2">
            <FileCheck2 className="w-4 h-4" /> Engineering Design Files &amp; Validation Status
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-2 text-[11px]">
            {filesStatus.map((f) => (
              <a
                key={f.filename}
                href={apiUrl(f.download_url)}
                download={f.filename}
                className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 hover:border-cyan-600 transition flex flex-col justify-between gap-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-slate-100 truncate">{f.filename}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono shrink-0 ${
                    f.status === 'Validated' ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/50'
                      : f.status === 'Needs Review' ? 'bg-amber-950 text-amber-300 border border-amber-700/50'
                      : 'bg-cyan-950 text-cyan-300 border border-cyan-700/50'
                  }`}>{f.status}</span>
                </div>
                <div className="text-slate-400 text-[10px] truncate">{(f.size_bytes / 1024).toFixed(1)} KB • {f.note}</div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
