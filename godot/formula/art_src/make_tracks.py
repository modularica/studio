#!/usr/bin/env python3
"""Designs the circuits.

Generates candidate tracks from seeds (a loop of control points with one
forced long straight), checks them (corner radius, the corridors must not
touch, a straight long enough for the pit lane, length) and draws previews.

  python3 art_src/make_tracks.py candidates /tmp/tracks     # previews of the good seeds
  python3 art_src/make_tracks.py export                     # writes scripts/track_data.gd

The game rebuilds the same centripetal Catmull-Rom spline from the control
points in scripts/track.gd, so only the points are exported.
"""
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

HW = 6.5          # half width of the asphalt (m)
STEP = 2.0        # sample spacing (m)


def catmull_rom_closed(ctrl, sub=48):
    """Centripetal Catmull-Rom through closed control points, densely sampled."""
    n = len(ctrl)
    out = []
    for i in range(n):
        p0, p1, p2, p3 = ctrl[(i - 1) % n], ctrl[i], ctrl[(i + 1) % n], ctrl[(i + 2) % n]

        def tj(ti, a, b):
            return ti + max(np.linalg.norm(b - a), 1e-6) ** 0.5
        t0 = 0.0
        t1 = tj(t0, p0, p1)
        t2 = tj(t1, p1, p2)
        t3 = tj(t2, p2, p3)
        for k in range(sub):
            t = t1 + (t2 - t1) * k / sub
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            c = (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2
            out.append(c)
    return np.array(out)


def resample(dense, step=STEP):
    d = np.vstack([dense, dense[:1]])
    seg = np.linalg.norm(np.diff(d, axis=0), axis=1)
    cum = np.concatenate([[0], np.cumsum(seg)])
    L = cum[-1]
    n = int(L // step)
    s = np.linspace(0, L, n, endpoint=False)
    x = np.interp(s, cum, d[:, 0])
    y = np.interp(s, cum, d[:, 1])
    return np.stack([x, y], axis=1), L


def curvature(p, gap=3):
    n = len(p)
    a = p[(np.arange(n) - gap) % n]
    b = p
    c = p[(np.arange(n) + gap) % n]
    ab = b - a
    bc = c - b
    cross = ab[:, 0] * bc[:, 1] - ab[:, 1] * bc[:, 0]
    la = np.linalg.norm(ab, axis=1)
    lb = np.linalg.norm(bc, axis=1)
    lc = np.linalg.norm(c - a, axis=1)
    return 2 * cross / np.maximum(la * lb * lc, 1e-9)


def generate(seed):
    rng = np.random.default_rng(seed)
    K = int(rng.integers(8, 13))
    while True:
        ang = np.sort(rng.uniform(0, 2 * math.pi, K))
        gaps = np.diff(np.concatenate([ang, [ang[0] + 2 * math.pi]]))
        if gaps.min() > 0.3:
            break
    r = 0.6 + 0.4 * rng.random(K)
    # a few deep pulls make hairpins and concave sections
    for _ in range(int(rng.integers(1, 3))):
        r[int(rng.integers(0, K))] *= rng.uniform(0.42, 0.7)
    pts = np.stack([np.cos(ang) * r, np.sin(ang) * r], axis=1)
    aspect = rng.uniform(1.0, 1.9)
    pts[:, 0] *= aspect
    rot = rng.uniform(0, 2 * math.pi)
    R = np.array([[math.cos(rot), -math.sin(rot)], [math.sin(rot), math.cos(rot)]])
    pts = pts @ R.T
    # force a long straight between the two consecutive points that are furthest apart
    d = np.linalg.norm(np.roll(pts, -1, axis=0) - pts, axis=1)
    i = int(np.argmax(d))
    a, c = pts[i], pts[(i + 1) % K]
    mids = [a + (c - a) * t for t in (0.16, 0.39, 0.62, 0.85)]
    pts = np.insert(pts, i + 1, mids, axis=0)
    return pts


def measure(ctrl, target_len):
    dense = catmull_rom_closed(ctrl)
    p, L = resample(dense, 4.0)
    ctrl = ctrl * (target_len / L)
    dense = catmull_rom_closed(ctrl)
    p, L = resample(dense)
    k = curvature(p)
    rad = 1.0 / np.maximum(np.abs(k), 1e-9)
    # corridors must not come close: compare samples far apart along the track
    n = len(p)
    sub = p[::5]
    idx = np.arange(n)[::5]
    diff = sub[:, None, :] - sub[None, :, :]
    dist = np.linalg.norm(diff, axis=2)
    ds = np.abs(idx[:, None] - idx[None, :]) * STEP
    ds = np.minimum(ds, L - ds)
    far = ds > 260
    min_sep = dist[far].min() if far.any() else 1e9
    # longest straight (radius > 700 m)
    straight = rad > 700
    best = run = 0
    best_end = 0
    for j in range(2 * n):
        if straight[j % n]:
            run += 1
            if run > best:
                best = run
                best_end = j
        else:
            run = 0
    best = min(best, n)
    # corners: runs with radius < 160 m
    tight = rad < 160
    corners = 0
    for j in range(n):
        if tight[j] and not tight[j - 1]:
            corners += 1
    slow = 0
    slow_run = rad < 45
    for j in range(n):
        if slow_run[j] and not slow_run[j - 1]:
            slow += 1
    return {
        "ctrl": ctrl, "p": p, "L": L, "min_r": float(rad.min()), "min_sep": float(min_sep),
        "straight": best * STEP, "straight_end": best_end % n, "corners": corners, "slow": slow,
    }


def ok(m):
    return (m["min_r"] >= 15.0 and m["min_sep"] >= 44.0 and m["straight"] >= 460
            and 7 <= m["corners"] <= 13 and m["slow"] >= 1)


def draw(ax, m, title):
    p = m["p"]
    ax.set_aspect("equal")
    ax.axis("off")
    pp = np.vstack([p, p[:1]])
    ax.plot(pp[:, 0], pp[:, 1], color="#333", lw=2.2)
    n = len(p)
    start = (m["straight_end"] - int(m["straight"] / STEP / 2)) % n
    ax.plot(p[start, 0], p[start, 1], "o", color="red", ms=6)
    nxt = p[(start + 5) % n]
    ax.annotate("", xy=nxt, xytext=p[start], arrowprops=dict(arrowstyle="->", color="red"))
    ax.set_title(title, fontsize=8)


def candidates(outdir, count=900, show=48):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    os.makedirs(outdir, exist_ok=True)
    good = []
    for seed in range(count):
        ctrl = generate(seed)
        target = 2500 + (seed * 37 % 800)
        m = measure(ctrl, target)
        if ok(m):
            good.append((seed, m))
    print(f"{len(good)} good of {count}")
    cols = 8
    for page in range(0, min(len(good), show * 4), show):
        chunk = good[page:page + show]
        rows = (len(chunk) + cols - 1) // cols
        fig, axes = plt.subplots(rows, cols, figsize=(cols * 2.6, rows * 2.6))
        for ax in np.array(axes).ravel():
            ax.axis("off")
        for ax, (seed, m) in zip(np.array(axes).ravel(), chunk):
            draw(ax, m, f"#{seed} {m['L']:.0f}m r{m['min_r']:.0f} c{m['corners']} s{m['slow']}")
        fig.tight_layout()
        fig.savefig(os.path.join(outdir, f"cands-{page // show}.png"), dpi=70)
        plt.close(fig)


# chosen circuits: seed, length, name, place
CHOSEN = [
    (842, 2750, "Port Azul", "Portugal", {"theme": "coast"}),
    (818, 2650, "Pinewood Park", "Austria", {"theme": "forest"}),
    (495, 2750, "Sable Ring", "Morocco", {"theme": "desert"}),
    (382, 2600, "Bellamare Streets", "Italy", {"theme": "city"}),
    (232, 2700, "Highland Ring", "Scotland", {"theme": "park"}),
    (322, 2700, "Yamakawa", "Japan", {"theme": "blossom"}),
    (721, 2550, "Bosphorus Park", "Turkey", {"theme": "coast"}),
]


def racing_line(p, coarse=5, iters=4000):
    """Minimum-curvature line inside the corridor; offsets along the right normal."""
    n = len(p)
    t = np.roll(p, -1, axis=0) - np.roll(p, 1, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    nrm = np.stack([-t[:, 1], t[:, 0]], axis=1)
    idx = np.arange(0, n, coarse)
    P = p[idx]
    N = nrm[idx]
    m = len(P)
    o = np.zeros(m)
    b = HW - 1.7
    for _ in range(iters):
        R = P + o[:, None] * N
        T = (-np.roll(R, 2, axis=0) + 4 * np.roll(R, 1, axis=0) + 4 * np.roll(R, -1, axis=0) - np.roll(R, -2, axis=0)) / 6.0
        want = np.einsum("ij,ij->i", T - P, N)
        o = np.clip(o + 0.6 * (want - o), -b, b)
    return o


def export():
    lines = ["# Generated by art_src/make_tracks.py — do not edit by hand.",
             "class_name TrackData", "", "const TRACKS := ["]
    for seed, length, name, place, extra in CHOSEN:
        ctrl = generate(seed)
        m = measure(ctrl, length)
        c = m["ctrl"]
        # start/finish sits in the middle of the longest straight: rotate the points so
        # the game knows where it is (index of the sample) via "start" in metres.
        n = len(m["p"])
        start = (m["straight_end"] - int(m["straight"] / STEP / 2)) % n
        pts = ", ".join(f"Vector2({x:.2f}, {y:.2f})" for x, y in c)
        p = np.roll(m["p"], -start, axis=0)
        line = racing_line(p)
        line_txt = ", ".join(f"{v:.2f}" for v in line)
        lines.append("\t{")
        lines.append(f'\t\t"name": "{name}", "place": "{place}", "seed": {seed},')
        lines.append(f'\t\t"start": {start * STEP:.1f}, "straight": {m["straight"]:.0f},')
        for k, v in extra.items():
            lines.append(f'\t\t"{k}": {v!r},'.replace("'", '"'))
        lines.append(f"\t\t\"ctrl\": [{pts}],")
        lines.append(f"\t\t\"line\": [{line_txt}],")
        lines.append("\t},")
        print(f"{name}: {m['L']:.0f} m, min r {m['min_r']:.0f}, sep {m['min_sep']:.0f}, straight {m['straight']:.0f}, corners {m['corners']}")
    lines.append("]")
    with open(os.path.join(ROOT, "scripts", "track_data.gd"), "w") as f:
        f.write("\n".join(lines) + "\n")


if __name__ == "__main__":
    if sys.argv[1] == "candidates":
        candidates(sys.argv[2] if len(sys.argv) > 2 else "/tmp/tracks")
    elif sys.argv[1] == "export":
        export()
