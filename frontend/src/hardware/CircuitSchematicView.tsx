import React from 'react';
import { Download } from 'lucide-react';
import { apiUrl } from '../services/api';

interface Props {
  highlightedBomRef?: string;
  onSelectRef?: (ref: string) => void;
}

const BLOCKS = [
  { id: 'BT1', x: 25, y: 30, w: 155, h: 70, title: 'BT1: 4S2P LiFePO4', sub: '12.8V 6.0Ah + BMS + F1 10A', color: '#3b82f6' },
  { id: 'U15', x: 215, y: 30, w: 145, h: 70, title: 'U15: INA226', sub: 'I2C 0x44 Power Monitor', color: '#ef4444' },
  { id: 'U13', x: 395, y: 20, w: 155, h: 48, title: 'U13: TPS563200', sub: '12V -> 3V3_DIG (3A Buck)', color: '#ef4444' },
  { id: 'U14', x: 395, y: 80, w: 155, h: 48, title: 'U14: TPS7A4700', sub: '6.5V -> 5V_ANA (4uVrms LDO)', color: '#ef4444' },
  { id: 'U1', x: 340, y: 165, w: 220, h: 210, title: 'U1: ESP32-S3-DevKitC-1', sub: 'N8R8 Dual-Core LX7 240MHz', color: '#10b981' },
  { id: 'U2', x: 625, y: 40, w: 145, h: 68, title: 'U2: TC4427AEPA', sub: 'Dual 1.5A MOSFET Driver', color: '#a855f7' },
  { id: 'Q1', x: 810, y: 30, w: 150, h: 85, title: 'Q1/Q2: 2x IRLZ44N', sub: 'Push-Pull + MBR360 + 0.1R', color: '#f97316' },
  { id: 'L_TX', x: 810, y: 145, w: 150, h: 65, title: 'L_TX: TX Coil', sub: '160mm 120T (4.8mH, 2.6R)', color: '#f97316' },
  { id: 'U3', x: 625, y: 145, w: 145, h: 65, title: 'U3: INA180A1', sub: '20V/V TX Shunt Sense', color: '#eab308' },
  { id: 'L_RX', x: 810, y: 255, w: 150, h: 65, title: 'L_RX: RX Coil', sub: '110mm 280T (18.5mH, 14.2R)', color: '#eab308' },
  { id: 'U4', x: 625, y: 255, w: 145, h: 65, title: 'U4: TS5A3159 + BAV99', sub: '80us Blanking Switch', color: '#a855f7' },
  { id: 'U5', x: 625, y: 345, w: 145, h: 65, title: 'U5/U6: INA826 + OPA2376', sub: '40dB LNA + BPF + 20dB', color: '#eab308' },
  { id: 'U7', x: 810, y: 345, w: 150, h: 75, title: 'U7: ADS1256 + U8 REF3025', sub: '24-bit 30kSPS SPI2 ADC', color: '#22c55e' },
  { id: 'U9', x: 40, y: 170, w: 190, h: 58, title: 'U9: RM3100 Magnetometer', sub: '3-Axis +/-800uT I2C 0x20', color: '#22c55e' },
  { id: 'U10', x: 40, y: 245, w: 190, h: 58, title: 'U10/U11: Keller 7LD + DS18B20', sub: '0-100 bar I2C 0x40 + 1-Wire', color: '#06b6d4' },
  { id: 'J_SD', x: 40, y: 320, w: 190, h: 58, title: 'J_SD + U12: MicroSD + DS3231', sub: 'SPI3 Logger + TCXO RTC 0x68', color: '#3b82f6' },
  { id: 'U16', x: 40, y: 395, w: 190, h: 58, title: 'U16 + J_UMB: MAX3485 + SubConn', sub: 'RS-485 6-Pin Wet-Mate', color: '#22c55e' },
];

export const CircuitSchematicView: React.FC<Props> = ({ highlightedBomRef, onSelectRef }) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 border border-cyan-900/50 rounded-xl p-4">
        <div>
          <h2 className="text-lg font-display font-semibold text-cyan-300">Complete Electrical Circuit Schematic (Rev 1.0-Virtual)</h2>
          <p className="text-xs text-slate-400">
            Color-coded signal paths following component datasheets. Click any block to highlight; download editable KiCad `.kicad_sch`.
          </p>
        </div>
        <a
          href={apiUrl('/api/hardware/cad-file/ABYSS_SCAN.kicad_sch')}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-xs transition"
        >
          <Download className="w-4 h-4" /> Download .kicad_sch
        </a>
      </div>

      <div className="bg-[#040d1a] border border-cyan-900/60 rounded-xl p-3 overflow-x-auto">
        <svg viewBox="0 0 990 480" className="w-full min-w-[780px] h-auto">
          <defs>
            <pattern id="schGrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#0c223d" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="990" height="480" fill="url(#schGrid)" />

          {/* Power & Signal Wires */}
          <g strokeWidth="2" fill="none">
            {/* Power Red */}
            <path d="M 180 65 L 215 65" stroke="#ef4444" />
            <path d="M 360 65 L 380 65 L 380 44 L 395 44" stroke="#ef4444" />
            <path d="M 380 65 L 380 104 L 395 104" stroke="#ef4444" />
            <path d="M 550 44 L 585 44 L 585 180 L 560 180" stroke="#ef4444" />
            <path d="M 550 104 L 595 104 L 595 375 L 625 375" stroke="#ef4444" />
            {/* PWM Purple */}
            <path d="M 560 195 L 605 195 L 605 74 L 625 74" stroke="#a855f7" />
            <path d="M 560 225 L 610 225 L 610 288 L 625 288" stroke="#a855f7" />
            {/* Coil Drive Orange */}
            <path d="M 770 74 L 810 74" stroke="#f97316" />
            <path d="M 885 115 L 885 145" stroke="#f97316" />
            {/* Analog Yellow */}
            <path d="M 810 177 L 770 177" stroke="#eab308" />
            <path d="M 625 177 L 600 177 L 600 400 L 810 400" stroke="#eab308" />
            <path d="M 810 287 L 770 287" stroke="#eab308" />
            <path d="M 697 320 L 697 345" stroke="#eab308" />
            <path d="M 770 378 L 810 378" stroke="#eab308" />
            {/* Digital Comm Green */}
            <path d="M 560 320 L 580 320 L 580 435 L 885 435 L 885 420" stroke="#22c55e" />
            <path d="M 230 199 L 340 199" stroke="#22c55e" />
            <path d="M 230 274 L 340 274" stroke="#06b6d4" />
            <path d="M 230 349 L 340 349" stroke="#3b82f6" />
            <path d="M 230 424 L 310 424 L 310 365 L 340 365" stroke="#22c55e" />
          </g>

          {/* Wire Labels */}
          <g fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#94a3b8">
            <text x="572" y="68" fill="#c084fc">TX_PWM_A/B</text>
            <text x="572" y="218" fill="#c084fc">RX_BLANK (GPIO7)</text>
            <text x="892" y="135" fill="#fb923c">TX_COIL_A/B</text>
            <text x="640" y="338" fill="#facc15">RX_GATED</text>
            <text x="640" y="452" fill="#4ade80">SPI2 (GPIO10-14,21) -&gt; ADS1256</text>
            <text x="242" y="193" fill="#4ade80">I2C_SDA/SCL (GPIO8/9)</text>
            <text x="242" y="268" fill="#22d3ee">I2C + 1-Wire (GPIO15)</text>
            <text x="242" y="343" fill="#60a5fa">SPI3 (GPIO38-42)</text>
            <text x="242" y="418" fill="#4ade80">UART1 RS-485 (GPIO17/18)</text>
          </g>

          {/* Component Blocks */}
          {BLOCKS.map((b) => {
            const isHi = highlightedBomRef && (b.id === highlightedBomRef || highlightedBomRef.includes(b.id));
            return (
              <g
                key={b.id}
                onClick={() => onSelectRef && onSelectRef(b.id)}
                className="cursor-pointer"
              >
                <rect
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  rx={6}
                  fill={isHi ? '#082f49' : '#0b192c'}
                  stroke={isHi ? '#38bdf8' : b.color}
                  strokeWidth={isHi ? 3 : 1.5}
                />
                <text x={b.x + 10} y={b.y + 22} fill="#f1f5f9" fontSize="11" fontWeight="bold" fontFamily="Space Grotesk, sans-serif">
                  {b.title}
                </text>
                <text x={b.x + 10} y={b.y + 40} fill="#94a3b8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  {b.sub}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
