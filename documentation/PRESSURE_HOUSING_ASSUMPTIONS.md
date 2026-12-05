# Pressure Housing Assumptions — ABYSS-SCAN

Implemented in `backend/simulation/engineering.py` (`calculate_pressure_envelope`).
- **Ambient Hydrostatic Pressure:** $P(z) = 1.01325 + \rho_{sw} g z / 10^5\text{ bar}$ ($\rho_{sw} = 1025\text{ kg/m}^3$).
- **Conceptual Enclosure:** `6061-T6 Aluminum` (`168 mm OD`, `10 mm wall`, yield `276 MPa`, conceptual limit `~65 bar`) or `Ti-6Al-4V Grade 5` upgrade (`828 MPa`, conceptual `~250 bar`).
- **Transducer Check:** `Keller 7LD-100bar` (`100 bar`) vs `MS5837-30BA` (`30 bar` shelf only). Explicit warning emitted whenever operating depth exceeds transducer or conceptual housing envelope.
- **Limitation:** Untested conceptual calculations only — NOT deep-ocean certified. Requires FEA, buckling stability analysis, O-ring gland qualification, and hyperbaric chamber testing.
