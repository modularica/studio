'use strict';
/* Music, effects and Pufu's voice. No audio files: everything is synthesized in the browser.
   The theme is built on two falling notes (G-E), as if calling "Pu-fu!"; every room plays it on other instruments. */

const Snd = (() => {
  let ctx = null,
    out,
    music,
    fx,
    voice,
    verb,
    noise,
    muted = false;
  let song = null,
    bus = null,
    step = 0,
    nextAt = 0,
    t0 = 0,
    timer = 0,
    lift = 0,
    liftNext = 0,
    mood = 1,
    wash = null,
    rub = null;
  const now = () => ctx.currentTime;
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = n => SEMI[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) + 12 * (+n.slice(-1) + 1);

  /* ---------- setup ---------- */
  function init(given) {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!given && !AC) return null;
    ctx = given || new AC({ latencyHint: 'interactive' });
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (e) {
      /* older browser */
    }
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.9;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -12;
    limit.knee.value = 10;
    limit.ratio.value = 6;
    limit.attack.value = 0.003;
    limit.release.value = 0.16;
    const mk = v => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(limit);
      return g;
    };
    music = mk(0.5);
    fx = mk(0.85);
    voice = mk(0.72);
    limit.connect(out);
    out.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 1.9),
      ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let y = 0;
      for (let i = 0; i < len; i++) {
        const u = i / len;
        y += (Math.random() * 2 - 1 - y) * lerp(0.75, 0.16, u);
        d[i] = y * (1 - u) ** 3.1;
      }
    }
    verb = ctx.createConvolver();
    verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.75;
    verb.connect(wet);
    wet.connect(limit);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    wash = loopNoise('bandpass', 1500, 0.5);
    rub = loopNoise('bandpass', 2600, 1.6);
    return ctx;
  }
  function loopNoise(type, f, q) {
    const s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.value = 0;
    s.connect(b);
    b.connect(g);
    g.connect(fx);
    s.start();
    return { g, b };
  }
  const env = (p, t, v, a, d, end = 0.0001) => {
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(v, t + a);
    p.exponentialRampToValueAtTime(end, t + a + d);
  };
  function osc(type, f, t, stop) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.start(t);
    o.stop(stop);
    return o;
  }
  function filt(type, f, q = 0.8) {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }
  function send(node, dest, rev) {
    node.connect(dest);
    if (rev) {
      const s = ctx.createGain();
      s.gain.value = rev;
      node.connect(s);
      s.connect(verb);
    }
  }
  function hiss(t, dur, type, f, q, v, dest, rev = 0, f2) {
    const s = ctx.createBufferSource(),
      b = filt(type, f, q),
      g = ctx.createGain();
    s.buffer = noise;
    if (f2) {
      b.frequency.setValueAtTime(f, t);
      b.frequency.exponentialRampToValueAtTime(f2, t + dur);
    }
    env(g.gain, t, v, Math.min(0.004, dur * 0.2), dur);
    s.connect(b);
    b.connect(g);
    send(g, dest, rev);
    s.start(t, Math.random() * 1.5, dur + 0.06);
  }
  function blip(t, f1, f2, dur, v, dest = fx, type = 'sine', rev = 0) {
    const o = osc(type, f1, t, t + dur + 0.05),
      g = ctx.createGain();
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g.gain, t, v, 0.004, dur);
    o.connect(g);
    send(g, dest, rev);
  }

  /* ---------- instruments ---------- */
  const PLUCK = {};
  const I = {
    bell(t, m, v = 0.2, d, rev = 0.35, long = 1) {
      const f = hz(m),
        dur = clamp(1.5 - (m - 72) * 0.025, 0.6, 1.7) * long,
        o = osc('sine', f, t, t + dur + 0.1),
        k = osc('sine', f * 3.52, t, t + 0.3),
        kg = ctx.createGain(),
        g = ctx.createGain(),
        o2 = osc('sine', f * 2, t, t + 0.6),
        g2 = ctx.createGain();
      kg.gain.setValueAtTime(f * 1.25, t);
      kg.gain.exponentialRampToValueAtTime(1, t + 0.2);
      k.connect(kg);
      kg.connect(o.frequency);
      env(g.gain, t, v, 0.003, dur);
      env(g2.gain, t, v * 0.16, 0.003, 0.5);
      o.connect(g);
      o2.connect(g2);
      send(g, d, rev);
      g2.connect(d);
    },
    pluck(t, m, v = 0.3, d, rev = 0.12) {
      if (!PLUCK[m]) {
        const sr = ctx.sampleRate,
          f = hz(m),
          N = Math.max(2, Math.round(sr / f + 0.5)),
          len = Math.floor(sr * 1.1),
          b = ctx.createBuffer(1, len, sr),
          x = b.getChannelData(0),
          line = new Float32Array(N),
          r = seeded(m * 131 + 5);
        let y = 0;
        for (let i = 0; i < N; i++) {
          y += (r() * 2 - 1 - y) * 0.55;
          line[i] = y;
        }
        for (let i = 0, p = 0; i < len; i++) {
          const q = (p + 1) % N;
          x[i] = line[p];
          line[p] = (line[p] + line[q]) * 0.5 * 0.9955;
          p = q;
        }
        PLUCK[m] = { b, rate: f / (sr / (N - 0.5)) };
      }
      const s = ctx.createBufferSource(),
        g = ctx.createGain();
      s.buffer = PLUCK[m].b;
      s.playbackRate.value = PLUCK[m].rate;
      env(g.gain, t, v * 1.5, 0.002, 0.85);
      s.connect(g);
      send(g, d, rev);
      s.start(t);
    },
    marimba(t, m, v = 0.3, d, rev = 0.2) {
      const f = hz(m),
        o = osc('sine', f, t, t + 0.6),
        o2 = osc('sine', f * 3.98, t, t + 0.14),
        g = ctx.createGain(),
        g2 = ctx.createGain();
      env(g.gain, t, v, 0.003, 0.48);
      env(g2.gain, t, v * 0.3, 0.002, 0.08);
      o.connect(g);
      o2.connect(g2);
      send(g, d, rev);
      g2.connect(d);
    },
    whistle(t, m, v = 0.16, d, dur = 0.3) {
      const f = hz(m),
        e = t + dur,
        o = osc('sine', f * 0.97, t, e + 0.12),
        g = ctx.createGain(),
        l = osc('sine', 5.6, t, e + 0.12),
        lg = ctx.createGain(),
        o2 = osc('triangle', f * 0.97, t, e + 0.12),
        g2 = ctx.createGain();
      for (const q of [o, o2]) q.frequency.exponentialRampToValueAtTime(f, t + 0.045);
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(f * 0.009, t + Math.min(0.3, dur));
      l.connect(lg);
      lg.connect(o.frequency);
      lg.connect(o2.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.028);
      g.gain.setValueAtTime(v * 0.9, Math.max(t + 0.03, e - 0.03));
      g.gain.linearRampToValueAtTime(0.0001, e + 0.07);
      g2.gain.value = 0.16;
      o.connect(g);
      o2.connect(g2);
      g2.connect(g);
      send(g, d, 0.3);
      hiss(t, Math.min(0.09, dur), 'bandpass', f, 9, v * 0.3, d);
    },
    reed(t, m, v = 0.16, d, dur = 0.2) {
      const f = hz(m),
        e = t + dur,
        o = osc('square', f, t, e + 0.1),
        b = filt('lowpass', 900, 1.2),
        g = ctx.createGain();
      b.frequency.setValueAtTime(700, t);
      b.frequency.linearRampToValueAtTime(2100, t + 0.04);
      b.frequency.linearRampToValueAtTime(1300, e);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.014);
      g.gain.setValueAtTime(v * 0.85, Math.max(t + 0.016, e - 0.02));
      g.gain.linearRampToValueAtTime(0.0001, e + 0.05);
      o.connect(b);
      b.connect(g);
      send(g, d, 0.16);
    },
    tuba(t, m, v = 0.3, d, dur = 0.22) {
      const f = hz(m),
        e = t + dur,
        o = osc('sawtooth', f, t, e + 0.1),
        o2 = osc('sine', f, t, e + 0.1),
        b = filt('lowpass', 300, 2),
        g = ctx.createGain();
      b.frequency.setValueAtTime(220, t);
      b.frequency.linearRampToValueAtTime(820, t + 0.05);
      b.frequency.exponentialRampToValueAtTime(240, e);
      env(g.gain, t, v, 0.018, dur + 0.04);
      o.connect(b);
      b.connect(g);
      o2.connect(g);
      send(g, d, 0.06);
    },
    bass(t, m, v = 0.35, d, dur = 0.3) {
      const f = hz(m),
        o = osc('triangle', f, t, t + dur + 0.15),
        o2 = osc('sine', f * 2, t, t + dur + 0.15),
        g = ctx.createGain(),
        g2 = ctx.createGain();
      g2.gain.value = 0.3;
      env(g.gain, t, v, 0.006, dur + 0.08);
      o.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(d);
    },
    pad(t, notes, v = 0.05, d, dur = 2) {
      const b = filt('lowpass', 1100, 0.5),
        g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + dur * 0.3);
      g.gain.setValueAtTime(v, t + dur * 0.7);
      g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.12);
      for (const m of notes)
        for (const c of [-5, 5]) {
          const o = osc('triangle', hz(m), t, t + dur * 1.15);
          o.detune.value = c;
          o.connect(b);
        }
      b.connect(g);
      send(g, d, 0.5);
    },
    kick(t, v = 0.4, d) {
      blip(t, 150, 52, 0.15, v, d);
      hiss(t, 0.012, 'lowpass', 900, 0.7, v * 0.25, d);
    },
    snap(t, v = 0.12, d) {
      hiss(t, 0.055, 'bandpass', 1900, 1.8, v * 1.9, d, 0.25);
      hiss(t + 0.009, 0.03, 'bandpass', 2600, 1.5, v, d);
    },
    shaker(t, v = 0.05, d) {
      hiss(t, 0.05, 'highpass', 6200, 0.7, v, d);
    },
    wood(t, f = 900, v = 0.1, d) {
      blip(t, f * 1.04, f, 0.06, v, d);
      blip(t, f * 2.4, f * 2.3, 0.025, v * 0.4, d);
    }
  };

  /* ---------- songs ---------- */
  const CH = {
    C: [48, [60, 64, 67, 72]],
    Cmaj7: [48, [60, 64, 67, 71]],
    Am7: [45, [60, 64, 67, 69]],
    Dm7: [50, [62, 65, 69, 72]],
    G7: [43, [62, 65, 67, 71]],
    G: [43, [62, 67, 71, 74]],
    Em7: [52, [62, 64, 67, 71]],
    A7: [45, [61, 64, 67, 69]],
    F: [53, [60, 65, 69, 72]],
    Fmaj7: [53, [60, 64, 65, 69]],
    F5: [53, [57, 60, 65, 69]],
    C7: [48, [58, 60, 64, 67]],
    Bb: [46, [58, 62, 65, 70]],
    Bdim: [47, [59, 62, 65, 68]]
  };
  const A = [
    'G5:2 E5:2 C5 D5 E5:2',
    'G5:2 E5:2 r E5 D5 C5',
    'A5:2 F5:2 D5 E5 F5:2',
    'A5 G5 F5 D5 B4:2 G4:2',
    'G5:2 E5:2 C5 D5 E5:2',
    'G5:2 B5:2 A5 G5 E5 C#5',
    'D5 F5 A5:2 G5 F5 D5 B4',
    'C5:3 G4 C5:2 r:2'
  ];
  const B = [
    'C6:2 A5:2 F5 G5 A5:2',
    'B5:2 G5:2 D5 G5 B5:2',
    'G5:2 E5:2 B4 D5 E5:2',
    'A5:3 G5 E5:2 C5:2',
    'F5:2 A5:2 G5 F5 E5 F5',
    'G5:2 D5:2 F5 E5 D5 B4',
    'C5 E5 G5:2 C6:4',
    'r:2 G5:2 F5:2 D5:2'
  ];
  const Ac = ['C', 'Am7', 'Dm7', 'G7', 'C', 'Em7 A7', 'Dm7 G7', 'C'],
    Bc = ['F', 'G', 'Em7', 'Am7', 'Dm7', 'G7', 'C', 'C G7'];

  const SONGS = {
    home: {
      bpm: 104,
      swing: 0.6,
      chords: [...Ac, ...Bc],
      mel: [...A, ...B],
      play(c) {
        const { i, t, bar, root, notes, d, n, len } = c,
          b = bar >= 8,
          full = mood > 0.34;
        if (i % 4 === 0) I.bass(t, i ? root + (c.two ? 0 : 7) - (root > 50 ? 12 : 0) : root, 0.4, d, 0.3);
        if (i === 2 || i === 6) notes.forEach((m, k) => I.pluck(t + k * 0.011, m, 0.17, d));
        if (i === 3 || i === 7)
          [...notes]
            .reverse()
            .slice(0, 3)
            .forEach((m, k) => I.pluck(t + k * 0.01, m, 0.085, d));
        if (i === 0) I.pluck(t, notes[0], 0.14, d);
        if (full) {
          I.shaker(t, i % 2 ? 0.03 : 0.05, d);
          if (i === 2 || i === 6) I.snap(t, 0.075, d);
          if (i === 0 || i === 4) I.kick(t, 0.24, d);
          if (i === 7 && bar % 4 === 3) I.wood(t, 1100, 0.07, d);
        }
        if (n) {
          if (b) {
            I.bell(t, n, 0.15, d, 0.3);
            if (len > 1) I.marimba(t, n - 12, 0.1, d);
          } else {
            I.whistle(t, n, 0.125, d, c.sec(len) * 0.86);
            if (len === 2 && i < 4) I.bell(t, n + 12, 0.045, d, 0.5);
          }
        }
        if (b && i === 0) I.pad(t, notes.slice(0, 3), 0.045, d, c.sec(8));
      }
    },
    kitchen: {
      bpm: 118,
      swing: 0.56,
      chords: ['F5', 'F5', 'C7', 'C7', 'F5', 'Bb Bdim', 'F5 C7', 'F5'],
      mel: [
        'F5 A5 C6 A5 F5 A5 C6:2',
        'A5 G5 F5 E5 F5:2 C5:2',
        'E5 G5 Bb5 G5 E5 G5 Bb5:2',
        'A5 G5 F5 D5 E5:2 C5:2',
        'F5 A5 C6 A5 D6 C6 A5 F5',
        'D5 F5 Bb5 F5 D6:2 B5:2',
        'C6 A5 F5:2 G5 A5 Bb5 G5',
        'F5:2 C5:2 F5:2 r:2'
      ],
      play(c) {
        const { i, t, bar, root, notes, d, n, len, round } = c;
        const low = root > 50 ? root - 12 : root,
          alt = low + 7 > 50 ? low - 5 : low + 7;
        if (i % 4 === 0) I.tuba(t, i && !c.two ? alt : low, 0.24, d, 0.2);
        if (i === 2 || i === 6) notes.forEach((m, k) => I.pluck(t + k * 0.006, m, 0.13, d, 0.05));
        I.shaker(t, i % 2 ? 0.022 : 0.036, d);
        if (i === 2 || i === 6) I.snap(t, 0.05, d);
        if ([0, 3, 6].includes(i)) I.wood(t, [980, 1240, 820][bar % 3], 0.06, d);
        if (bar % 4 === 3 && i > 5) I.wood(t, 1500 + i * 60, 0.05, d);
        if (n) {
          if (round % 2) {
            I.marimba(t, n, 0.22, d);
            if (len > 1) I.bell(t, n + 12, 0.05, d);
          } else {
            I.reed(t, n - 12, 0.13, d, c.sec(len) * 0.55);
            I.marimba(t, n, 0.08, d);
          }
        }
      }
    },
    bath: {
      bpm: 84,
      swing: 0.5,
      chords: ['Fmaj7', 'Em7', 'Dm7', 'G', 'Fmaj7', 'Em7 A7', 'Dm7 G7', 'Cmaj7'],
      mel: [
        'A5:3 G5 E5:4',
        'G5:3 E5 D5:4',
        'F5:3 E5 C5:2 A4:2',
        'D5:4 B4:2 G4:2',
        'A5:3 G5 E5:2 C6:2',
        'B5:2 G5:2 C#5:2 E5:2',
        'F5:2 A5:2 G5:2 D5:2',
        'E5:6 r:2'
      ],
      play(c) {
        const { i, t, root, notes, d, n } = c,
          arp = [0, 1, 2, 3, 2, 1, 2, 3];
        I.marimba(t, notes[arp[i]], i % 4 ? 0.1 : 0.15, d, 0.45);
        if (i % 4 === 0) I.bass(t, root, 0.3, d, 0.6);
        if (i === 0) I.pad(t, notes, 0.05, d, c.sec(8));
        if (n) I.bell(t, n, 0.13, d, 0.6, 1.3);
        if (i % 2 && Math.random() < 0.3) blip(t + 0.02, rnd(500, 900), rnd(1200, 1900), 0.05, 0.035, d, 'sine', 0.5);
        I.shaker(t, i % 2 ? 0.012 : 0.02, d);
      }
    },
    clouds: {
      bpm: 142,
      swing: 0.5,
      chords: Bc.slice(0, 7).concat('C').concat(Bc),
      mel: [...B.slice(0, 7), 'r:4 E5 F5 G5 A5', ...B],
      play(c) {
        const { i, t, bar, root, notes, d, n, len, half } = c,
          low = root > 50 ? root - 12 : root;
        I.bass(t, low + (i % 2 ? 12 : 0), i % 2 ? 0.17 : 0.3, d, 0.13);
        if (i % 2 === 0) I.kick(t, 0.34, d);
        if (i === 2 || i === 6) I.snap(t, 0.11, d);
        I.shaker(t, i % 2 ? 0.06 : 0.028, d);
        for (let k = 0; k < 2; k++) I.pluck(t + k * half, notes[(i * 2 + k) % 4] + 12, 0.075, d, 0.25);
        if (n) {
          if (bar >= 8) {
            I.reed(t, n - 12, 0.085, d, c.sec(len) * 0.8);
            I.bell(t, n, 0.1, d, 0.3);
          } else I.whistle(t, n, 0.12, d, c.sec(len) * 0.82);
        }
        if (i === 0) I.pad(t, notes.slice(0, 3), 0.04, d, c.sec(8));
      }
    },
    sleep: {
      bpm: 60,
      swing: 0.5,
      chords: Ac,
      mel: A,
      play(c) {
        const { i, t, root, notes, d, n, len } = c;
        if (i === 0) I.pad(t, notes.slice(0, 3), 0.055, d, c.sec(8));
        if (i % 4 === 0) I.bass(t, root, 0.16, d, 0.9);
        if (i % 2 === 0) I.bell(t, notes[(i / 2) % 4], 0.035, d, 0.7);
        if (n) I.bell(t, n, len > 1 ? 0.1 : 0.075, d, 0.8, 1.5);
      }
    }
  };
  for (const k in SONGS) {
    const s = SONGS[k];
    s.events = {};
    s.mel.forEach((bar, b) => {
      let p = b * 8;
      for (const tok of bar.split(' ')) {
        const [n, l = 1] = tok.split(':');
        if (n !== 'r') s.events[p] = [midi(n), +l];
        p += +l;
      }
    });
    s.steps = s.chords.length * 8;
  }
  function tick() {
    if (!song || !ctx) return;
    if (nextAt < now() - 0.3) nextAt = now() + 0.05;
    while (nextAt < now() + 0.2) {
      playStep(step, nextAt);
      step++;
      nextAt += 30 / song.bpm;
    }
  }
  function playStep(n, at) {
    const s = song,
      spb = 60 / s.bpm,
      k = n % s.steps,
      bar = Math.floor(k / 8),
      i = k % 8;
    if (i === 0) lift = liftNext;
    const names = s.chords[bar].split(' '),
      ch = CH[names[names.length > 1 && i >= 4 ? 1 : 0]],
      e = s.events[k];
    const sw = t8 => (Math.floor(t8 / 2) + (t8 % 2 ? s.swing : 0)) * spb,
      t = at - (i * spb) / 2 + sw(i);
    s.play({
      i,
      bar,
      t,
      d: bus,
      root: ch[0] + lift,
      notes: ch[1].map(m => m + lift),
      two: names.length > 1,
      n: e && e[0] + lift,
      len: e && e[1],
      sec: l => (l * spb) / 2,
      half: spb / 4,
      round: Math.floor(n / s.steps)
    });
  }
  function play(name) {
    if (!ctx) return;
    const s = SONGS[name];
    if (song === s) return;
    if (bus) {
      const old = bus;
      old.gain.cancelScheduledValues(now());
      old.gain.setValueAtTime(old.gain.value, now());
      old.gain.linearRampToValueAtTime(0, now() + 0.35);
      setTimeout(() => old.disconnect(), 900);
    }
    song = s || null;
    if (!s) {
      bus = null;
      return;
    }
    bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(music);
    step = 0;
    lift = liftNext = 0;
    nextAt = t0 = now() + 0.16;
    clearInterval(timer);
    timer = setInterval(tick, 50);
    tick();
  }
  function beat() {
    return song && ctx && ctx.state === 'running' ? Math.max(0, ((now() - (ctx.outputLatency || 0.02) - t0) * song.bpm) / 60) : null;
  }
  function duck(dur = 0.4, to = 0.3) {
    const g = music.gain,
      t = now();
    g.cancelScheduledValues(t);
    g.setTargetAtTime(to, t, 0.03);
    g.setTargetAtTime(0.5, t + dur, 0.14);
  }

  /* ---------- Pufu's voice: he babbles his own name ---------- */
  const VOW = {
    u: [380, 950, 2500],
    o: [520, 1000, 2600],
    a: [860, 1380, 2800],
    e: [570, 2050, 2900],
    i: [340, 2500, 3300],
    y: [420, 1500, 2600],
    m: [290, 1100, 2300]
  };
  function syl(t, o) {
    const { c = '', v = 'u', v2 = v, d = 0.13, p = 270, p2 = p, g = 1 } = o;
    let s = t;
    if (c === 'p') {
      hiss(t, 0.022, 'bandpass', 700, 0.9, 0.3 * g, voice);
      hiss(t, 0.03, 'lowpass', 400, 0.7, 0.35 * g, voice);
      s = t + 0.014;
    }
    if (c === 'f') {
      hiss(t, 0.1, 'bandpass', 4200, 0.6, 0.085 * g, voice);
      s = t + 0.072;
    }
    if (c === 'h') {
      hiss(t, 0.07, 'bandpass', VOW[v][1], 1.4, 0.12 * g, voice);
      s = t + 0.034;
    }
    if (c === 'm' || c === 'n') {
      syl(t, { v: 'm', d: 0.05, p, p2: p, g: g * 0.7 });
      s = t + 0.05;
    }
    const e = s + d,
      src = osc('sawtooth', p, s, e + 0.08),
      vib = osc('sine', 6.2, s, e + 0.08),
      vg = ctx.createGain(),
      am = ctx.createGain(),
      mixr = ctx.createGain();
    src.frequency.linearRampToValueAtTime(p2, e);
    vg.gain.value = p * 0.012;
    vib.connect(vg);
    vg.connect(src.frequency);
    VOW[v].forEach((f, i) => {
      const b = filt('bandpass', f, [5.5, 9, 10][i]),
        q = ctx.createGain();
      q.gain.value = [1, 0.5, 0.16][i];
      b.frequency.setValueAtTime(f, s);
      b.frequency.linearRampToValueAtTime(VOW[v2][i], e);
      src.connect(b);
      b.connect(q);
      q.connect(mixr);
    });
    const body = filt('lowpass', p * 1.6, 0.7),
      bg = ctx.createGain();
    bg.gain.value = 0.22;
    src.connect(body);
    body.connect(bg);
    bg.connect(mixr);
    am.gain.setValueAtTime(0.0001, s);
    am.gain.linearRampToValueAtTime(0.5 * g, s + Math.min(0.022, d * 0.3));
    am.gain.setValueAtTime(0.44 * g, Math.max(s + 0.023, e - 0.035));
    am.gain.linearRampToValueAtTime(0.0001, e + 0.05);
    mixr.connect(am);
    send(am, voice, 0.12);
    return e;
  }
  const say = (list, gap = 0.012) => {
    if (!ctx) return;
    let t = now() + 0.02;
    for (const s of list) {
      if (s.w) {
        t += s.w;
        continue;
      }
      t = syl(t, s) + gap;
    }
    duck(t - now());
  };
  const r1 = k => k * rnd(0.96, 1.05);
  const TALK = {
    hello: () =>
      say([
        { c: 'p', v: 'u', d: 0.12, p: r1(280), p2: 320 },
        { c: 'f', v: 'u', d: 0.2, p: r1(350), p2: 430 }
      ]),
    happy: () =>
      say([
        { c: 'p', v: 'u', d: 0.08, p: r1(330), p2: 350 },
        { c: 'f', v: 'u', d: 0.08, p: r1(390), p2: 400 },
        { c: 'f', v: 'u', d: 0.19, p: r1(470), p2: 540 }
      ]),
    ask: () =>
      say([
        { c: 'p', v: 'u', d: 0.12, p: r1(290), p2: 280 },
        { c: 'f', v: 'u', d: 0.22, p: r1(290), p2: 440 }
      ]),
    sad: () =>
      say([
        { c: 'p', v: 'u', d: 0.2, p: r1(300), p2: 280, g: 1.25 },
        { c: 'f', v: 'u', d: 0.42, p: r1(290), p2: 190, g: 1.4 }
      ]),
    nope: () => say([{ v: 'y', d: 0.1, p: r1(300), p2: 290, g: 1.3 }, { w: 0.04 }, { c: 'h', v: 'y', d: 0.2, p: r1(270), p2: 200, g: 1.4 }]),
    puff: () =>
      say([
        { c: 'p', v: 'o', d: 0.12, p: r1(270), p2: 210, g: 1.5 },
        { c: 'f', v: 'y', d: 0.06, p: 200, p2: 170, g: 1 }
      ]),
    giggle: () =>
      say(
        [0, 1, 2, 3, 4].map(i => ({ c: 'h', v: 'i', d: 0.055, p: r1(470 - i * 22 + (i % 2) * 40), p2: 430 - i * 20, g: 1.25 })),
        0.02
      ),
    mmm: () =>
      say(
        [
          { v: 'm', d: 0.42, p: r1(250), p2: 330, g: 0.8 },
          { v: 'm', d: 0.2, p: 330, p2: 270, g: 0.7 }
        ],
        -0.03
      ),
    bite: () =>
      say([
        { c: 'h', v: 'a', d: 0.1, p: r1(280), p2: 310, g: 1.5 },
        { v: 'm', d: 0.07, p: 300, p2: 260, g: 0.7 }
      ]),
    chew: () =>
      say([
        { c: 'm', v: 'a', d: 0.08, p: r1(290), p2: 270, g: 1.2 },
        { v: 'm', d: 0.05, p: 260, p2: 250, g: 0.9 }
      ]),
    yawn: () =>
      say(
        [
          { c: 'h', v: 'a', v2: 'o', d: 0.7, p: 230, p2: 390, g: 1.15 },
          { v: 'o', v2: 'u', d: 0.5, p: 390, p2: 180, g: 1 }
        ],
        -0.05
      ),
    hop: () =>
      say([
        { c: 'h', v: 'o', d: 0.1, p: r1(320), p2: 380 },
        { c: 'p', v: 'a', d: 0.17, p: r1(440), p2: 480 }
      ]),
    ooh: () => say([{ v: 'o', v2: 'u', d: 0.34, p: 330, p2: 500 }]),
    sing: () =>
      say(
        [67, 64, 67, 69, 67, 64].map((m, i) => ({ c: i % 2 ? 'f' : 'p', v: 'u', d: 0.17, p: hz(m), p2: hz(m), g: 0.8 })),
        0.04
      )
  };

  /* ---------- effects ---------- */
  const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];
  const FX = {
    tap: t => {
      blip(t, 760, 430, 0.08, 0.34);
      hiss(t, 0.016, 'lowpass', 2600, 0.7, 0.3, fx);
    },
    whoosh: t => {
      hiss(t, 0.36, 'bandpass', 600, 0.8, 0.34, fx, 0.2, 2800);
      blip(t, 330, 660, 0.17, 0.2, fx, 'triangle', 0.2);
    },
    pop: (t, k = 1) => blip(t, 420 * k, 1250 * k, 0.08, 0.34),
    crunch: t => {
      for (let i = 0; i < 7; i++) {
        const a = t + i * 0.012 + rnd(0.007);
        hiss(a, rnd(0.012, 0.028), 'bandpass', rnd(1700, 5200), 1.3, rnd(0.5, 0.95), fx);
      }
      blip(t, 330, 160, 0.07, 0.4);
    },
    squish: t => {
      for (let i = 0; i < 4; i++) {
        const a = t + i * 0.022;
        blip(a, rnd(380, 620), rnd(800, 1300), 0.035, 0.24);
      }
      hiss(t, 0.1, 'bandpass', 1000, 1.1, 0.8, fx, 0, 2400);
      blip(t, 320, 150, 0.07, 0.36);
    },
    slurp: t => {
      hiss(t, 0.36, 'bandpass', 480, 2.4, 1.5, fx, 0, 2100);
      const o = osc('triangle', 260, t, t + 0.4),
        g = ctx.createGain();
      o.frequency.exponentialRampToValueAtTime(780, t + 0.34);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.17, t + 0.06);
      g.gain.linearRampToValueAtTime(0.12, t + 0.28);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.36);
      o.connect(g);
      g.connect(fx);
    },
    gulp: t => {
      blip(t, 560, 230, 0.1, 0.46);
      blip(t + 0.09, 250, 500, 0.12, 0.4);
    },
    growl: t => {
      const o = osc('sawtooth', 92, t, t + 0.9),
        b = filt('lowpass', 420, 6),
        g = ctx.createGain(),
        l = osc('sine', 9, t, t + 0.9),
        lg = ctx.createGain();
      lg.gain.value = 26;
      l.connect(lg);
      lg.connect(o.frequency);
      b.frequency.setValueAtTime(380, t);
      b.frequency.linearRampToValueAtTime(980, t + 0.35);
      b.frequency.linearRampToValueAtTime(360, t + 0.8);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.3, t + 0.12);
      g.gain.linearRampToValueAtTime(0.14, t + 0.4);
      g.gain.linearRampToValueAtTime(0.26, t + 0.58);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.85);
      o.connect(b);
      b.connect(g);
      g.connect(fx);
    },
    squeak: t => {
      const f = rnd(900, 1500),
        o = osc('sine', f, t, t + 0.16),
        g = ctx.createGain();
      o.frequency.linearRampToValueAtTime(f * rnd(1.15, 1.5), t + 0.05);
      o.frequency.linearRampToValueAtTime(f * 0.85, t + 0.11);
      env(g.gain, t, 0.13, 0.012, 0.12);
      o.connect(g);
      g.connect(fx);
    },
    bubble: t => blip(t, rnd(420, 700), rnd(1200, 2100), 0.055, 0.22, fx, 'sine', 0.2),
    bounce: (t, n = 0) => {
      const m = PENTA[(n % 8) + Math.min(4, Math.floor(n / 8))] + 12;
      blip(t, hz(m) * 0.5, hz(m), 0.14, 0.16, fx, 'triangle', 0.15);
      I.marimba(t, m, 0.3, fx, 0.25);
      hiss(t, 0.05, 'lowpass', 900, 0.8, 0.22, fx);
    },
    boing: t => {
      const o = osc('triangle', 210, t, t + 0.5),
        g = ctx.createGain(),
        l = osc('sine', 15, t, t + 0.5),
        lg = ctx.createGain();
      o.frequency.exponentialRampToValueAtTime(880, t + 0.3);
      lg.gain.setValueAtTime(70, t);
      lg.gain.linearRampToValueAtTime(0, t + 0.42);
      l.connect(lg);
      lg.connect(o.frequency);
      env(g.gain, t, 0.26, 0.006, 0.42);
      o.connect(g);
      send(g, fx, 0.2);
    },
    honey: (t, n = 0) => {
      const m = PENTA[(n + 3) % 8] + 12;
      I.bell(t, m, 0.2, fx, 0.4);
      I.bell(t + 0.07, m + 7, 0.17, fx, 0.4);
      blip(t, 480, 1300, 0.06, 0.1);
    },
    fall: t => {
      const o = osc('sine', 940, t, t + 1),
        g = ctx.createGain();
      o.frequency.exponentialRampToValueAtTime(170, t + 0.85);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.03);
      g.gain.linearRampToValueAtTime(0.12, t + 0.7);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g);
      send(g, fx, 0.2);
    },
    thud: t => {
      blip(t, 210, 70, 0.22, 0.5);
      blip(t, 420, 140, 0.14, 0.32, fx, 'triangle');
      hiss(t, 0.24, 'lowpass', 2400, 0.7, 0.95, fx, 0.2, 320);
    },
    pat: t => {
      hiss(t, 0.1, 'bandpass', 1500, 0.9, 0.9, fx, 0, 500);
      blip(t, 520, 250, 0.11, 0.3, fx, 'triangle');
    },
    fanfare: t => {
      [72, 76, 79, 84].forEach((m, i) => {
        I.bell(t + i * 0.085, m, 0.19, fx, 0.5);
        I.pluck(t + i * 0.085, m - 12, 0.24, fx, 0.2);
      });
      [76, 79, 84].forEach(m => I.bell(t + 0.42, m, 0.13, fx, 0.6));
      for (let i = 0; i < 6; i++) I.shaker(t + 0.34 + i * 0.05, 0.05, fx);
    },
    lamp: t => {
      hiss(t, 0.008, 'highpass', 2500, 0.8, 0.5, fx);
      blip(t, 900, 300, 0.02, 0.24, fx, 'square');
      hiss(t + 0.05, 0.007, 'highpass', 3200, 0.8, 0.3, fx);
    },
    heart: (t, n = 0) => {
      const m = [76, 79, 81, 84, 88][n % 5];
      I.bell(t, m, 0.15, fx, 0.5);
      I.bell(t + 0.09, m + 5, 0.12, fx, 0.5);
    },
    star: (t, n = 0) => I.bell(t, PENTA[n % PENTA.length] + 12, 0.17, fx, 0.9, 1.7),
    stitch: (t, n = 0) => I.pluck(t, PENTA[n % PENTA.length] + 12, 0.26, fx, 0.1),
    duck: t => {
      [0, 0.13].forEach((a, i) => {
        const s = t + a,
          f = i ? 760 : 980,
          o = osc('square', f, s, s + 0.14),
          b = filt('bandpass', 1700, 2.4),
          g = ctx.createGain();
        o.frequency.exponentialRampToValueAtTime(f * (i ? 1.3 : 0.74), s + 0.1);
        env(g.gain, s, 0.62, 0.008, 0.13);
        o.connect(b);
        b.connect(g);
        send(g, fx, 0.15);
      });
    },
    honk: t => {
      const o = osc('sawtooth', 330, t, t + 0.25),
        b = filt('bandpass', 760, 2.6),
        g = ctx.createGain();
      o.frequency.linearRampToValueAtTime(250, t + 0.15);
      env(g.gain, t, 0.95, 0.01, 0.2);
      o.connect(b);
      b.connect(g);
      send(g, fx, 0.15);
    },
    snore: t => {
      hiss(t, 0.95, 'bandpass', 380, 1.8, 0.42, voice, 0.2, 760);
      syl(t + 1.15, { c: 'p', v: 'u', d: 0.34, p: 240, p2: 175, g: 0.34 });
      hiss(t + 1.2, 0.7, 'bandpass', 1500, 1.2, 0.09, voice, 0.2, 600);
    },
    splash: t => {
      for (let i = 0; i < 4; i++) hiss(t + i * 0.04, 0.07, 'bandpass', 2600 - i * 480, 1.4, 0.75, fx);
    },
    shake: t => {
      for (let i = 0; i < 9; i++) {
        hiss(t + i * 0.1, 0.085, 'bandpass', i % 2 ? 900 : 1300, 1, 0.95 * Math.sin(((i + 1) / 10) * Math.PI), fx);
      }
    }
  };
  const fxPlay = (name, a) => {
    if (ctx && !muted && FX[name]) FX[name](now() + 0.004, a);
  };
  const talk = name => {
    if (ctx && !muted && TALK[name]) TALK[name]();
  };
  const water = v => {
      if (wash) wash.g.gain.setTargetAtTime(v * 0.3, now(), 0.07);
    },
    scrub = v => {
      if (rub) rub.g.gain.setTargetAtTime(v * 0.17, now(), 0.045);
    };

  return {
    init,
    play,
    beat,
    fx: fxPlay,
    talk,
    water,
    scrub,
    SONGS,
    FX,
    TALK,
    I,
    get on() {
      return !!ctx;
    },
    get muted() {
      return muted;
    },
    set lift(v) {
      liftNext = v;
    },
    set mood(v) {
      mood = v;
    },
    mute(v) {
      muted = v;
      if (ctx) {
        out.gain.cancelScheduledValues(now());
        out.gain.setTargetAtTime(v ? 0 : 0.9, now(), 0.04);
      }
    },
    sleep() {
      if (ctx && ctx.state === 'running') ctx.suspend();
    },
    wake() {
      if (ctx && ctx.state !== 'running' && ctx.resume) ctx.resume().catch(() => {});
    },
    /* for tests: schedules a whole song at once */
    _render(name, steps) {
      song = SONGS[name];
      bus = ctx.createGain();
      bus.connect(music);
      nextAt = 0.05;
      for (let n = 0; n < steps; n++) {
        playStep(n, nextAt);
        nextAt += 30 / song.bpm;
      }
      return nextAt;
    }
  };
})();
