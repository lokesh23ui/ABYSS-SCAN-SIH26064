# Mineral Target Interpretation — ABYSS-SCAN

Implemented in `backend/mineral_analysis/interpreter.py`. Supports all four MoES deposit classes without claiming one EM sensor can conclusively identify all four:
1. **Hydrothermal Sulphides:** Primary EM conductivity anomaly target + magnetic dipole context.
2. **Polymetallic Nodules:** Flat abyssal plain bathymetry + high acoustic backscatter proxy + weak EM contrast.
3. **Cobalt-Rich Ferromanganese Crusts:** Seamount flank slope ($6^\circ\text{–}28^\circ$) + magnetic/backscatter context.
4. **Rare-Earth-Bearing Pelagic Sediments:** Thick pelagic sediment cover ($> 2\text{ m}$) + geochemical assay proxy.

Outputs uncalibrated compatibility indices and recommends physical sampling (box core, gravity core, ROV dredge).
