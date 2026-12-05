# Signal Processing Pipeline — ABYSS-SCAN

Implemented in `backend/signal_processing/dsp_pipeline.py` using NumPy and SciPy:
1. Linear baseline drift detrending (`scipy.signal.detrend`)
2. Moving average smoothing
3. 4th-order Butterworth Low-Pass & Band-Pass filtering (`scipy.signal.butter`, `filtfilt`)
4. Hilbert analytic envelope & reference lock-in I/Q amplitude + phase extraction
5. Robust Median Absolute Deviation (MAD) anomaly thresholding & SNR estimation
6. Real FFT power spectrum analysis (`numpy.fft.rfft`)
