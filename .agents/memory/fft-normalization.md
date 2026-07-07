---
name: FFT magnitude normalization — use padded length
description: FFT magnitude must be divided by the post-padding length (power of 2), not the original signal length.
---

**Rule:** In `fftMagnitudes()`, normalize by `spectrum.length` (the padded FFT size), not the original `N` (signal length).

**Why:** The Cooley-Tukey FFT implementation zero-pads to the next power of 2. If you normalize by original N instead of padded length, the spectral amplitudes are inflated by `paddedLen/N`, making peaks appear too large and skewing THD/SNR calculations.

**How to apply:** `const mag = Math.sqrt(re² + im²) / spectrum.length` — always use the variable holding the spectrum array length, not the input signal length.
