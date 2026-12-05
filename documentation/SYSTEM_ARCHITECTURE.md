# System Architecture — ABYSS-SCAN (SIH26064)

```text
[React + TypeScript + Three.js + Recharts Frontend (Netlify)]
                         │ HTTPS REST / JSON
                         ▼
[FastAPI + NumPy + SciPy + SQLAlchemy Backend (Render / Container)]
   ├── electromagnetics/csem_model.py   (Quasi-static inductive dipole model)
   ├── magnetics/mag_model.py           (RM3100 3-axis vector & dipole anomaly)
   ├── signal_processing/dsp_pipeline.py(Butterworth BPF/LPF, Hilbert, FFT, MAD)
   ├── simulation/circuit_sim.py        (TX RL + blanking + AFE ODE solver)
   ├── mineral_analysis/interpreter.py  (4-class MoES compatibility engine)
   ├── simulation/scenarios.py          (15 seeded reproducible scenarios)
   └── simulation/engineering.py        (Power, pressure, indicative cost)
                         │ SQLAlchemy ORM
                         ▼
[PostgreSQL Database (Neon / Render Managed Postgres; SQLite local dev)]
```
