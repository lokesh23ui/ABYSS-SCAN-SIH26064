# Hardware Architecture — ABYSS-SCAN (SIH26064)

- **Main Controller:** `ESP32-S3-DevKitC-1-N8R8` (240 MHz Dual-Core LX7, 8 MB Flash, 8 MB Octal PSRAM; GPIO35–37 and GPIO19–20 strictly reserved).
- **EM Transmitter:** `TC4427AEPA` dual 1.5 A MOSFET driver → 2x `IRLZ44NPBF` logic-level MOSFETs + `MBR360` flyback diodes → center-tapped 160 mm 120T TX coil (`4.8 mH`, `2.6 Ω`) + `0.1 Ω` shunt (`INA180A1IDBVR`).
- **EM Receiver:** 110 mm 280T shielded RX coil (`18.5 mH`, `14.2 Ω`) → `BAV99` clamp + `TS5A3159DBVR` 80 µs blanking switch → `INA826AID` (40 dB) → `OPA2376AIDR` Sallen-Key BPF (30 Hz–5 kHz, +20 dB) → `ADS1256IDBR` 24-bit 30 kSPS SPI ADC referenced to `REF3025AIDBZT` (2.500 V).
- **Magnetic & Environmental:** `RM3100` 3-axis magnetometer (I2C `0x20`, time-multiplexed during TX off-window), `Keller 7LD-100bar` pressure transducer (I2C `0x40`, 0–1000 m transducer rating), `DS18B20` SS316L temperature probe (1-Wire).
- **Logging & Telemetry:** `DS3231SN` TCXO RTC (I2C `0x68`), `Hirose DM3AT` MicroSD socket (SPI3), `MAX3485ESA+` RS-485 transceiver via `SubConn MCBH6M` 6-pin bulkhead.
- **Power:** `4S2P LiFePO4` 12.8 V 6.0 Ah (76.8 Wh) with 4S 15 A BMS → 10 A fuse → `INA226AIDGSR` power monitor → `TPS563200DDCR` (3.3 V digital) & `TPS7A4700RGWR` (5.0 V ultra-low-noise analog).
