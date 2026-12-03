#!/usr/bin/env python3
"""Synthesises the sounds (WAV → sfx/).

Run from the project folder:  python3 art_src/make_assets.py
then import:                  godot --headless --path . --import
"""
import os
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SFX = os.path.join(ROOT, "sfx")
os.makedirs(SFX, exist_ok=True)
SR = 22050
rng = np.random.default_rng(7)


def save(name, x, peak=0.85):
    x = np.asarray(x, dtype=np.float64)
    m = np.max(np.abs(x)) or 1.0
    x = x / m * peak
    data = (x * 32767).astype(np.int16)
    with wave.open(os.path.join(SFX, name + ".wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def t_of(sec):
    return np.arange(int(SR * sec)) / SR


def lowpass(x, a):
    y = np.zeros_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += a * (v - acc)
        y[i] = acc
    return y


def env(n, attack=0.005, release=0.1):
    e = np.ones(n)
    a = max(int(attack * SR), 1)
    r = max(int(release * SR), 1)
    e[:a] = np.linspace(0, 1, a)
    e[-r:] *= np.linspace(1, 0, r)
    return e


# engine: 0.5 s loop, 120 Hz base, whole cycles so it loops cleanly
t = t_of(0.5)
f0 = 120.0
x = np.zeros_like(t)
for h, a in [(1, 1.0), (2, 0.55), (3, 0.42), (4, 0.25), (5, 0.18), (6, 0.12), (8, 0.06)]:
    x += a * np.sin(2 * np.pi * f0 * h * t + h * 0.7)
pulse = 0.65 + 0.35 * (np.sin(2 * np.pi * 60 * t) > 0.2)
x *= pulse
x += 0.12 * np.sin(2 * np.pi * 8 * t) * np.sin(2 * np.pi * f0 * 0.5 * t)
noise = rng.normal(0, 1, len(t))
x += 0.08 * lowpass(noise, 0.25)
x = np.tanh(x * 1.4)
save("engine", x, 0.7)

# tyre squeal: loop, noisy whine, crossfaded seam
t = t_of(0.6)
wob = 950 + 140 * np.sin(2 * np.pi * 5 * t)
ph = 2 * np.pi * np.cumsum(wob) / SR
x = 0.6 * np.sin(ph) + 0.3 * np.sin(2.01 * ph)
x += 0.5 * lowpass(rng.normal(0, 1, len(t)), 0.5)
x *= 0.8 + 0.2 * np.sin(2 * np.pi * 13 * t)
n = len(x)
fade = int(0.08 * SR)
x[:fade] = x[:fade] * np.linspace(0, 1, fade) + x[-fade:] * np.linspace(1, 0, fade)
x = x[: n - fade]
save("squeal", x, 0.6)

# start light beep and go
t = t_of(0.2)
save("beep", np.sin(2 * np.pi * 880 * t) * env(len(t), 0.004, 0.06), 0.6)
t = t_of(0.45)
save("go", (np.sin(2 * np.pi * 1320 * t) + 0.3 * np.sin(2 * np.pi * 2640 * t)) * env(len(t), 0.004, 0.2), 0.65)

# wheel gun: fast ratchet
t = t_of(0.32)
x = np.zeros_like(t)
for k in range(14):
    s = int((0.012 + k * 0.021) * SR)
    ln = int(0.012 * SR)
    burst = rng.normal(0, 1, ln) * np.exp(-np.linspace(0, 6, ln))
    x[s:s + ln] += burst
ring = np.sin(2 * np.pi * 2300 * t) * np.exp(-t * 12) * 0.3
x = np.diff(np.concatenate([[0], x])) + ring
save("gun", x * env(len(t), 0.001, 0.05), 0.75)

# bump: low thud
t = t_of(0.3)
x = np.sin(2 * np.pi * 70 * t * (1 - t)) * np.exp(-t * 14) + 0.5 * lowpass(rng.normal(0, 1, len(t)), 0.2) * np.exp(-t * 20)
save("bump", x, 0.8)

# UI click
t = t_of(0.06)
save("click", np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 80), 0.45)

# buy: two bright notes
t = t_of(0.5)
x = np.sin(2 * np.pi * 1046 * t) * np.exp(-t * 9)
t2 = t_of(0.5)
x2 = np.sin(2 * np.pi * 1568 * t2) * np.exp(-t2 * 7)
y = np.zeros(int(SR * 0.62))
y[: len(x)] += x
y[int(0.09 * SR): int(0.09 * SR) + len(x2)] += x2
save("buy", y, 0.55)

# lap: soft double beep
t = t_of(0.12)
b = np.sin(2 * np.pi * 1175 * t) * env(len(t), 0.003, 0.05)
y = np.zeros(int(SR * 0.3))
y[: len(b)] += b
y[int(0.15 * SR): int(0.15 * SR) + len(b)] += b * 0.8
save("lap", y, 0.5)

# crowd cheer (finish)
t = t_of(2.6)
x = lowpass(rng.normal(0, 1, len(t)), 0.35) - lowpass(rng.normal(0, 1, len(t)), 0.02)
for k in range(40):
    c = rng.uniform(0.1, 2.2)
    f = rng.uniform(500, 1400)
    x += 0.25 * np.sin(2 * np.pi * f * t) * np.exp(-((t - c) / 0.12) ** 2)
x *= np.minimum(t / 0.4, 1.0) * np.minimum((t[-1] - t) / 0.9, 1.0)
save("cheer", x, 0.6)
print("sounds written to", SFX)
