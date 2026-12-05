# ABYSS-SCAN — SIH26064

**Autonomous Bathymetric Yield and Seafloor Signal Scanning System**  
*Intelligent Sensing. Deeper Exploration. Better Seafloor Insights.*

- **Problem Statement ID:** SIH26064 — Low-Cost Deployable Seafloor Metal Detection Sensor for Ocean Resource Exploration
- **Organization:** Ministry of Earth Sciences (MoES)
- **Theme / Category:** Robotics and Drones / Hardware
- **Team:** Mission Tech — Lokesh A (`192512293`), Suseendhar S (`192512237`)
- **Institution:** Saveetha School of Engineering

> **Engineering & Scientific Disclosure:** This repository delivers a complete **virtual hardware engineering prototype** and integrated seafloor exploration platform developed through a software-only workflow. No physical hardware was fabricated or pressure-tested. All sensor telemetry, deployment tracks, circuit waveforms, and mineral compatibility indices are modelled/synthetic until bench and hyperbaric validation is performed.

## Major Engineering Deliverables

- **Mechanical CAD (`hardware/cad/`, `hardware/drawings/`):** Editable FreeCAD 1.1.4 assembly (`ABYSS_SCAN_Assembly.FCStd`), STEP (`ABYSS_SCAN_Assembly.step`), STL (`ABYSS_SCAN_Assembly.stl`), browser-ready GLB (`ABYSS_SCAN_Assembly.glb`), and dimensioned cross-section SVG.
- **KiCad 8 PCB & Schematic (`hardware/kicad/`):** Editable `.kicad_pro`, `.kicad_sch`, and 4-layer `.kicad_pcb` (`120 × 95 mm`), with programmatic structural ERC/DRC report (`kicad_verification_report.json`).
- **Pin-to-Pin Wiring & BOM (`hardware/wiring/`, `hardware/bom/`):** Complete 51-wire color-coded pin mapping CSV/JSON and 24-line datasheet-referenced BOM CSV/JSON.
- **SPICE & Firmware (`hardware/spice/`, `hardware/firmware/`):** ngspice-compatible TX/RX netlist (`abyss_scan_tx_rx.cir`) and ESP32-S3-DevKitC-1 firmware (`abyss_scan_firmware.ino`).
- **Scientific Backend (`backend/`):** FastAPI + SQLAlchemy (PostgreSQL / SQLite local dev) + NumPy/SciPy EM induction, 3-axis RM3100 magnetics, DSP pipeline, ODE circuit bench, 4-class mineral interpreter, 15 reproducible scenarios, RBAC auth, and PDF/ZIP reporting.
- **3D Hardware Studio & Exploration Frontend (`frontend/`):** React 18 + TypeScript + Vite + Tailwind CSS + Three.js + Recharts with 21 navigation modules centered on the interactive 3D virtual sensor prototype.

## Quick Local Run

```bash
# Backend
.\.venv\Scripts\python.exe -m uvicorn backend.api.main:app --host 127.0.0.1 --port 8000

# Frontend
cd frontend && npm run dev
```
