#!/usr/bin/env python3
"""Synthesises the sounds (WAV -> sfx/).

Run from the project folder:  python3 art_src/make_assets.py
then import:                  godot --headless --path . --import

Engine: a V6 built from firing pulses (every cylinder a little different,
a little jitter from cycle to cycle) through fixed exhaust resonances, so
it sounds like an engine rather than a buzzer. Five loops at different
revs; the game crossfades them and only bends each one a little. Loops are
filtered in the frequency domain (circularly) so they repeat without a seam.
"""
import os
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SFX = os.path.join(ROOT, "sfx")
os.makedirs(SFX, exist_ok=True)
SR = 32000
rng = np.random.default_rng(11)


def save(name, x, peak=0.85):
    x = np.asarray(x, dtype=np.float64)
    m = np.max(np.abs(x)) or 1.0
    x = x / m * peak
    data = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(os.path.join(SFX, name + ".wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def t_of(sec):
    return np.arange(int(SR * sec)) / SR


def freqs(n):
    return np.fft.rfftfreq(n, 1.0 / SR)


def cfilt(x, resp):
    """Circular filter: resp(f) -> gain. Keeps a loop seamless."""
    X = np.fft.rfft(x)
    X *= resp(freqs(len(x)))
    return np.fft.irfft(X, len(x))


def lp(fc, order=2):
    return lambda f: 1.0 / np.sqrt(1.0 + (f / fc) ** (2 * order))


def hp(fc, order=2):
    return lambda f: 1.0 / np.sqrt(1.0 + (fc / np.maximum(f, 1e-3)) ** (2 * order))


def bp(fc, q):
    return lambda f: 1.0 / np.sqrt(1.0 + (q * (f / fc - fc / np.maximum(f, 1e-3))) ** 2)


def ffilt(x, resp):
    """Plain (one-shot) filter with zero padding, for short sounds."""
    n = len(x)
    pad = np.concatenate([x, np.zeros(n)])
    y = cfilt(pad, resp)
    return y[:n]


def env(n, attack=0.005, release=0.1):
    e = np.ones(n)
    a = max(int(attack * SR), 1)
    r = max(int(release * SR), 1)
    e[:a] = np.linspace(0, 1, a)
    e[-r:] *= np.linspace(1, 0, r)
    return e


def place(buf, pos, amp):
    """Add an impulse at a fractional sample position (circular)."""
    n = len(buf)
    i = int(np.floor(pos))
    fr = pos - i
    buf[i % n] += amp * (1 - fr)
    buf[(i + 1) % n] += amp * fr


# --- engine -------------------------------------------------------------------

def engine_layer(rpm, seconds=1.0, seed=0):
    r = np.random.default_rng(seed)
    cyl = 6
    ff = rpm / 60.0 * cyl / 2.0               # firings per second
    n_fire = int(round(ff * seconds))
    n = int(round(n_fire / ff * SR))
    step = n / n_fire
    pulses = np.zeros(n)
    pattern = [1.0, 0.78, 0.94, 0.74, 1.06, 0.84]   # the two banks are not the same
    for k in range(n_fire):
        pos = (k * step + r.normal(0, 0.018 * step)) % n
        place(pulses, pos, pattern[k % cyl] * (1.0 + r.normal(0, 0.09)))
    # one combustion pulse through the exhaust: fixed resonances
    t = np.arange(int(0.03 * SR)) / SR
    ir = (1.0 * np.sin(2 * np.pi * 310 * t) * np.exp(-t / 0.0055)
          + 0.75 * np.sin(2 * np.pi * 880 * t + 0.4) * np.exp(-t / 0.0032)
          + 0.22 * np.sin(2 * np.pi * 1900 * t + 1.1) * np.exp(-t / 0.0018)
          + 0.06 * np.sin(2 * np.pi * 3300 * t + 2.0) * np.exp(-t / 0.0011)
          + 0.35 * np.exp(-t / 0.0007))
    irp = np.zeros(n)
    m = min(len(ir), n)
    irp[:m] = ir[:m]
    x = np.fft.irfft(np.fft.rfft(pulses) * np.fft.rfft(irp), n)
    # the low thrum of the firing rhythm
    body = cfilt(pulses - pulses.mean(), lambda f: bp(ff * 0.5, 1.2)(f) * 1.4 + bp(ff, 2.0)(f))
    x = x / (np.max(np.abs(x)) or 1) + 0.55 * body / (np.max(np.abs(body)) or 1)
    # intake rasp, breathing with the firing
    e = cfilt(np.abs(pulses), lp(ff * 1.2, 1))
    e = (e - e.min()) / ((e.max() - e.min()) or 1)
    noise = cfilt(r.normal(0, 1, n), bp(2400, 1.4))
    x += 0.12 * noise / (np.max(np.abs(noise)) or 1) * (0.35 + e)
    x = np.tanh(1.25 * x / (np.max(np.abs(x)) or 1))
    x = cfilt(x, lambda f: lp(3800, 2)(f) * hp(60, 2)(f) * (1.0 + 0.35 * bp(ff * 2.0, 1.5)(f)))
    return x


for name, rpm in [("eng_4500", 4500), ("eng_7500", 7500), ("eng_9500", 9500), ("eng_11500", 11500), ("eng_13500", 13500)]:
    save(name, engine_layer(rpm, 1.0, seed=rpm), 0.8)

# --- loops: wind, surfaces, tyres, crowd ----------------------------------------

n = int(2.0 * SR)
w = cfilt(rng.normal(0, 1, n), lambda f: lp(650, 2)(f) * hp(80, 1)(f) * (1.0 + 0.8 * bp(380, 1.5)(f)))
save("wind", w, 0.6)

n = int(1.2 * SR)
g = np.zeros(n)
for k in range(int(1.2 * 520)):
    place(g, rng.uniform(0, n), rng.uniform(-1, 1) ** 3)
g = cfilt(g, lambda f: bp(1300, 0.9)(f))
rum = cfilt(rng.normal(0, 1, n), lambda f: lp(160, 2)(f))
g = g / np.max(np.abs(g)) + 0.8 * rum / np.max(np.abs(rum))
save("gravel", g, 0.6)

n = int(1.2 * SR)
gr = cfilt(rng.normal(0, 1, n), lambda f: bp(600, 0.7)(f) * lp(1800, 2)(f))
gr *= 0.75 + 0.25 * np.sin(2 * np.pi * 5 * np.arange(n) / n * 6)
save("grass", gr, 0.5)

# kerb: a buzz of thumps, 36 per second (the game bends it with speed)
n = int(SR * 1.0)
kb = np.zeros(n)
for k in range(36):
    place(kb, k * n / 36 + rng.normal(0, 3), 1.0 + rng.normal(0, 0.1))
tt = np.arange(int(0.03 * SR)) / SR
kir = np.sin(2 * np.pi * 95 * tt) * np.exp(-tt / 0.008) + 0.3 * np.sin(2 * np.pi * 420 * tt) * np.exp(-tt / 0.003)
kp = np.zeros(n)
kp[:len(kir)] = kir
kb = np.fft.irfft(np.fft.rfft(kb) * np.fft.rfft(kp), n)
save("kerb", kb, 0.7)

# tyre squeal: two resonances excited by noise, slowly wandering
n = int(SR * 1.0)
sq = rng.normal(0, 1, n)
s1 = cfilt(sq, bp(1180, 18))
s2 = cfilt(rng.normal(0, 1, n), bp(1720, 14))
s3 = cfilt(rng.normal(0, 1, n), bp(2550, 10))
sq = s1 / np.max(np.abs(s1)) + 0.6 * s2 / np.max(np.abs(s2)) + 0.25 * s3 / np.max(np.abs(s3))
sq = np.tanh(1.2 * sq / np.max(np.abs(sq)))
sq = cfilt(sq, lp(4000, 1))
save("squeal", sq, 0.55)

# crowd murmur
n = int(SR * 4.0)
cr = np.zeros(n)
for k in range(10):
    band = cfilt(rng.normal(0, 1, n), bp(rng.uniform(350, 1400), rng.uniform(1.5, 3.0)))
    mod = cfilt(rng.normal(0, 1, n), lp(1.5, 1))
    mod = 0.4 + (mod - mod.min()) / ((mod.max() - mod.min()) or 1)
    cr += band / np.max(np.abs(band)) * mod
claps = np.zeros(n)
for k in range(int(4.0 * 30)):
    place(claps, rng.uniform(0, n), rng.uniform(0.3, 1.0))
claps = cfilt(claps, bp(2000, 1.2))
cr = cr / np.max(np.abs(cr)) + 0.25 * claps / np.max(np.abs(claps))
cr = cfilt(cr, lp(2600, 2))
save("crowd", cr, 0.5)

# --- one-shots -------------------------------------------------------------------


def applause(sec, rate):
    n = int(SR * sec)
    x = np.zeros(n)
    k = int(sec * rate)
    for _ in range(k):
        s = int(rng.uniform(0, n - 400))
        ln = int(rng.uniform(0.004, 0.012) * SR)
        burst = rng.normal(0, 1, ln) * np.exp(-np.linspace(0, 5, ln))
        x[s:s + ln] += burst * rng.uniform(0.3, 1.0)
    return ffilt(x, lambda f: bp(1800, 0.8)(f))


# cheer: a roar that swells, with applause
t = t_of(3.2)
roar = np.zeros(len(t))
for k in range(8):
    b = ffilt(rng.normal(0, 1, len(t)), bp(rng.uniform(400, 1100), 3.0))
    roar += b / np.max(np.abs(b)) * (0.6 + 0.4 * np.sin(2 * np.pi * rng.uniform(0.5, 2.0) * t + rng.uniform(0, 6)))
ap = applause(3.2, 420)
x = roar / np.max(np.abs(roar)) * 0.7 + ap / np.max(np.abs(ap))
x *= np.minimum(t / 0.35, 1.0) * np.minimum((t[-1] - t) / 1.4, 1.0)
save("cheer", x, 0.6)

# overrun pops and crackles
for i in range(3):
    t = t_of(0.09)
    x = rng.normal(0, 1, len(t)) * np.exp(-t / rng.uniform(0.008, 0.02))
    x += 0.8 * np.sin(2 * np.pi * rng.uniform(70, 120) * t) * np.exp(-t / 0.02)
    x = ffilt(x, lambda f: bp(rng.uniform(600, 1100), 0.8)(f) + 0.4 * lp(200, 1)(f))
    save("pop%d" % i, x * env(len(t), 0.0005, 0.03), 0.7)

# gear shift: a short clack
t = t_of(0.07)
x = rng.normal(0, 1, len(t)) * np.exp(-t / 0.004) + 0.5 * np.sin(2 * np.pi * 150 * t) * np.exp(-t / 0.012)
save("shift", ffilt(x, bp(1500, 0.7)) * env(len(t), 0.0005, 0.02), 0.6)

# start lights: a clean beep, and a higher one for lights out
t = t_of(0.16)
b = (np.sin(2 * np.pi * 880 * t) + 0.25 * np.sin(2 * np.pi * 1760 * t)) * env(len(t), 0.004, 0.05)
save("beep", b, 0.5)
t = t_of(0.5)
b = (np.sin(2 * np.pi * 1320 * t) + 0.2 * np.sin(2 * np.pi * 2640 * t)) * env(len(t), 0.004, 0.25)
save("go", b, 0.55)

# wheel gun: an air motor whine with hammer blows
t = t_of(0.34)
x = np.zeros(len(t))
for k in range(16):
    s = int((0.01 + k * 0.019 + rng.normal(0, 0.0015)) * SR)
    ln = int(0.01 * SR)
    tt = np.arange(ln) / SR
    blow = (np.sin(2 * np.pi * 2100 * tt) + 0.6 * np.sin(2 * np.pi * 3450 * tt + 1) + 0.4 * np.sin(2 * np.pi * 5200 * tt)) * np.exp(-tt / 0.0022)
    blow += 0.5 * rng.normal(0, 1, ln) * np.exp(-tt / 0.001)
    if s + ln < len(x):
        x[s:s + ln] += blow * rng.uniform(0.7, 1.0)
whine = np.sin(2 * np.pi * np.cumsum(1500 + 900 * t / t[-1]) / SR) * 0.18
hiss = ffilt(rng.normal(0, 1, len(t)), bp(4200, 1.0)) * 0.25
x = x / np.max(np.abs(x)) + whine + hiss / np.max(np.abs(hiss)) * 0.25
save("gun", x * env(len(t), 0.002, 0.04), 0.7)

# bump: a dull thud and a plastic crack
t = t_of(0.28)
x = np.sin(2 * np.pi * 62 * t * (1 - 0.6 * t)) * np.exp(-t / 0.06)
x += 0.45 * ffilt(rng.normal(0, 1, len(t)), bp(900, 1.0)) * np.exp(-t / 0.02)
save("bump", x, 0.8)

# UI click: soft and short
t = t_of(0.04)
x = np.sin(2 * np.pi * 1250 * t) * np.exp(-t / 0.006) + 0.15 * rng.normal(0, 1, len(t)) * np.exp(-t / 0.002)
save("click", ffilt(x, lp(5000, 1)), 0.35)


def bell(f, sec, decay):
    t = t_of(sec)
    return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.01 * t) + 0.12 * np.sin(2 * np.pi * f * 3.98 * t)) * np.exp(-t / decay) * env(len(t), 0.003, 0.05)


# buy: a little rising chime
y = np.zeros(int(SR * 0.75))
for k, f in enumerate([1046.5, 1318.5, 1568.0]):
    b = bell(f, 0.5, 0.16)
    s = int(k * 0.075 * SR)
    y[s:s + len(b)] += b * (0.9 if k < 2 else 1.0)
save("buy", y, 0.45)

# lap: two soft notes
y = np.zeros(int(SR * 0.45))
b1 = bell(1174.7, 0.3, 0.09)
b2 = bell(1568.0, 0.3, 0.12)
y[:len(b1)] += b1
s = int(0.13 * SR)
y[s:s + len(b2)] += b2
save("lap", y, 0.42)

print("sounds written to", SFX)
