# Electromagnetic Simulation Model — ABYSS-SCAN

Implemented in `backend/electromagnetics/csem_model.py`.
- **Method:** Simplified quasi-static inductive magnetic dipole forward model with seawater skin-depth attenuation $\delta = \sqrt{2 / (\omega \mu_0 \sigma_{sw})}$ and Ward–Hohmann-style inductive response parameter $\alpha = \omega \mu_0 \sigma a^2$, $Q(\alpha) = i\alpha / (3 + i\alpha)$.
- **Primary Target:** Conductive hydrothermal massive sulphide deposits.
- **Limitation:** Not equivalent to a full 3D finite-element marine CSEM survey system.
