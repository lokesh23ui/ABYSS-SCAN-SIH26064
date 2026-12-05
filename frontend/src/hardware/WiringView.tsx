import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { apiUrl } from '../services/api';

export interface PinConnection {
  id: string;
  view: string;
  src_comp: string;
  src_pin: string;
  dst_comp: string;
  dst_pin: string;
  signal: string;
  interface: string;
  color: string;
  voltage: string;
  direction: string;
}

const WIRING_VIEWS = [
  'Complete circuit',
  'ESP32-to-sensor wiring',
  'Electromagnetic transmitter',
  'Receiver amplifier',
  'Magnetometer',
  'Pressure and temperature sensors',
  'Data logging',
  'Power distribution',
  'External connectors',
];

const COLOR_HEX: Record<string, string> = {
  Red: '#ef4444',
  Black: '#475569',
  Yellow: '#eab308',
  Blue: '#3b82f6',
  Green: '#22c55e',
  Purple: '#a855f7',
  Orange: '#f97316',
};

interface Props {
  connections: PinConnection[];
  highlightedBomRef?: string;
}

export const WiringView: React.FC<Props> = ({ connections, highlightedBomRef }) => {
  const [activeView, setActiveView] = useState<string>('Complete circuit');
  const [query, setQuery] = useState<string>('');

  const filtered = useMemo(() => {
    return connections.filter((c) => {
      const matchView = activeView === 'Complete circuit' || c.view === activeView;
      const q = query.trim().toLowerCase();
      const matchQ =
        !q ||
        c.src_comp.toLowerCase().includes(q) ||
        c.dst_comp.toLowerCase().includes(q) ||
        c.signal.toLowerCase().includes(q) ||
        c.src_pin.toLowerCase().includes(q) ||
        c.dst_pin.toLowerCase().includes(q);
      return matchView && matchQ;
    });
  }, [connections, activeView, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-display font-semibold text-cyan-300">Complete Pin-to-Pin Wiring & Signal Map</h2>
          <p className="text-xs text-slate-400">
            Verified ESP32-S3-DevKitC-1 pinout (GPIO35-37 Octal PSRAM & GPIO19-20 USB strictly reserved). {connections.length} mapped conductors.
          </p>
        </div>
        <a
          href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN_Pin_Mapping.csv')}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-xs transition"
        >
          <Download className="w-4 h-4" /> Export Pin Mapping CSV
        </a>
      </div>

      {/* Wire color legend */}
      <div className="flex flex-wrap gap-3 bg-slate-900/50 border border-slate-800 rounded-xl p-3 text-xs">
        {Object.entries(COLOR_HEX).map(([name, hex]) => (
          <div key={name} className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full inline-block border border-white/20" style={{ backgroundColor: hex }} />
            <span className="text-slate-300 font-mono">{name}</span>
          </div>
        ))}
      </div>

      {/* View tabs & search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {WIRING_VIEWS.map((v) => (
            <button
              key={v}
              onClick={() => setActiveView(v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                activeView === v
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-cyan-700'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter pin, signal, IC..."
            className="pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-950/80 border border-cyan-900/50 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-slate-900/90 text-cyan-300 border-b border-slate-800">
            <tr>
              <th className="p-2.5">ID</th>
              <th className="p-2.5">Wire</th>
              <th className="p-2.5">Source Component</th>
              <th className="p-2.5">Src Pin</th>
              <th className="p-2.5">Destination Component</th>
              <th className="p-2.5">Dst Pin</th>
              <th className="p-2.5">Signal</th>
              <th className="p-2.5">Interface</th>
              <th className="p-2.5">Voltage</th>
              <th className="p-2.5">Dir</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filtered.map((c) => {
              const isHi =
                highlightedBomRef &&
                (c.src_comp.includes(highlightedBomRef) || c.dst_comp.includes(highlightedBomRef));
              return (
                <tr key={c.id} className={isHi ? 'bg-cyan-950/60' : 'hover:bg-slate-900/50'}>
                  <td className="p-2.5 text-slate-400">{c.id}</td>
                  <td className="p-2.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLOR_HEX[c.color] || '#94a3b8' }} />
                      {c.color}
                    </span>
                  </td>
                  <td className="p-2.5 text-slate-200">{c.src_comp}</td>
                  <td className="p-2.5 text-cyan-300">{c.src_pin}</td>
                  <td className="p-2.5 text-slate-200">{c.dst_comp}</td>
                  <td className="p-2.5 text-emerald-300">{c.dst_pin}</td>
                  <td className="p-2.5 font-semibold text-amber-300">{c.signal}</td>
                  <td className="p-2.5 text-slate-300">{c.interface}</td>
                  <td className="p-2.5 text-slate-300">{c.voltage}</td>
                  <td className="p-2.5 text-slate-400">{c.direction}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
