import React, { useEffect, useState } from 'react';
import { Download, Layers, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { apiFetch, apiUrl } from '../services/api';

interface KicadInfo {
  verification: {
    tool: string;
    kicad_cli_installed: boolean;
    limitation_note: string;
    erc: { component_count: number; total_pins: number; mapped_pins: number; unmapped_pins: string[]; status: string };
    drc: { board_dimensions_mm: string; footprint_count: number; pad_count: number; routed_copper_segments: number; vias: number; copper_zones: string[]; status: string };
  };
  sch_size_bytes: number;
  pcb_size_bytes: number;
}

const PCB_MODULES = [
  { ref: 'J_BAT', x: 10, y: 14, w: 12, h: 10, color: '#ef4444', label: 'J_BAT' },
  { ref: 'U15', x: 24, y: 14, w: 8, h: 6, color: '#ef4444', label: 'INA226' },
  { ref: 'U13', x: 24, y: 30, w: 9, h: 7, color: '#ef4444', label: 'TPS563200' },
  { ref: 'U14', x: 24, y: 48, w: 10, h: 10, color: '#eab308', label: 'TPS7A4700' },
  { ref: 'J_SD', x: 12, y: 36, w: 10, h: 14, color: '#3b82f6', label: 'MicroSD' },
  { ref: 'J_UMB', x: 10, y: 72, w: 16, h: 12, color: '#22c55e', label: 'SubConn6P' },
  { ref: 'U16', x: 30, y: 72, w: 9, h: 8, color: '#22c55e', label: 'MAX3485' },
  { ref: 'U1', x: 48, y: 32, w: 28, h: 36, color: '#10b981', label: 'ESP32-S3-DevKitC' },
  { ref: 'U9', x: 50, y: 76, w: 12, h: 10, color: '#a855f7', label: 'RM3100' },
  { ref: 'U10', x: 66, y: 76, w: 10, h: 8, color: '#06b6d4', label: 'Keller7LD' },
  { ref: 'U12', x: 82, y: 76, w: 10, h: 9, color: '#3b82f6', label: 'DS3231' },
  { ref: 'U2', x: 82, y: 14, w: 10, h: 8, color: '#a855f7', label: 'TC4427' },
  { ref: 'Q1', x: 96, y: 12, w: 10, h: 12, color: '#f97316', label: 'Q1 IRLZ44' },
  { ref: 'Q2', x: 96, y: 27, w: 10, h: 12, color: '#f97316', label: 'Q2 IRLZ44' },
  { ref: 'J_TX', x: 108, y: 42, w: 9, h: 14, color: '#f97316', label: 'J_TX' },
  { ref: 'U4', x: 88, y: 58, w: 8, h: 7, color: '#a855f7', label: 'TS5A3159' },
  { ref: 'U5', x: 98, y: 56, w: 9, h: 9, color: '#eab308', label: 'INA826' },
  { ref: 'U6', x: 98, y: 70, w: 9, h: 9, color: '#eab308', label: 'OPA2376' },
  { ref: 'U7', x: 109, y: 64, w: 9, h: 16, color: '#22c55e', label: 'ADS1256' },
];

export const PcbDesignView: React.FC = () => {
  const [info, setInfo] = useState<KicadInfo | null>(null);
  const [layer, setLayer] = useState<'ALL' | 'F.Cu' | 'In1.Cu' | 'B.Cu'>('ALL');
  const [tilt3d, setTilt3d] = useState(false);

  useEffect(() => {
    apiFetch<KicadInfo>('/api/hardware/kicad').then(setInfo).catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-display font-semibold text-cyan-300">4-Layer Mixed-Signal PCB Design (KiCad 8 Project)</h2>
          <p className="text-xs text-slate-400">
            120.0 x 95.0 mm FR4 TG150 | Stackup: F.Cu (Signal) / In1.Cu (Solid GND) / In2.Cu (3V3_DIG) / B.Cu (I2C & Analog Guard)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN.kicad_pro')} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-200 inline-flex items-center gap-1.5 border border-cyan-800/50">
            <Download className="w-3.5 h-3.5" /> .kicad_pro
          </a>
          <a href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN.kicad_sch')} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-200 inline-flex items-center gap-1.5 border border-cyan-800/50">
            <Download className="w-3.5 h-3.5" /> .kicad_sch
          </a>
          <a href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN.kicad_pcb')} className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs text-slate-950 font-semibold inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> .kicad_pcb
          </a>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <Layers className="w-4 h-4 text-cyan-400" />
        {(['ALL', 'F.Cu', 'In1.Cu', 'B.Cu'] as const).map((l) => (
          <button
            key={l}
            onClick={() => setLayer(l)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono ${
              layer === l ? 'bg-cyan-500 text-slate-950 font-semibold' : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            {l}
          </button>
        ))}
        <button
          onClick={() => setTilt3d((v) => !v)}
          className={`ml-auto px-3 py-1.5 rounded-lg text-xs font-medium border ${
            tilt3d ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300' : 'bg-slate-900 border-slate-700 text-slate-300'
          }`}
        >
          {tilt3d ? '3D Perspective Active' : 'Switch to 3D PCB View'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-[#040d1a] border border-cyan-900/60 rounded-xl p-6 flex items-center justify-center overflow-hidden">
          <div
            style={{
              transform: tilt3d ? 'perspective(900px) rotateX(34deg) rotateZ(-14deg)' : 'none',
              transition: 'transform 0.45s ease',
            }}
            className="w-full max-w-[680px]"
          >
            <svg viewBox="0 0 120 95" className="w-full h-auto rounded border-2 border-amber-400/70 bg-[#052e16] shadow-2xl">
              {/* In1.Cu GND pour */}
              {(layer === 'ALL' || layer === 'In1.Cu') && (
                <rect x="2" y="2" width="116" height="91" fill="#064e3b" fillOpacity="0.45" />
              )}
              {/* 4x M3 Mounting holes */}
              {[
                [5, 5],
                [115, 5],
                [5, 90],
                [115, 90],
              ].map(([mx, my], idx) => (
                <g key={idx}>
                  <circle cx={mx} cy={my} r="2.2" fill="#eab308" />
                  <circle cx={mx} cy={my} r="1.4" fill="#040d1a" />
                </g>
              ))}
              {/* Traces */}
              {(layer === 'ALL' || layer === 'F.Cu') && (
                <g stroke="#ef4444" strokeWidth="0.45" fill="none" opacity="0.85">
                  <path d="M 16 19 L 24 17 L 24 33 L 24 53" />
                  <path d="M 62 38 L 82 18 L 100 18 L 112 48" stroke="#f97316" strokeWidth="0.7" />
                  <path d="M 62 56 L 88 61 L 102 61 L 102 74 L 113 72" stroke="#eab308" />
                </g>
              )}
              {(layer === 'ALL' || layer === 'B.Cu') && (
                <g stroke="#38bdf8" strokeWidth="0.35" fill="none" strokeDasharray="1.5,0.6" opacity="0.85">
                  <path d="M 56 68 L 56 80 L 70 80 L 86 80" />
                  <path d="M 18 42 L 48 42" />
                  <path d="M 18 78 L 48 64" />
                </g>
              )}
              {/* Footprints */}
              {PCB_MODULES.map((m) => (
                <g key={m.ref}>
                  <rect x={m.x} y={m.y} width={m.w} height={m.h} rx="0.8" fill="#0f172a" stroke={m.color} strokeWidth="0.5" />
                  <text x={m.x + m.w / 2} y={m.y + m.h / 2 + 1} fill="#e2e8f0" fontSize="2.3" textAnchor="middle" fontFamily="monospace">
                    {m.label}
                  </text>
                </g>
              ))}
              <text x="60" y="92" fill="#f8fafc" fontSize="2.8" textAnchor="middle" fontFamily="monospace">
                ABYSS-SCAN REV1.0 | 120 x 95 mm | 4-LAYER FR4
              </text>
            </svg>
          </div>
        </div>

        {/* ERC / DRC Verification Panel */}
        <div className="bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-cyan-300 font-semibold text-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Automated Structural Verification
          </div>
          {info ? (
            <>
              <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-1.5 font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-400">ERC Status:</span>
                  <span className="text-emerald-400 font-semibold">{info.verification.erc.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Symbols / Pins:</span>
                  <span>{info.verification.erc.component_count} / {info.verification.erc.mapped_pins} mapped</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Unmapped Pins:</span>
                  <span>{info.verification.erc.unmapped_pins.length}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-800">
                  <span className="text-slate-400">DRC Status:</span>
                  <span className="text-emerald-400 font-semibold">{info.verification.drc.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Footprints / Pads:</span>
                  <span>{info.verification.drc.footprint_count} / {info.verification.drc.pad_count}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Routed Segments:</span>
                  <span>{info.verification.drc.routed_copper_segments} ({info.verification.drc.vias} vias)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Copper Zones:</span>
                  <span>{info.verification.drc.copper_zones.join(', ')}</span>
                </div>
              </div>
              <div className="bg-amber-950/40 border border-amber-700/50 rounded-lg p-3 text-[11px] text-amber-200 flex gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                <span>{info.verification.limitation_note}</span>
              </div>
            </>
          ) : (
            <p className="text-slate-400">Loading verification report...</p>
          )}
        </div>
      </div>
    </div>
  );
};
