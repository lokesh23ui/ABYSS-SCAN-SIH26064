# Power Analysis — ABYSS-SCAN

Implemented in `backend/simulation/engineering.py` (`calculate_power_budget`).
- **Battery Pack:** `4S2P LiFePO4` 12.8 V nominal, 6.0 Ah (`76.8 Wh`, `65.3 Wh` usable at 85% DoD).
- **Subsystem Breakdown (Nominal 1.8 A TX @ 75% duty):**
  - EM Transmitter Stage: ~`7.8 W`
  - ESP32-S3 + RX AFE + ADS1256 + Logger + Sensors + Reg Idle: ~`1.93 W`
  - Total Average Draw: ~`9.7 W` → Estimated endurance ~`6.7 hours` (scales dynamically with TX current & duty cycle).
