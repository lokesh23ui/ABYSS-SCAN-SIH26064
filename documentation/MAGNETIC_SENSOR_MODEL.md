# Magnetic Sensor Model — ABYSS-SCAN

Implemented in `backend/magnetics/mag_model.py` modeling the **PNI RM3100** 3-axis geomagnetic sensor (`13 nT` resolution @ 200 cycle count, `±800 µT` range, I2C `0x20`).
- Computes 3-component vector dipole perturbation $\Delta \mathbf{B}(\mathbf{r})$ superimposed on regional geomagnetic vector $(B_x, B_y, B_z)$.
- Models heading rotation, sensor-target slant distance, quantization, and TX-coil interference when time-multiplexed blanking is disabled.
