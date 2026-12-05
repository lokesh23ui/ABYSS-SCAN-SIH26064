# Pin-to-Pin Wiring Guide — ABYSS-SCAN

Full machine-readable tables are located in `hardware/wiring/ABYSS_SCAN_Pin_Mapping.csv` (51 connections) and `hardware/wiring/ABYSS_SCAN_Wiring.json`.

## Wire Color Convention
- **Red:** Positive supply (`VBAT_RAW`, `12V_BUS`, `5V_ANA`, `3V3_DIG`)
- **Black:** Ground return (`STAR_GND`)
- **Yellow:** Analog signals & precision `VREF_2V5`
- **Blue:** Digital control / chip select / interrupts / RS-485 DE
- **Green:** Communication buses (`I2C`, `SPI`, `1-Wire`, `UART/RS-485`)
- **Purple:** `MCPWM` & `RX_BLANK_GATE` timing lines
- **Orange:** High-current MOSFET gate & TX coil drive lines

## ESP32-S3 Pin Restrictions Observed
- `GPIO35–37`: Reserved for internal Octal PSRAM (`N8R8`) — unused.
- `GPIO19–20`: Reserved for USB D-/D+ — unused.
- `GPIO0, GPIO3, GPIO45, GPIO46`: Strapping pins avoided for critical actuators.
