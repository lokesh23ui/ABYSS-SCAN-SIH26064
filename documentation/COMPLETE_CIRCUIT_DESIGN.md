# Complete Circuit Design — ABYSS-SCAN

The circuit design is captured in editable KiCad 8 files (`hardware/kicad/ABYSS_SCAN.kicad_pro`, `ABYSS_SCAN.kicad_sch`, `ABYSS_SCAN.kicad_pcb`) and SPICE netlist (`hardware/spice/abyss_scan_tx_rx.cir`).

1. **Power Tree:** `12.8V_BUS` feeds the TX center-tap (`L_TX`) and gate driver (`U2`) directly after fuse `F1` and `INA226` shunt `U15`. `TPS563200` generates `3V3_DIG` for digital ICs; `TPS7A4700` LDO generates `5V_ANA` (`4 µVrms` noise) for the receiver AFE and `ADS1256` AVDD.
2. **TX Switching & Protection:** `GPIO4`/`GPIO5` drive `TC4427` with 4% dead-time to prevent shoot-through. `MBR360` Schottky diodes clamp inductive transients.
3. **RX Conditioning & Blanking:** `GPIO7` asserts `TS5A3159` for 80 µs around TX switching edges to prevent LNA saturation. `INA826` (`R_g = 499 Ω`, G = 100) + `OPA2376` (BPF + 10x) deliver `60 dB` total gain centered at `VREF_2V5` (`REF3025`) into `ADS1256` differential `AIN0/AIN1`.
