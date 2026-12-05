# PCB Design Guide — ABYSS-SCAN

- **Board Dimensions:** `120.0 × 95.0 mm`, 4-layer FR4 TG150, 1.6 mm thickness, 4x M3 mounting holes.
- **Layer Stackup:** `F.Cu` (High-current TX + Digital/Analog routing), `In1.Cu` (Solid `GND` reference plane), `In2.Cu` (`3V3_DIG` power plane), `B.Cu` (I2C & low-speed auxiliary traces).
- **Isolation Strategy:** High-current `12V_TX` (`0.8 mm` width, `0.35 mm` clearance) is physically separated on the right-upper quadrant away from `INA826`/`OPA2376`/`ADS1256` analog front-end.
- **Verification:** Programmatic S-expression verification (`hardware/kicad/verify_kicad.py`) reports `PASS_STRUCTURAL` (31 schematic symbols, 160 mapped pins, 0 unmapped pins, 35 PCB footprints, 178 copper segments, 16 vias). *Limitation: KiCad GUI/CLI was not installed on the build host; open `.kicad_pro` in KiCad 8 before fabrication.*
