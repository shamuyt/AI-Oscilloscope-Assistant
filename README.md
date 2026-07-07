# AI Oscilloscope Assistant

> **An Intelligent Waveform Analysis and Learning Platform for Electronics & Communication Engineering**

![Version](https://img.shields.io/badge/version-1.0-blue)
![Status](https://img.shields.io/badge/status-Development-orange)
![License](https://img.shields.io/badge/license-MIT-green)

---

# Overview

AI Oscilloscope Assistant is a next-generation electronics laboratory platform that combines **Embedded Systems**, **Digital Signal Processing (DSP)**, **Artificial Intelligence**, and **Modern Web Technologies** to transform a traditional oscilloscope into an intelligent laboratory assistant.

Unlike conventional oscilloscopes that only display waveforms, this system captures real-time signals from supported hardware, performs automated analysis, identifies waveform types, detects faults, explains problems in simple language, and generates professional laboratory reports.

The platform is designed as a **production-ready final-year ECE major project** and serves as both an educational tool and an intelligent signal analysis system.

---

# Objectives

* Connect with real oscilloscopes and embedded devices.
* Capture and visualize live electronic waveforms.
* Analyze signals using Digital Signal Processing.
* Detect waveform abnormalities automatically.
* Identify possible circuit faults using AI.
* Explain faults in beginner-friendly language.
* Help students understand oscilloscope measurements.
* Generate professional experiment reports.
* Create a scalable platform for future research and development.

---

# Key Features

## Real Hardware Support

* USB Oscilloscope (SCPI/PyVISA)
* LAN Oscilloscope
* ESP32 Data Acquisition
* STM32 Data Acquisition
* Raspberry Pi Support
* CSV Waveform Import
* Oscilloscope Screenshot Analysis
* Webcam-Based Waveform Recognition

---

## Live Waveform Visualization

* Real-Time Signal Display
* Multi-Channel Support
* Zoom & Pan
* Trigger Controls
* FFT Spectrum Analysis
* Waveform Comparison
* Waveform History
* Screenshot Capture
* CSV Export

---

## Automatic Measurements

* Frequency
* Period
* Peak Voltage
* Peak-to-Peak Voltage
* RMS Voltage
* Average Voltage
* Duty Cycle
* Rise Time
* Fall Time
* Signal Offset
* Signal Power
* Signal Energy
* Total Harmonic Distortion (THD)
* Signal-to-Noise Ratio (SNR)

---

## AI Signal Classification

The AI model can identify:

* Sine Wave
* Square Wave
* Triangle Wave
* Sawtooth Wave
* Pulse Signal
* PWM Signal
* DC Signal
* Noisy Signals
* Rippled Signals
* Mixed Waveforms

Each prediction includes a confidence score.

---

## AI Fault Detection

Automatically detects:

* Clipping
* Ripple
* Noise
* Aliasing
* Ground Loop
* Oscillation
* Wrong Amplifier Gain
* Power Supply Ripple
* Signal Saturation
* Open Circuit
* Short Circuit
* Broken Sensor
* Loose Connections
* Frequency Drift
* Amplitude Drop

The system also recommends possible causes and corrective actions.

---

## AI Electronics Assistant

The integrated AI tutor can answer questions such as:

* Why is my waveform clipped?
* Why is there noise?
* What is RMS voltage?
* Explain FFT.
* How can I improve my amplifier circuit?
* What causes ripple?

---

## Learning Mode

Interactive tutorials covering:

* Oscilloscope Basics
* Analog Electronics
* Digital Electronics
* Signal Processing
* Communication Systems
* Embedded Systems
* Sensors
* Filters
* Amplifiers

Includes quizzes and practical examples.

---

## Report Generator

Generate professional PDF laboratory reports containing:

* Student Details
* Experiment Information
* Waveform Images
* Signal Measurements
* FFT Analysis
* AI Diagnosis
* Fault Explanation
* Suggested Corrections
* Instructor Signature Section

---

## Simulation Mode

When hardware is unavailable, the platform can generate mathematically accurate:

* Sine Waves
* Square Waves
* Triangle Waves
* PWM Signals
* Sawtooth Waves
* Pulse Signals
* Noise
* Ripple

Students can intentionally introduce faults and observe how the AI detects them.

---

# Technology Stack

## Frontend

* React
* TypeScript
* Tailwind CSS
* Framer Motion
* Plotly / Chart.js

## Backend

* Python
* FastAPI

## Artificial Intelligence

* TensorFlow
* NumPy
* SciPy
* OpenCV
* Scikit-learn

## Hardware

* ESP32
* STM32
* Raspberry Pi
* USB Oscilloscopes
* LAN Oscilloscopes

## Communication

* SCPI
* PyVISA
* PySerial

## Database

* PostgreSQL

---

# Project Architecture

```text
Signal Source
      │
      ▼
Oscilloscope / ESP32 / STM32
      │
USB / LAN / Serial
      │
      ▼
Data Acquisition Layer
      │
      ▼
Digital Signal Processing
      │
      ▼
Artificial Intelligence Engine
      │
      ▼
Backend API
      │
      ▼
React Dashboard
      │
      ▼
PDF Reports • Database • Learning Module
```

---

# Folder Structure

```text
AI-Oscilloscope-Assistant/

├── frontend/
├── backend/
├── firmware/
├── ai-model/
├── dsp/
├── hardware/
├── reports/
├── documentation/
├── datasets/
├── tests/
├── assets/
└── README.md
```

---

# Future Enhancements

* AI Circuit Diagram Recognition
* PCB Fault Detection
* Component Identification using Computer Vision
* Voice-Controlled Laboratory Assistant
* Cloud Synchronization
* Mobile Application
* AR-Based Oscilloscope Training
* Multi-Oscilloscope Monitoring
* Predictive Hardware Failure Analysis

---

# Educational Impact

This project bridges the gap between theoretical electronics education and practical laboratory work by providing intelligent guidance during waveform analysis. It aims to improve student understanding, reduce troubleshooting time, and enhance laboratory learning through AI-assisted diagnostics.

---

# Project Status

**Current Phase:** Active Development

Modules will be developed incrementally, tested individually, and integrated into a complete production-ready system.

---

# License

This project is released under the MIT License.

---

# Author

**Shamanth Manoharan**

Final Year – Bachelor of Technology (B.Tech)

Electronics and Communication Engineering (ECE)

Passionate about Embedded Systems, Artificial Intelligence, Signal Processing, IoT, and Full-Stack Development.

---

## Star the Repository

If you find this project interesting or useful, consider giving it a ⭐ to support its development.
