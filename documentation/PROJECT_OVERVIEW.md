# Project Overview — ABYSS-SCAN (SIH26064)

ABYSS-SCAN addresses MoES Problem Statement **SIH26064** by pairing a realistic, low-cost virtual underwater electromagnetic + geomagnetic sensor prototype with an end-to-end geophysical simulation and seafloor mapping platform.

## Core Capabilities
1. **Hardware Design Studio (3D Interactive Prototype):** Inspect the 6061-T6 pressure housing, Viton O-rings, ESP32-S3 mainboard, TX MOSFET driver, RX low-noise AFE, ADS1256 24-bit ADC, 4S2P LiFePO4 battery, POM-C magnetometer isolation boom, coaxial TX/RX coils, and SS316 landing skid across 8 engineering view modes.
2. **Electronic Design & Test Bench:** Trace 51 pin-to-pin connections, inspect the 4-layer KiCad PCB, and simulate TX switching, RX blanking, amplification, and ADC quantization.
3. **Geophysical Simulation & Mineral Interpretation:** Model electromagnetic responses (primarily for hydrothermal sulphides), 3-axis magnetic profiles, SciPy signal processing, and multi-criteria interpretation across all four MoES deposit classes (polymetallic nodules, hydrothermal sulphides, cobalt-rich crusts, rare-earth-bearing sediments).
4. **Deployment & 3D Seafloor Mapping:** Simulate 13-stage vessel deployment with acoustic USBL uncertainty and inspect anomalies on interactive 3D bathymetry.
