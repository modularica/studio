'use strict';
/* Pufu's home: his needs, the save, what you do in each room, touch and the game loop. */
{
  const $ = id => document.getElementById(id);
  const cv = $('stage'),
    g = cv.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pufu = new Pufu();

  /* ---------- state and save ---------- */
  const KEY = 'pufu.v1', /* kept in the player's account (data-kayit) */
    DEVICE = 'pufu.device', /* sound on or off, stays on this device */
    NEEDS = ['full', 'clean', 'fun', 'energy'];
  const DROP = { full: 13, clean: 8, fun: 15, energy: 8 }; /* points lost per hour while awake */
  const REST = { full: 5, clean: 1, fun: 2, energy: -300 }; /* while asleep */
  const LOW = 14; /* time away never takes a need below this: Pufu never dies */
  const fresh = () => ({
    v: 1,
    t: 0,
    born: Date.now(),
    full: 42,
    clean: 50,
    fun: 55,
    energy: 84,
    asleep: false,
    honey: 5,
    best: 0,
    broc: 0,
    met: false,
    stains: []
  });
  const tidy = s => {
    const o = { ...fresh(), ...(s && typeof s === 'object' ? s : {}) };
    for (const k of NEEDS) o[k] = Number.isFinite(o[k]) ? clamp(o[k], 0, 100) : 60;
    for (const k of ['honey', 'best', 'broc', 't']) if (!Number.isFinite(o[k])) o[k] = 0;
    if (!Array.isArray(o.stains)) o.stains = [];
    return o;
  };
  function pass(s, now = Date.now()) {
    if (s.t) {
      const h = clamp((now - s.t) / 3600000, 0, 720),
        rate = s.asleep ? REST : DROP;
      for (const k of NEEDS) {
        const v = s[k] - rate[k] * h;
        s[k] = v < LOW ? Math.min(s[k], LOW) : Math.min(100, v);
      }
    }
    s.t = now;
    return s;
  }
  let S = fresh(),
    away = 0,
    saveIn = 0,
    quiet = false;
  function save() {
    saveIn = 0;
    S.t = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch (e) {
      /* private tab */
    }
  }
  /* hesap.js copies every write to the account, so small changes wait and go together; big moments go at once */
  const later = () => {
    saveIn = saveIn || 20;
  };
  const soon = () => {
    saveIn = Math.min(saveIn || 1, 1);
  };

  /* ---------- the site: progress note and feedback (both only on uzigames.com) ---------- */
  const lab = window.Hesap;
  const did = { meals: 0, baths: 0, sleeps: 0, runs: 0, top: 0 };
  const days = () => Math.floor((Date.now() - S.born) / 86400000) + 1;
  /* one short line for lab/takip/: what this player did with Pufu in this sitting */
  function note() {
    if (!lab) return;
    const list = [
      `${days()} günlük Pufu`,
      did.meals && `${did.meals} yemek`,
      did.baths && `${did.baths} duş`,
      did.sleeps && `${did.sleeps} uyku`,
      did.runs && `${did.runs} bulut turu, en iyi ${did.top} m`
    ];
    lab.not(list.filter(Boolean).join(' · '));
  }

  /* ---------- buttons at the bottom: each one carries the stitches of a need ---------- */
  const ICON = {
    kitchen:
      '<path class="glyph" d="M29.5 20c3.2 0 5.3 3.3 5.3 7.1 0 3.2-1.4 5.6-3.3 6.6l.4 15.3a2.4 2.4 0 0 1-4.8 0l.4-15.3c-1.9-1-3.3-3.4-3.3-6.6 0-3.8 2.1-7.1 5.3-7.1z"/><path class="glyph" d="M38 21.3a1.3 1.3 0 0 1 2.6 0v7.2h1.5v-7.2a1.3 1.3 0 0 1 2.6 0v7.2h1.5v-7.2a1.3 1.3 0 0 1 2.6 0v8.2c0 2.5-1.3 4.2-3.1 4.9l.3 14.6a2.4 2.4 0 0 1-4.8 0l.3-14.6c-2.1-.7-3.5-2.4-3.5-4.9z"/>',
    bath: '<path d="M43 20.5c5.5 0 7.5 3 7.5 7" fill="none" stroke="#fff8ea" stroke-width="4" stroke-linecap="round"/><path class="glyph" d="M21.5 34c0-7.5 5.5-12.5 12.5-12.5S46.5 26.5 46.5 34a1.5 1.5 0 0 1-1.5 1.5H23a1.5 1.5 0 0 1-1.5-1.5z"/><g stroke="#fff8ea" stroke-width="3.4" stroke-linecap="round"><path d="M26 40.5v2M34 40.5v3M42 40.5v2M30 47v2.5M38 47v2.5"/></g>',
    home: '<path class="glyph" d="M19 35.5 34 22a3 3 0 0 1 4 0l15 13.5c1.4 1.3.6 3.5-1.3 3.5H49v9.5a2.5 2.5 0 0 1-2.5 2.5h-21a2.5 2.5 0 0 1-2.5-2.5V39h-2.7c-1.9 0-2.7-2.2-1.3-3.5z"/><path d="M36 47c-5.5-3.6-7.2-6.3-5.8-8.9 1.2-2.1 4.2-2 5.8.4 1.6-2.4 4.6-2.5 5.8-.4 1.4 2.6-.3 5.3-5.8 8.9z" fill="#f0447d"/>',
    clouds:
      '<circle class="glyph" cx="36" cy="36" r="15.5"/><path d="M23.5 27c7 3.5 7 14.5 0 18M48.5 27c-7 3.5-7 14.5 0 18M36 20.5v31" fill="none" stroke="#f0447d" stroke-width="3" stroke-linecap="round"/>',
    bedroom:
      '<path class="glyph" d="M42.8 43.8A14.6 14.6 0 0 1 32.4 20.3 16 16 0 1 0 50.7 41a14.5 14.5 0 0 1-7.9 2.8z"/><path d="m45.5 21.5 1.7 4.3 4.3 1.7-4.3 1.7-1.7 4.3-1.7-4.3-4.3-1.7 4.3-1.7z" fill="#ffd25e"/>'
  };
  const DOCK = [
    { id: 'kitchen', label: 'Yemek', need: 'full', word: 'tokluk', r: '#ff6f50' },
    { id: 'bath', label: 'Duş', need: 'clean', word: 'temizlik', r: '#1fb4c6' },
    { id: 'home', label: 'Ev', r: '#ffae2b' },
    { id: 'clouds', label: 'Oyun', need: 'fun', word: 'neşe', r: '#f0447d' },
    { id: 'bedroom', label: 'Uyku', need: 'energy', word: 'enerji', r: '#6b50cf' }
  ];
  $('dock').innerHTML = DOCK.map(
    d =>
      `<li><button id="go-${d.id}" style="--r:${d.r}"><svg viewBox="0 0 72 72" aria-hidden="true">${d.need ? '<g fill="none" stroke-width="4.4" stroke-linecap="round" transform="rotate(-82 36 36)"><circle class="empty" cx="36" cy="36" r="32.5" pathLength="12" stroke-dasharray=".5 .5"/><circle class="full" cx="36" cy="36" r="32.5" pathLength="12"/></g>' : ''}<circle class="disc" cx="36" cy="36" r="${d.need ? 26.5 : 30}"/><circle cx="36" cy="36" r="${d.need ? 23.2 : 26.5}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.7" stroke-dasharray="4.3 4.3" stroke-linecap="round"/>${ICON[d.id]}</svg><span>${d.label}</span></button></li>`
  ).join('');
  for (const d of DOCK) {
    d.el = $('go-' + d.id);
    d.ring = d.el.querySelector('.full');
    d.n = -1;
    d.el.addEventListener('click', () => {
      const r = d.el.getBoundingClientRect();
      touchAudio();
      go(d.id, r.left + r.width / 2, r.top + r.height / 2);
    });
  }
  let stitchIn = 0;
  function meters(now) {
    for (const d of DOCK) {
      if (!d.need) continue;
      const want = clamp(Math.round((S[d.need] / 100) * 12), S[d.need] > 3 ? 1 : 0, 12);
      if (want === d.n) continue;
      if (now || want < d.n || d.n < 0) d.n = want;
      else if (stitchIn <= 0) {
        d.n++;
        stitchIn = 0.075;
        Snd.fx('stitch', d.n);
      } else continue;
      d.ring.style.display = d.n ? '' : 'none';
      d.ring.setAttribute(
        'stroke-dasharray',
        Array(Math.max(0, d.n - 1))
          .fill('.5 .5')
          .join(' ') +
          (d.n > 1 ? ' ' : '') +
          '.5 99'
      );
      d.el.classList.toggle('low', S[d.need] < 30);
      d.el.setAttribute('aria-label', `${d.label}, ${d.word} yüzde ${Math.round(S[d.need])}`);
    }
    $('honey').textContent = S.honey;
    $('honeyChip').setAttribute('aria-label', S.honey + ' bal');
    $('age').textContent = days() + ' günlük';
  }
  function gain(k, v) {
    S[k] = clamp(S[k] + v, 0, 100);
    later();
  }

  /* ---------- speech and face ---------- */
  let sayT = 0,
    faceT = 0;
  function say(text, sec = 2.7, voice) {
    const b = $('bubble');
    if (b.textContent !== text || !b.classList.contains('open')) {
      b.classList.remove('open');
      b.textContent = text;
      void b.offsetWidth;
    }
    b.classList.add('open');
    sayT = sec;
    bubble();
    if (voice) Snd.talk(voice);
  }
  function hush() {
    sayT = 0;
    $('bubble').classList.remove('open');
  }
  function bubble() {
    const b = $('bubble'),
      [x, y] = scene === 'clouds' ? [L.cx, L.H * 0.44] : pufu.headTop;
    b.style.left = clamp(x, 150, Math.max(150, L.W - 150)) + 'px';
    b.style.top = Math.max(y - 12, L.top + b.offsetHeight + 8) + 'px';
  }
  const mean = () => NEEDS.reduce((a, k) => a + S[k], 0) / 4;
  const restMood = () => {
    const m = mean(),
      low = Math.min(...NEEDS.map(k => S[k]));
    return low < 22 ? -1 : m > 74 && low > 45 ? 0.75 : m > 58 ? 0 : -0.75;
  };
  function face(mood, eye = 'open', sec = 1.3, blush = 0) {
    pufu.mood = mood;
    pufu.eye = eye;
    pufu.blushTo = blush;
    faceT = sec;
  }
  function hearts(n = 3, x, y) {
    const [hx, hy] = x === undefined ? pufu.screen(0, 300) : [x, y];
    for (let i = 0; i < n; i++)
      Bits.add('heart', hx + rnd(-50, 50) * L.u, hy + rnd(-10, 24), {
        vy: rnd(-110, -62),
        wave: 34,
        r: rnd(8, 14),
        c: pick(['#f0447d', '#ff7aa8', '#ff5d6e']),
        life: rnd(1.1, 1.7),
        vr: 0
      });
  }

  /* ---------- scenes ---------- */
  let scene = 'title',
    wipe = null,
    time = 0,
    started = false,
    dark = 1,
    titleOut = 0,
    idle = 6,
    hint = 0;
  const MUSIC = { home: 'home', kitchen: 'kitchen', bath: 'bath', bedroom: 'home', clouds: 'clouds' };
  const snap = document.createElement('canvas');
  const P = { down: false, x: 0, y: 0, sx: 0, sy: 0, t: 0, far: 0, speed: 0 };
  const room = name => ({ rim: ROOM[name].rim, a: ROOM[name].rimA });

  function go(name, x = L.cx, y = L.H, asleep = false) {
    if (name === scene || !started) {
      if (name === scene && scene !== 'bedroom') pufu.hop(30);
      return;
    }
    if (name === 'clouds' && S.energy < 12) {
      Snd.fx('tap');
      pufu.no(2);
      face(-1, 'open', 2);
      say('Çok yoruldum. Önce biraz uyuyayım.', 3, 'sad');
      DOCK[4].el.animate?.([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 420, iterations: 3 });
      return;
    }
    if (Scene[scene].leave) Scene[scene].leave();
    if (S.asleep !== asleep) {
      S.asleep = asleep;
      later();
    }
    if (!calm) {
      snap.width = cv.width;
      snap.height = cv.height;
      snap.getContext('2d').drawImage(cv, 0, 0);
      wipe = { t: 0, x, y };
    }
    hush();
    pufu.calm();
    pufu.eye = 'open';
    pufu.brow = 0;
    pufu.leanTo = pufu.sqTo = 0;
    pufu.foam = [];
    pufu.still = false;
    faceT = 0;
    Bits.list = [];
    P.down = false;
    scene = name;
    document.body.dataset.room = name;
    seat();
    Snd.fx('whoosh');
    Snd.water(0);
    Snd.scrub(0);
    Snd.play(MUSIC[name]);
    for (const d of DOCK) d.el.setAttribute('aria-current', d.id === name);
    $('exit').hidden = $('score').hidden = name !== 'clouds';
    $('card').hidden = true;
    const r = ROOM[name] || ROOM.home;
    pufu.rim = r.rim;
    pufu.rimA = r.rimA;
    Scene[name].enter();
  }
  function seat() {
    pufu.x = L.cx;
    pufu.y = L.floor;
    pufu.s = L.u;
    pufu.z = 0;
  }

  const LINES = {
    full: ['Karnım guruldadı…', 'Bir şeyler yesek mi?', 'Burnuma simit kokusu geldi.'],
    clean: ['Biraz lekelenmişim.', 'Köpük vakti geldi galiba.', 'Patilerim yapış yapış.'],
    fun: ['Canım sıkıldı. Zıplayalım mı?', 'Bulutlara çıkalım mı?'],
    energy: ['Gözlerim kapanıyor…', 'Yatağım beni çağırıyor.'],
    good: ['Keyfim yerinde!', 'Suratım asık ama mutluyum.', 'İyi ki geldin.', 'Topu bana atsana!'],
    pet: ['Ohh, kafamı da kaşı.', 'Biraz daha…', 'Oh, çok iyi geldi.'],
    tickle: ['Gıdıklanıyorum!', 'Hihi, dur!', 'Göbeğim!'],
    nose: ['Burnuma bastın!', 'Bip!']
  };
  const lastLine = {};
  function line(k) {
    let s;
    do s = pick(LINES[k]);
    while (LINES[k].length > 1 && s === lastLine[k]);
    lastLine[k] = s;
    return s;
  }

  const Scene = {
    /* ----- title: Pufu asleep in the dark ----- */
    title: {
      z: 0.4,
      enter() {
        pufu.eye = 'sleep';
        pufu.smile = pufu.mood = 0.2;
        pufu.leanTo = 0.09;
      },
      step(dt) {
        this.z -= dt;
        if (this.z < 0) {
          this.z = 1.1;
          snoreZ();
        }
      },
      over() {}
    },

    /* ----- living room: stroking, tickling, the ball ----- */
    home: {
      ball: null,
      rub: 0,
      tick: 0,
      head: 0,
      enter() {
        this.place();
        idle = 5;
        this.rub = this.tick = 0;
        if (wipe) {
          pufu.hop(34);
          const low = NEEDS.filter(k => S[k] < 34).sort((a, b) => S[a] - S[b])[0];
          if (!low)
            after(0.9, () => {
              face(0.9, 'happy', 1.2, 0.6);
              Snd.talk('happy');
            });
        }
      },
      place() {
        const r = 17 * L.u;
        this.ball = { x: L.cx - Math.min(L.W / 2 - r - 8, 158 * L.u), y: L.floor + 20 * L.u - r, vx: 0, vy: 0, r, a: 0, held: false, n: 0 };
      },
      step(dt) {
        const b = this.ball,
          u = L.u,
          ground = L.floor + 24 * u - b.r;
        if (!b.held) {
          b.vy += 1500 * u * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.a += (b.vx / b.r) * dt;
          if (b.y > ground) {
            b.y = ground;
            if (b.vy > 130 * u) {
              Snd.fx('bounce', clamp(Math.round(b.vy / 260), 0, 6));
              b.vy *= -0.6;
            } else b.vy = 0;
            b.vx *= Math.exp(-2.4 * dt) * 0.995;
            if (Math.abs(b.vy) < 20) b.n = 0;
          }
          if (b.x < b.r || b.x > L.W - b.r) {
            b.x = clamp(b.x, b.r, L.W - b.r);
            b.vx *= -0.8;
            if (Math.abs(b.vx) > 60) Snd.fx('bounce', 2);
          }
          /* header */
          const [hx, hy] = pufu.screen(0, 300);
          if (b.y < hy && Math.abs(b.x - L.cx) < 130 * u) {
            pufu.leanTo = clamp((b.x - L.cx) / (560 * u), -0.22, 0.22);
            pufu.look.x = clamp((b.x - hx) / (80 * u), -1, 1);
            pufu.look.y = -1;
          } else if (!P.down) pufu.leanTo = 0;
          if (b.vy > 0 && b.y + b.r > hy + 4 * u && b.y < hy + 36 * u && Math.abs(b.x - hx) < 62 * u) {
            b.y = hy - b.r;
            b.n++;
            b.vy = -rnd(800, 940) * u;
            b.vx = (L.cx - b.x) * 0.6 + rnd(-1, 1) * (36 + b.n * 15) * u;
            pufu.sq.kick(-2.6);
            pufu.ear.forEach(e => e.kick(9));
            Snd.fx('bounce', 3 + b.n);
            gain('fun', 2);
            face(1, 'happy', 0.7, 0.5);
            Bits.burst('star', b.x, b.y + b.r, 6, { speed: 170, r: 7, colors: ['#ffd25e', '#fff', '#ff8db7'], life: 0.6 });
            if (b.n > 1) Bits.add('text', b.x, b.y - 24, { text: b.n + '!', r: 15, c: '#f0447d', vy: -50, life: 0.9, still: true });
            if (b.n === 3) say('Kafayla da oynarım!', 2, 'hop');
          }
        }
        idle -= dt;
        if (idle < 0 && !P.down) {
          idle = rnd(9, 15);
          const low = NEEDS.filter(k => S[k] < 34).sort((a, b) => S[a] - S[b])[0];
          if (low) {
            say(line(low), 3, low === 'energy' ? 'yawn' : 'sad');
            if (low === 'full') Snd.fx('growl');
            if (low === 'energy') pufu.yawn();
            const d = DOCK.find(q => q.need === low);
            nudge(d.el);
          } else if (Math.random() < 0.5) {
            say(line('good'), 2.8, 'ask');
          } else {
            Snd.talk('sing');
            face(0.9, 'happy', 1.5, 0.3);
            for (let i = 0; i < 4; i++)
              after(i * 0.34, () => {
                const [x, y] = pufu.screen(50, 240);
                Bits.add('note', x, y, { vx: rnd(20, 60), vy: -90, wave: 40, r: 11, c: pick(['#fff', '#ffd25e', '#f0447d']), life: 1.4, vr: 0 });
              });
          }
        }
        if (!P.down && Math.random() < dt * 0.35) {
          pufu.look.x = rnd(-0.9, 0.9);
          pufu.look.y = rnd(-0.5, 0.6);
        }
      },
      over() {
        const b = this.ball;
        g.fillStyle = 'rgba(80,30,70,.25)';
        const ground = L.floor + 24 * L.u,
          k = clamp(1 - (ground - b.y) / (420 * L.u), 0.3, 1);
        g.fill(oval(b.x, ground + 1, b.r * 1.05 * k, b.r * 0.28 * k));
        drawThing(g, 'ball', b.x, b.y, b.r / 27, b.a);
      },
      down() {
        const b = this.ball;
        this.hold = Math.hypot(P.x - b.x, P.y - b.y) < b.r + 20;
        if (this.hold) {
          b.held = true;
          b.vx = b.vy = 0;
          b.n = 0;
          Snd.fx('tap');
          return true;
        }
        if (!pufu.hit(P.x, P.y, 6)) return false;
        const [x, y] = pufu.local(P.x, P.y);
        this.part = Math.hypot(x, y - 245) < 15 ? 'nose' : y > 196 ? 'head' : 'belly';
        pufu.sq.kick(-0.9);
        return true;
      },
      move(dx, dy) {
        const b = this.ball;
        if (this.hold) {
          b.x = clamp(P.x, b.r, L.W - b.r);
          b.y = Math.min(P.y, L.floor + 24 * L.u - b.r);
          b.a += dx / b.r;
          pufu.look.x = clamp((b.x - L.cx) / (120 * L.u), -1, 1);
          pufu.look.y = clamp((b.y - pufu.headTop[1]) / (200 * L.u) - 0.6, -1, 1);
          return;
        }
        if (!this.part) return;
        pufu.leanTo = clamp((P.x - P.sx) / (760 * L.u), -0.2, 0.2);
        const d = Math.hypot(dx, dy);
        if (!pufu.hit(P.x, P.y, 14)) return;
        const top = pufu.local(P.x, P.y)[1] > 196;
        if (top) {
          this.rub += d;
          face(1, 'happy', 0.9, 1);
          if (this.rub > 95) {
            this.rub = 0;
            this.head++;
            hearts(1, P.x, P.y - 16);
            Snd.fx('heart', this.head);
            gain('fun', 1.6);
            if (this.head % 4 === 1) Snd.talk('mmm');
            if (this.head % 6 === 3) say(line('pet'), 2);
          }
        } else {
          this.tick += d;
          face(1, 'closed', 0.5, 0.7);
          pufu.sway.kick(clamp(dx, -14, 14) * 3);
          if (this.tick > 120) {
            this.tick = 0;
            this.head++;
            Snd.talk('giggle');
            pufu.wobble(1.2);
            gain('fun', 1.4);
            if (this.head % 4 === 1) say(line('tickle'), 1.8);
          }
        }
      },
      up(tap) {
        const b = this.ball;
        pufu.leanTo = 0;
        if (this.hold) {
          b.held = false;
          this.hold = false;
          const v = clamp(Math.hypot(P.vx, P.vy), 0, 1500 * L.u),
            a = Math.atan2(P.vy, P.vx);
          if (tap || v < 120) {
            const up = Math.max(0.5, 1.16 - clamp((L.floor - b.y) / (300 * L.u)) * 0.4);
            b.vx = (L.cx - b.x) / up;
            b.vy = -1120 * L.u;
          } else {
            b.vx = Math.cos(a) * v;
            b.vy = Math.sin(a) * v;
          }
          Snd.fx('bounce', 1);
          return;
        }
        if (tap && this.part) {
          if (this.part === 'nose') {
            Snd.fx('honk');
            pufu.sq.kick(-3);
            face(-0.2, 'closed', 0.4);
            say(line('nose'), 1.6);
          } else if (this.part === 'head') {
            Snd.fx('pop', 1.2);
            Snd.talk('hello');
            pufu.sq.kick(-3.4);
            face(0.9, 'happy', 0.9, 0.6);
            hearts(1);
          } else {
            Snd.fx('pat');
            Snd.talk('puff');
            pufu.sq.kick(-4);
            pufu.sway.kick(rnd(-90, 90));
          }
          gain('fun', 0.5);
        }
        this.part = null;
      },
      leave() {
        this.hold = false;
        this.part = null;
      }
    },

    /* ----- kitchen: drag the food to his mouth ----- */
    kitchen: {
      foods: [],
      drag: null,
      eat: null,
      enter() {
        this.place();
        this.eat = this.drag = null;
        pufu.hop(30);
        hint = 0;
        after(0.7, () => {
          if (S.full > 95) {
            say('Tokum ama… bir bakayım.', 2.6, 'ask');
          } else {
            say('Yemeği ağzıma sürükle!', 3.4, 'ask');
          }
        });
      },
      place() {
        const y0 = L.floor + TABLE_TOP * L.u + 20 * L.u,
          y1 = L.H - L.dock - 12,
          w = Math.min(L.W - 12, 600, Math.max(640 * L.u, 330)),
          names = Object.keys(FOODS),
          k = clamp(Math.min(w / 6 / 58, (y1 - y0) / 92), 0.7, 1.45);
        this.foods = names.map((n, i) => ({
          n,
          hx: L.cx - w / 2 + (w / 6) * (i + 0.5),
          hy: (y0 + y1) / 2 + (i % 2 ? 1 : -1) * Math.min(19, (y1 - y0) * 0.15) - 3,
          k,
          s: new Spring(1, 240, 15),
          rot: 0,
          state: 'home'
        }));
        for (const f of this.foods) {
          f.x = f.hx;
          f.y = f.hy;
        }
      },
      step(dt) {
        const [mx, my] = pufu.mouthXY;
        for (const f of this.foods) {
          f.s.step(dt);
          if (f.state === 'back') {
            f.x = near(f.x, f.hx, 13, dt);
            f.y = near(f.y, f.hy, 13, dt);
            f.rot = near(f.rot, 0, 10, dt);
            if (Math.hypot(f.x - f.hx, f.y - f.hy) < 2) {
              f.state = 'home';
              f.s.to = 1;
            }
          }
          if (f.state === 'fly') {
            f.t += dt * 2.6;
            const u = clamp(f.t);
            f.x = lerp(f.fx, mx, u);
            f.y = lerp(f.fy, my + 8, u) - Math.sin(u * Math.PI) * 70 * L.u;
            f.rot = Math.sin(u * Math.PI) * 0.5;
            pufu.open.to = u * 1.05;
            if (u >= 1) this.serve(f);
          }
          if (f.state === 'gone') {
            f.t -= dt;
            if (f.t < 0) {
              f.state = 'home';
              f.x = f.hx;
              f.y = f.hy;
              f.rot = 0;
              f.s.x = 0;
              f.s.to = 1;
              Snd.fx('pop', 1.1);
            }
          }
        }
        const d = this.drag;
        if (d) {
          const q = Math.hypot(d.x - mx, d.y - my) / L.u;
          pufu.open.to = clamp(1.25 - q / 170);
          pufu.look.x = clamp((d.x - mx) / (90 * L.u), -1, 1);
          pufu.look.y = clamp((d.y - my) / (130 * L.u), -1, 1);
          if (q < 34) {
            this.drag = null;
            P.down = false;
            this.serve(d);
          }
        } else if (!this.eat && !this.foods.some(f => f.state === 'fly')) {
          pufu.open.to = 0;
          if (Math.random() < dt * 0.5) {
            const f = pick(this.foods);
            pufu.look.x = clamp((f.hx - L.cx) / 160, -1, 1);
            pufu.look.y = 1;
          }
          hint += dt;
          if (hint > 11) {
            hint = 0;
            say(S.full > 95 ? 'Göbeğim davul gibi!' : pick(['Hangisini yesem?', 'Yemeği ağzıma sürükle!', 'Bal da olur, simit de.']), 2.6, 'ask');
          }
        }
      },
      under() {
        drawClock(g, time);
      },
      over() {
        for (const f of this.foods) {
          g.globalAlpha = 1;
          drawThing(g, 'plate', f.hx, f.hy + 21 * f.k, f.k * 0.82);
        }
        for (const f of this.foods) if (f.state === 'home' || f.state === 'back') this.show(f);
      },
      top() {
        const f = this.drag || this.foods.find(q => q.state === 'fly');
        if (f) this.show(f);
        if (this.eat) this.eat.draw();
      },
      show(f) {
        const sleepy = f.n === 'honey' && !S.honey,
          wig = f.state === 'home' && !calm ? Math.sin(time * 2.2 + f.hx) * 0.045 : 0;
        g.globalAlpha = sleepy ? 0.45 : 1;
        drawThing(g, f.n, f.x, f.y, f.k * f.s.x, f.rot + wig);
        g.globalAlpha = 1;
      },
      down() {
        if (this.eat) return true;
        let best = null,
          bd = 46;
        for (const f of this.foods) {
          if (f.state !== 'home' && f.state !== 'back') continue;
          const d = Math.hypot(P.x - f.x, P.y - f.y);
          if (d < bd) {
            bd = d;
            best = f;
          }
        }
        if (!best) {
          this.part = pufu.hit(P.x, P.y, 6);
          if (this.part) pufu.sq.kick(-0.9);
          return this.part;
        }
        hint = 0;
        if (best.n === 'honey' && !S.honey) {
          Snd.fx('tap');
          best.s.kick(-7);
          pufu.no(2);
          say('Bal bitmiş. Bulutlarda çok var!', 3, 'sad');
          nudge(DOCK[3].el);
          return true;
        }
        this.drag = best;
        best.state = 'held';
        best.s.to = 1.28;
        Snd.fx('pop', 0.9);
        face(0.6, 'open', 9);
        return true;
      },
      move() {
        const d = this.drag;
        if (d) {
          d.x = P.x;
          d.y = P.y - 20;
          d.rot = clamp((P.vx || 0) / 2600, -0.4, 0.4);
        }
      },
      up(tap) {
        const d = this.drag;
        this.drag = null;
        faceT = Math.min(faceT, 0.2);
        if (d) {
          const [mx, my] = pufu.mouthXY;
          if (Math.hypot(d.x - mx, d.y - my) < 84 * L.u) this.serve(d);
          else if (tap) {
            d.state = 'fly';
            d.t = 0;
            d.fx = d.hx;
            d.fy = d.hy;
            d.s.to = 1.1;
            Snd.fx('whoosh');
          } else {
            d.state = 'back';
            d.s.to = 1;
            Snd.fx('tap');
          }
        } else if (tap && this.part) {
          Snd.fx('pat');
          Snd.talk('puff');
          pufu.sq.kick(-3.4);
        }
        this.part = false;
      },
      giveBack(f) {
        f.state = 'back';
        f.s.to = 1;
      },
      serve(f) {
        const d = FOODS[f.n];
        pufu.look.x = 0;
        pufu.look.y = 0.3;
        if (S.full > 97) {
          this.giveBack(f);
          pufu.open.to = 0;
          pufu.no(3);
          face(-0.5, 'closed', 1.1);
          say('Doydum! Göbeğim şişti.', 2.6, 'nope');
          pufu.sq.kick(-1.5);
          return;
        }
        if (f.n === 'broccoli' && S.broc % 2 === 0 && S.full > 25) {
          S.broc++;
          later();
          this.giveBack(f);
          pufu.open.to = 0;
          pufu.no(4);
          pufu.brow = -1;
          face(-1, 'open', 1.8);
          after(1.6, () => {
            pufu.brow = 0;
          });
          say('Brokoli mi? Pöf.', 2.6, 'nope');
          return;
        }
        f.state = 'gone';
        f.t = 9;
        faceT = 0;
        this.chew(f, d);
      },
      chew(f, d) {
        const self = this,
          drink = f.n === 'honey',
          wet = f.n !== 'simit',
          bites = [0, 0.5, 1];
        let bite = 0,
          t = 0,
          gone = false;
        hush();
        pufu.still = true;
        pufu.arms(-2.12);
        Snd.talk('bite');
        this.eat = {
          draw() {
            if (gone) return;
            const [mx, my] = pufu.mouthXY,
              k = L.u * 1.2;
            if (drink) drawThing(g, 'honeyOpen', mx + 15 * k, my + 17 * k + Math.sin(t * 20) * 0.8, k, -0.62 - clamp(t, 0, 1) * 0.34);
            else drawThing(g, f.n, mx, my + 27 * k, k * (1 - bite * 0.05), Math.sin(t * 9) * 0.05, bite);
          }
        };
        const munch = i => {
          bite = i + 1;
          pufu.sq.kick(-1.2);
          const [mx, my] = pufu.mouthXY;
          if (bite > 2) gone = true;
          Snd.fx(wet ? 'squish' : 'crunch');
          if (!wet) Snd.fx('crunch');
          Bits.burst('crumb', mx, my + 8, 11, { speed: 190, r: 7, colors: d.crumb, g: 760, angle: -Math.PI / 2, spread: 1.7, life: 0.8 });
          navigator.vibrate?.(12);
        };
        const dur = drink ? 1.3 : 1.62;
        if (drink) Snd.fx('slurp');
        pufu.act(
          dur,
          (u, dt) => {
            t += dt;
            const s = u * dur;
            if (drink) {
              pufu.open.to = 0.55;
              pufu.eye = 'closed';
              if (Math.random() < dt * 16) {
                const [mx, my] = pufu.mouthXY;
                Bits.add('crumb', mx + rnd(-14, 14), my + 14, { c: pick(d.crumb), r: 6, vy: 40, g: 600, life: 0.8 });
              }
              if (s > 0.62 && bite === 0) {
                bite = 0.5;
                Snd.fx('slurp');
              }
            } else {
              bites.forEach((b, i) => {
                if (s > b && bite === i) munch(i);
              });
              const c = (s * 4.4) % 1;
              pufu.open.to = c < 0.45 ? 0.5 : 0;
              pufu.cheek = 0.8;
              pufu.eye = bite > 1 ? 'happy' : 'open';
              if (s > 0.3 && Math.random() < dt * 2.6) Snd.talk('chew');
            }
          },
          () => {
            gone = true;
            self.eat = null;
            pufu.arms(0);
            pufu.open.to = 0;
            pufu.cheek = 0;
            pufu.still = false;
            pufu.eye = 'open';
            Snd.fx('gulp');
            pufu.sq.kick(2.2);
            f.t = 0.8;
            hint = 0;
            if (drink) S.honey = Math.max(0, S.honey - 1);
            gain('full', d.full);
            gain('fun', d.fun);
            gain('clean', -d.mess);
            gain('energy', 2);
            did.meals++;
            note();
            soon();
            if (d.mess > 3 && Math.random() < 0.75) {
              const [x, y] = pick([
                [-15, 207],
                [17, 201],
                [-7, 186],
                [27, 181],
                [-29, 192],
                [9, 170]
              ]);
              S.stains = [...S.stains.slice(-5), { x, y, c: d.stain }];
            }
            after(0.24, () => {
              if (scene !== 'kitchen') return;
              const big = S.full > 96;
              if (f.n === 'broccoli') {
                S.broc++;
                face(0.3, 'open', 1.8);
                say('Hım… Fena değilmiş.', 2.8, 'mmm');
                return;
              }
              face(1, 'happy', 1.6, 0.9);
              hearts(f.n === 'honey' ? 6 : 3);
              if (f.n === 'honey') pufu.cheer();
              say(
                big
                  ? 'Oh, tam doydum!'
                  : {
                      honey: pick(['Bal! Bal! Bal!', 'Dünyanın en güzel şeyi.']),
                      simit: pick(['Çıtır çıtır!', 'Susamı da bol.']),
                      melon: 'Oh, buz gibi!',
                      strawberry: pick(['Mis kokulu!', 'Tatlıymış!']),
                      fish: pick(['Ham yaptım!', 'Ayılar balığa bayılır.'])
                    }[f.n],
                2.5,
                f.n === 'honey' ? 'happy' : pick(['mmm', 'happy'])
              );
            });
          },
          'eat'
        );
      },
      leave() {
        this.eat = this.drag = null;
        pufu.still = false;
        pufu.cheek = 0;
      }
    },

    /* ----- bath: foam him up with the sponge, rinse with the shower ----- */
    bath: {
      pts: [],
      tool: null,
      used: 'sponge',
      told: {},
      duck: null,
      enter() {
        this.place();
        this.reset();
        pufu.hop(40, () => {
          Snd.fx('splash');
          splash(L.cx, L.floor + TUB_TOP * L.u, 16);
        });
        after(0.9, () => {
          if (scene === 'bath') say(S.clean > 94 ? 'Pırıl pırılım ama köpük güzel!' : 'Süngerle beni köpürt!', 3.4, 'ask');
        });
      },
      reset() {
        this.pts = [];
        this.from = S.clean;
        this.soaped = this.done = 0;
        this.told = {};
        this.resting = false;
        pufu.foam = [];
        pufu.spots.forEach(s => {
          s.w = 0;
        });
        for (let y = 126; y < 304; y += 23) {
          const w = halfWidth(Math.min(y, 288)) - 6,
            n = Math.max(2, Math.round((w * 2) / 27));
          for (let i = 0; i <= n; i++) {
            const x = lerp(-w, w, i / n) + ((y / 23) % 2) * 5;
            if (Math.hypot(x / 1.5, y - 246) < 27) continue;
            this.pts.push({ x, y, soap: 0, n: 0, clean: false });
          }
        }
      },
      place() {
        const y = L.floor + (TUB_TOP + 37) * L.u;
        this.home = { sponge: [L.cx - 70 * L.u, y], shower: [L.cx + 70 * L.u, y] };
        this.pos = { sponge: [...this.home.sponge], shower: [...this.home.shower] };
        this.k = clamp(L.u * 1.06, 0.72, 1.4);
        this.duck = { x: L.cx + 116 * L.u, y: L.floor + (TUB_TOP - 24) * L.u, v: 0, z: 0, rot: 0 };
      },
      step(dt) {
        const q = this.duck;
        if (q.z > 0 || q.v > 0) {
          q.v -= 1500 * dt;
          q.z = Math.max(0, q.z + q.v * dt);
          if (!q.z) q.v = 0;
          q.rot = Math.sin(q.z * 0.12) * 0.3;
        }
        for (const n of ['sponge', 'shower'])
          if (this.tool !== n) {
            this.pos[n][0] = near(this.pos[n][0], this.home[n][0], 14, dt);
            this.pos[n][1] = near(this.pos[n][1], this.home[n][1], 14, dt);
          }
        let water = 0,
          scrub = 0;
        const u = L.u;
        if (this.tool === 'shower') {
          water = 1;
          const [x, y] = this.pos.shower,
            [lx, ly] = pufu.local(x, y + 16 * this.k);
          for (let i = 0; i < 5; i++)
            if (Math.random() < dt * 62)
              Bits.add('water', x + rnd(-23, 23) * this.k, y + 17 * this.k, {
                vx: rnd(-22, 22),
                vy: rnd(430, 580) * Math.max(0.7, u),
                g: 500,
                r: rnd(2.8, 4.6),
                c: pick(['#a5eaff', '#dcf8ff', '#6fd2f6']),
                life: 0.7,
                still: true,
                end: L.floor + (TUB_TOP + 4) * u
              });
          const wetting = Math.abs(lx) < 120 && ly > 110;
          if (wetting) pufu.wet = Math.min(1, pufu.wet + dt * 1.3);
          const onFace = Math.abs(lx) < 46 && ly > 236;
          pufu.lid = near(pufu.lid, onFace ? 1 : 0, 14, dt);
          if (wetting && Math.random() < dt * 24) {
            const [sx, sy] = pufu.screen(lx + rnd(-26, 26), Math.min(ly - 8, 300));
            Bits.burst('water', sx, sy, 2, { speed: 130, r: 3, c: '#d6f7ff', g: 620, angle: -Math.PI / 2, spread: 1.2, life: 0.4 });
          }
          for (const p of this.pts)
            if (p.soap > 0 && Math.abs(p.x - lx) < 48 && p.y < ly + 18) {
              p.soap -= dt * 2.5;
              if (p.soap <= 0) {
                p.soap = 0;
                if (!p.clean) {
                  p.clean = true;
                  this.done++;
                  if (p.n > 1) S.clean = clamp(S.clean + ((100 - this.from) / this.pts.length) * 0.9, 0, 100);
                }
              }
            }
          for (const b of pufu.foam)
            if (Math.abs(b.x - lx) < 50 && b.y < ly + 24) {
              b.to = 0;
              b.oy += dt * (70 + b.k * 60);
            }
          if (!this.soaped && wetting && !this.told.water) {
            this.told.water = true;
            say('Önce köpük, sonra su!', 2.6, 'nope');
          }
        } else pufu.lid = near(pufu.lid, 0, 14, dt);
        if (this.tool === 'sponge' && P.speed > 30) scrub = clamp(P.speed / 900, 0.12, 1);
        for (const b of pufu.foam) {
          b.r = near(b.r, b.to, b.to ? 9 : 5, dt);
        }
        pufu.foam = pufu.foam.filter(b => b.to || b.r > 0.9);
        Snd.water(water);
        Snd.scrub(scrub);
        if (!this.resting && this.done > 0 && this.soaped > this.pts.length * 0.55 && !pufu.foam.some(b => b.to)) this.finish();
        hint += dt;
        if (hint > 10 && !this.tool) {
          hint = 0;
          if (pufu.foam.length > 20) {
            say('Şimdi duşla durula!', 2.6, 'ask');
          } else if (!this.resting) say('Süngerle beni köpürt!', 2.6, 'ask');
        }
        if (Math.random() < dt * (pufu.foam.length ? 1.6 : 0.5))
          Bits.add('bubble', L.cx + rnd(-130, 130) * u, L.floor + TUB_TOP * u, {
            vy: rnd(-60, -34),
            wave: 26,
            r: rnd(5, 12),
            life: rnd(2, 3.4),
            vr: 0
          });
      },
      rub(dt) {
        const [x, y] = this.pos.sponge,
          [lx, ly] = pufu.local(x, y);
        if (!pufu.hit(x, y, 20)) return;
        let grown = 0;
        for (const p of this.pts) {
          const d = Math.hypot(p.x - lx, p.y - ly);
          if (d > 36) continue;
          if (!p.soap) {
            if (!p.n) this.soaped++;
          }
          p.soap = Math.min(1, p.soap + dt * 3.2);
          p.clean = false;
          const want = p.soap > 0.6 ? 2 : 1;
          while (p.n < want) {
            p.n++;
            grown++;
            let bx = p.x + rnd(-11, 11),
              by = p.y + rnd(-10, 12);
            const face2 = Math.hypot(bx / 1.3, by - 250);
            if (face2 < 50 && by < 296) {
              const k = 51 / Math.max(8, face2);
              bx *= k;
              by = 250 + (by - 250) * k;
            }
            pufu.foam.push({ x: bx, y: by, r: 0.5, to: Math.abs(by - 250) < 40 ? rnd(9, 13) : rnd(13, 20), k: Math.random(), ox: 0, oy: 0, p });
          }
        }
        for (const s of pufu.spots) if (Math.hypot(s.x - lx, s.y - ly) < 40) s.w = Math.min(1, (s.w || 0) + dt * 2.4);
        if (grown) {
          Snd.fx('bubble');
          if (Math.random() < 0.5)
            Bits.add('bubble', x + rnd(-20, 20), y - 14, { vy: rnd(-90, -50), vx: rnd(-30, 30), wave: 30, r: rnd(5, 11), life: 1.7, vr: 0 });
        }
        if (Math.random() < dt * 3) Snd.fx('squeak');
        face(0.9, ly > 196 ? 'happy' : 'closed', 0.5, 0.5);
        pufu.leanTo = clamp(lx / 900, -0.1, 0.1);
        this.ticks = (this.ticks || 0) + dt;
        if (ly < 190 && this.ticks > 2.6) {
          this.ticks = 0;
          Snd.talk('giggle');
          pufu.wobble(0.7);
        }
        if (!this.told.shower && this.soaped > this.pts.length * 0.72) {
          this.told.shower = true;
          hint = 0;
          say('Oh, köpük oldum! Şimdi duş!', 3, 'happy');
          gain('fun', 3);
        }
      },
      finish() {
        this.resting = true;
        this.tool = null;
        P.down = false;
        Snd.water(0);
        pufu.foam = [];
        S.clean = 100;
        S.stains = [];
        gain('fun', 6);
        gain('energy', -2);
        did.baths++;
        note();
        soon();
        pufu.spots = pufu.spots.slice(0, PHOTO_SPOTS.length + MUD.length);
        pufu.spots.forEach(s => {
          s.a = 0;
        });
        say('Silkiniyorum, kaç!', 1.3);
        Snd.fx('shake');
        pufu.shakeDry(() => {
          const [x, y] = pufu.screen(rnd(-90, 90), rnd(130, 290));
          Bits.burst('water', x, y, 2, { speed: 420, r: 4, c: pick(['#c9f4ff', '#8fe3ff']), g: 500, life: 0.6 });
        });
        after(1.3, () => {
          if (scene !== 'bath') return;
          pufu.cheer();
          face(1, 'happy', 2, 0.8);
          say('Mis gibi oldum!', 3, 'happy');
          Snd.fx('fanfare');
          for (let i = 0; i < 12; i++)
            after(i * 0.06, () => {
              const [x, y] = pufu.screen(rnd(-90, 90), rnd(120, 300));
              Bits.add('star', x, y, { r: rnd(9, 17), c: pick(['#fff', '#fff3a8', '#ffd25e']), life: 0.7, vr: 2 });
            });
          hearts(4);
          this.reset();
          this.resting = true;
          after(4, () => {
            this.resting = false;
            hint = 0;
          });
        });
      },
      back() {
        drawTubBack(g, time);
      },
      over() {
        const k = this.k,
          cut = L.floor + (TUB_TOP + 52) * L.u;
        for (const n of ['sponge', 'shower']) {
          if (this.tool === n) continue;
          const [x, y] = this.pos[n],
            away = Math.hypot(x - this.home[n][0], y - this.home[n][1]) > 6,
            call =
              !calm &&
              !this.tool &&
              ((n === 'sponge' && !this.told.shower && !this.resting) || (n === 'shower' && this.told.shower && pufu.foam.length))
                ? Math.sin(time * 9) * 0.1 * (Math.sin(time * 1.6) > 0.2 ? 1 : 0)
                : 0;
          g.save();
          if (!away) {
            g.beginPath();
            g.rect(0, 0, L.W, cut + 2);
            g.clip();
          }
          drawThing(g, n, x, y, k, call);
          g.restore();
        }
        const q = this.duck;
        drawThing(g, 'duck', q.x, q.y - q.z, L.u * 0.74, q.rot);
      },
      top() {
        if (this.tool) {
          const [x, y] = this.pos[this.tool];
          drawThing(g, this.tool, x, y, this.k * 1.12, this.tool === 'sponge' ? clamp(P.vx / 3000, -0.35, 0.35) : 0);
        }
      },
      down() {
        const q = this.duck;
        if (Math.hypot(P.x - q.x, P.y - q.y) < 34 * Math.max(0.9, L.u) && !q.z) {
          Snd.fx('duck');
          q.v = 330;
          pufu.look.x = 1;
          pufu.look.y = 0.4;
          face(0.8, 'open', 1, 0.3);
          gain('fun', 0.5);
          return true;
        }
        if (this.resting && this.tool === null && pufu.wet > 0.5) return true;
        let n = null;
        for (const a of ['sponge', 'shower'])
          if (Math.hypot(P.x - this.home[a][0], P.y - (this.home[a][1] + 18 * L.u)) < 52 * Math.max(0.85, L.u)) n = a;
        if (!n && pufu.hit(P.x, P.y, 20)) n = this.told.shower && pufu.foam.length ? 'shower' : 'sponge';
        if (!n) return false;
        this.tool = n;
        this.grab = n;
        hint = 0;
        if (n === 'shower') Snd.fx('tap');
        else Snd.fx('pop', 0.8);
        this.move(0, 0);
        return true;
      },
      move() {
        if (!this.tool) return;
        const p = this.pos[this.tool];
        p[0] = P.x;
        p[1] = P.y - (this.tool === 'shower' ? 34 : 14);
      },
      hold(dt) {
        if (this.tool === 'sponge' && P.speed > 24) this.rub(dt);
      },
      up(tap) {
        if (tap && this.tool) {
          hint = 0;
          say('Basılı tut, üstümde gezdir!', 2.6, 'ask');
        }
        this.tool = null;
        pufu.leanTo = 0;
      },
      leave() {
        this.tool = null;
        pufu.foam = [];
        pufu.lid = 0;
        pufu.wet = 0;
        pufu.spots.forEach(s => {
          s.w = 0;
        });
        Snd.water(0);
        Snd.scrub(0);
      }
    },

    /* ----- bedroom: turn off the lamp and he sleeps; taps in the dark light stars ----- */
    bedroom: {
      on: true,
      z: 1,
      snore: 2,
      stars: [],
      n: 0,
      enter() {
        this.stars = [];
        this.n = 0;
        const resume = S.asleep;
        this.on = !resume;
        this.dim = resume ? 1 : 0;
        if (resume) {
          this.doze(true);
          after(1, () => {
            if (S.asleep) say('Mmm… beş dakika daha…', 3);
          });
          return;
        }
        pufu.hop(36, () => Snd.fx('thud'));
        after(0.8, () => {
          if (scene === 'bedroom' && this.on)
            say(S.energy > 88 ? 'Uykum yok ki… Neyse, lambaya dokun.' : 'Lambaya dokun, uyuyayım.', 3.6, S.energy > 88 ? 'ask' : 'yawn');
        });
      },
      lamp() {
        return [L.cx + lampX(L.W / 2 / L.u) * L.u, L.hor - 118 * L.u];
      },
      doze(quick) {
        S.asleep = true;
        if (!quick) did.sleeps++;
        note();
        soon();
        hush();
        Snd.play('sleep');
        pufu.arms(0);
        const nod = () => {
          if (!S.asleep) return;
          pufu.eye = 'sleep';
          pufu.leanTo = 0.11;
          pufu.mood = pufu.smile = 0.5;
          pufu.look.x = 0;
          pufu.look.y = 0.6;
          faceT = 0;
        };
        if (quick) nod();
        else {
          pufu.yawn();
          Snd.talk('yawn');
          after(1.3, nod);
        }
        this.z = 1.8;
        this.snore = 3;
        hint = 0;
      },
      rise(early) {
        S.asleep = false;
        this.on = true;
        this.stars = [];
        soon();
        Snd.fx('lamp');
        Snd.play('home');
        pufu.leanTo = 0;
        pufu.yawn();
        Snd.talk('yawn');
        Bits.list = [];
        after(1.35, () => {
          if (scene !== 'bedroom') return;
          if (early) {
            face(-1, 'open', 2.4);
            say('Azıcık daha uyusaydım…', 3, 'sad');
          } else {
            face(1, 'happy', 2, 0.6);
            pufu.cheer();
            hearts(3);
            Snd.fx('fanfare');
            say('Oh, turp gibiyim!', 3, 'happy');
          }
        });
      },
      step(dt) {
        this.dim = near(this.dim ?? 0, this.on ? 0 : 1, 5, dt);
        document.body.classList.toggle('dark', !this.on);
        if (S.asleep) {
          gain('energy', (100 / 24) * dt);
          S.full = Math.max(8, S.full - dt * 0.45);
          this.z -= dt;
          this.snore -= dt;
          if (this.z < 0 && pufu.eye === 'sleep') {
            this.z = 1.15;
            snoreZ();
          }
          if (this.snore < 0) {
            this.snore = 4.4;
            Snd.fx('snore');
          }
          if (hint !== -1) {
            hint += dt;
            if (hint > 2.6) {
              hint = -1;
              say('Mmm… dokun, yıldız yansın…', 3.4);
            }
          }
          if (S.energy >= 100) this.rise(false);
        }
      },
      under() {
        inUnits(g, hw => paintLamp(g, lampX(hw), -70, this.on));
      },
      veil() {
        if (this.dim < 0.01) {
          const [x, y] = this.lamp(),
            f = g.createRadialGradient(x, y, 10, x, y, 230 * L.u);
          f.addColorStop(0, 'rgba(255,214,110,.5)');
          f.addColorStop(1, 'rgba(255,190,90,0)');
          g.fillStyle = f;
          g.fillRect(0, 0, L.W, L.H);
          return;
        }
        const f = g.createRadialGradient(L.cx - 30, L.floor - 250 * L.u, 40 * L.u, L.cx, L.floor - 180 * L.u, 420 * L.u);
        f.addColorStop(0, `rgba(24,14,84,${0.36 * this.dim})`);
        f.addColorStop(1, `rgba(14,8,58,${0.8 * this.dim})`);
        g.fillStyle = f;
        g.fillRect(0, 0, L.W, L.H);
        for (const s of this.stars) {
          s.t += 1 / 60;
          const k = Math.min(1, s.t * 5),
            r = s.r * easeBack(k) * (1 + Math.sin(time * 2.4 + s.x) * 0.09);
          g.globalAlpha = this.dim;
          const h = g.createRadialGradient(s.x, s.y, r * 0.4, s.x, s.y, r * 2.6);
          h.addColorStop(0, alpha(s.c, 0.5));
          h.addColorStop(1, alpha(s.c, 0));
          g.fillStyle = h;
          g.fillRect(s.x - r * 2.6, s.y - r * 2.6, r * 5.2, r * 5.2);
          g.fillStyle = s.c;
          g.fill(starPath(s.x, s.y, r, 5, 0.52, -Math.PI / 2 + Math.sin(time + s.y) * 0.1));
          stitch(g, starPath(s.x, s.y, r * 0.62, 5, 0.52, -Math.PI / 2 + Math.sin(time + s.y) * 0.1), '#fff', { w: 1.4, dash: [2.6, 2.6] });
          g.globalAlpha = 1;
        }
      },
      down() {
        const [x, y] = this.lamp();
        if (Math.abs(P.x - x) < 52 * Math.max(0.9, L.u) && Math.abs(P.y - y) < 66 * Math.max(0.9, L.u)) {
          if (this.on) {
            this.on = false;
            Snd.fx('lamp');
            this.doze();
          } else this.rise(S.energy < 75);
          return true;
        }
        if (!this.on) {
          Snd.fx('star', Math.round(clamp(1 - P.y / (L.H - L.dock)) * 12));
          this.stars.push({ x: P.x, y: P.y, r: rnd(13, 24), c: pick(['#ffe27a', '#ff9fc4', '#8feaf0', '#cdbbff', '#a8f0c4']), t: 0 });
          if (this.stars.length > 46) this.stars.shift();
          this.n++;
          return true;
        }
        if (pufu.hit(P.x, P.y, 6)) {
          Snd.fx('pat');
          Snd.talk('puff');
          pufu.sq.kick(-3);
          return true;
        }
        return false;
      },
      leave() {
        this.stars = [];
        S.asleep = false;
        document.body.classList.remove('dark');
      }
    },

    /* ----- clouds ----- */
    clouds: {
      enter() {
        Clouds.start(S.best);
        this.first = !S.best;
        pufu.still = true;
        $('score').textContent = '0 m';
        this.m = 0;
        face(1, 'open', 999);
        if (this.first) after(0.25, () => say('Parmağını kaydır, zıplayalım!', 3.4, 'hop'));
        else Snd.talk('hop');
      },
      step(dt) {
        Clouds.step(dt, pufu, this.on);
        const m = Math.max(0, Math.floor(Clouds.run.max));
        if (m !== this.m) {
          this.m = m;
          $('score').textContent = m + ' m';
        }
        Snd.lift = m > 130 ? 4 : m > 60 ? 2 : 0;
        if (this.first && m > 12) {
          this.first = false;
          hush();
        }
      },
      on: {
        bounce(n, big) {
          if (big) {
            Snd.fx('boing');
            if (Math.random() < 0.6) Snd.talk('hop');
          } else Snd.fx('bounce', n);
          navigator.vibrate?.(big ? 24 : 9);
        },
        honey(x, y, n, all) {
          S.honey += n;
          later();
          Snd.fx('honey', all);
          Bits.burst('star', x, y, n > 1 ? 14 : 7, { speed: 190, r: 8, colors: ['#ffd25e', '#fff', '#ffae1f'], life: 0.6 });
          Bits.add('text', x, y - 16, { text: '+' + n, r: n > 1 ? 17 : 12, c: '#e07a00', vy: -70, life: 0.8, still: true });
        },
        record(x, y) {
          Snd.fx('fanfare');
          Snd.talk('happy');
          Bits.burst('star', x, y, 26, { speed: 330, r: 11, colors: ['#ffd25e', '#ff8db7', '#8feaf0', '#fff'], life: 1, g: 260 });
          Bits.add('text', L.cx, L.H * 0.2, { text: 'Rekor!', r: 24, c: '#f0447d', vy: -26, life: 1.6, still: true });
        },
        rip() {
          Snd.fx('crunch');
        },
        fall() {
          Snd.fx('fall');
          Snd.talk('sad');
        },
        end(r) {
          Snd.fx('thud');
          navigator.vibrate?.(40);
          const m = Math.floor(r.max),
            rec = m > S.best;
          S.best = Math.max(S.best, m);
          gain('fun', 14 + m * 0.3);
          gain('energy', -(7 + m * 0.06));
          gain('full', -(4 + m * 0.035));
          gain('clean', -(6 + m * 0.05));
          did.runs++;
          did.top = Math.max(did.top, m);
          note();
          save();
          $('cardScore').textContent = m + ' m';
          $('cardHoney').textContent = r.honey ? `${r.honey} bal topladık.` : 'Bu sefer bal yakalayamadık.';
          $('cardBest').textContent = rec ? 'Yeni rekor!' : `Rekorumuz ${S.best} m`;
          $('again').textContent = S.energy < 12 ? 'Yoruldum…' : 'Bir daha';
          peek('card', rec ? 1 : 0.2, rec ? 'happy' : 'open');
          $('card').hidden = false;
          $('again').focus({ preventScroll: true });
          if (rec) Snd.fx('fanfare');
        }
      },
      draw() {
        Clouds.draw(g, time, pufu);
        Bits.draw(g);
      },
      down() {
        Clouds.point(P.x);
        return true;
      },
      move() {
        Clouds.point(P.x);
      },
      up() {},
      leave() {
        Clouds.run = null;
        pufu.still = false;
        $('card').hidden = true;
        Snd.lift = 0;
      }
    }
  };

  /* ---------- small helpers ---------- */
  const timers = [];
  function after(sec, fn) {
    timers.push({ t: sec, fn, scene });
  }
  function nudge(el) {
    if (el.animate && !calm) el.animate([{ scale: 1 }, { scale: 1.17 }, { scale: 1 }], { duration: 430, iterations: 3, easing: 'ease-in-out' });
  }
  function snoreZ() {
    const [x, y] = pufu.screen(46, 300);
    Bits.add('z', x, y, { vx: rnd(14, 30), vy: -46, wave: 22, r: rnd(10, 17), c: '#fff3c4', life: 2.5, rot: 0, still: true });
  }
  function splash(x, y, n) {
    Bits.burst('water', x, y, n, { speed: 380, r: 4.4, c: '#c9f4ff', g: 900, angle: -Math.PI / 2, spread: 1.1, area: 90 * L.u, life: 0.7 });
  }

  /* ---------- title letters ---------- */
  let title = null;
  function makeTitle() {
    const size = Math.min(L.W * 0.3, (L.H - L.top) * 0.19, 170),
      font = `700 ${size}px DynaPuff, sans-serif`,
      probe = sheet(4, 4).g;
    probe.font = font;
    const cols = ['#ff7a5c', '#ffd25e', '#49c8d6', '#ff8db7'],
      list = [...'Pufu'].map((c, i) => ({ c, w: probe.measureText(c).width, col: cols[i] })),
      sum = list.reduce((a, q) => a + q.w, 0);
    let x = -sum / 2;
    title = list.map((q, i) => {
      const pad = size * 0.24,
        s = sheet(q.w + pad * 2, size * 1.5),
        G = s.g;
      G.font = font;
      G.textBaseline = 'alphabetic';
      G.lineJoin = 'round';
      const bx = pad,
        by = size * 1.1;
      G.save();
      G.shadowColor = 'rgba(20,0,50,.5)';
      G.shadowBlur = 14 * DPR;
      G.shadowOffsetY = 7 * DPR;
      G.lineWidth = size * 0.2;
      G.strokeStyle = '#fff5e1';
      G.strokeText(q.c, bx, by);
      G.restore();
      const ink = sheet(q.w + pad * 2, size * 1.5);
      ink.g.font = font;
      ink.g.fillStyle = q.col;
      ink.g.fillText(q.c, bx, by);
      ink.g.globalCompositeOperation = 'source-atop';
      ink.g.globalAlpha = 0.7;
      ink.g.fillStyle = fuzz(ink.g, 'felt');
      ink.g.fillRect(0, 0, ink.w, ink.h);
      G.drawImage(ink.c, 0, 0, ink.w, ink.h);
      G.setLineDash([size * 0.055, size * 0.06]);
      G.lineCap = 'round';
      G.lineWidth = size * 0.022;
      G.strokeStyle = mix(q.col, '#5a1030', 0.45);
      G.strokeText(q.c, bx, by);
      const o = { im: s.c, w: s.w, h: s.h, x: x + q.w / 2, i };
      x += q.w;
      return o;
    });
  }
  function drawTitle() {
    if (!title) return;
    const out = titleOut ? time - titleOut : 0;
    if (out > 0.9) {
      title = null;
      return;
    }
    const [, hy] = pufu.screen(0, 320),
      y = L.top * 0.4 + (hy - L.top * 0.4) * 0.48;
    for (const q of title) {
      const t = Math.max(0, out - q.i * 0.05),
        b = calm ? 0 : Math.sin(time * 1.7 + q.i * 0.9);
      g.save();
      g.translate(L.cx + q.x, y + b * 5 - easeOut(Math.min(1, t * 9)) * -14 - t * t * 2600);
      g.rotate([-0.07, 0.05, -0.04, 0.07][q.i] + b * 0.025 + t * (q.i % 2 ? 1 : -1));
      g.drawImage(q.im, -q.w / 2, -q.h * 0.56, q.w, q.h);
      g.restore();
    }
  }

  /* ---------- drawing ---------- */
  function drawScene() {
    const s = Scene[scene],
      name = scene === 'title' ? 'home' : scene;
    if (s.draw) {
      s.draw();
      return;
    }
    g.drawImage(background(name), 0, 0, L.W, L.H);
    if (s.under) s.under();
    if (s.back) s.back();
    if (name === 'home') pufu.shadow(g);
    pufu.draw(g);
    if (PAINT_FRONT[name]) g.drawImage(front(name), 0, 0, L.W, L.H);
    if (scene === 'title') Scene.home.over();
    else if (s.over) s.over();
    if (s.top) s.top();
    if (s.veil) s.veil();
    if (dark > 0.005) {
      const f = g.createRadialGradient(L.cx, L.floor - 190 * L.u, 60 * L.u, L.cx, L.floor - 190 * L.u, Math.max(L.W, L.H) * 0.75);
      f.addColorStop(0, `rgba(36,18,100,${0.42 * dark})`);
      f.addColorStop(1, `rgba(18,8,62,${0.9 * dark})`);
      g.fillStyle = f;
      g.fillRect(0, 0, L.W, L.H);
    }
    Bits.draw(g);
    if (title) drawTitle();
  }
  function draw() {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.globalAlpha = 1;
    if (!wipe) {
      drawScene();
      return;
    }
    g.drawImage(snap, 0, 0, L.W, L.H);
    const u = easeInOut(clamp(wipe.t / 0.62)),
      R = Math.hypot(Math.max(wipe.x, L.W - wipe.x), Math.max(wipe.y, L.H - wipe.y)) + 30,
      r = Math.max(1, R * u);
    g.save();
    g.beginPath();
    g.arc(wipe.x, wipe.y, r, 0, TAU);
    g.clip();
    drawScene();
    g.restore();
    g.lineWidth = 13;
    g.strokeStyle = '#fff5e1';
    g.beginPath();
    g.arc(wipe.x, wipe.y, r, 0, TAU);
    g.stroke();
    stitch(g, oval(wipe.x, wipe.y, r), '#f0447d', { w: 3, dash: [9, 9] });
  }

  /* ---------- loop ---------- */
  let last = 0,
    slow = 0,
    frames = 0,
    drops = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const gap = (ts - last) / 1000;
    last = ts;
    const dt = clamp(gap || 0.016, 0.001, 0.05);
    time += dt;
    if (document.hidden) return;
    for (const t of [...timers]) {
      t.t -= dt;
      if (t.t <= 0) {
        timers.splice(timers.indexOf(t), 1);
        if (t.scene === scene) t.fn();
      }
    }
    if (wipe) {
      wipe.t += dt;
      if (wipe.t > 0.64) wipe = null;
    }
    if (started && !S.asleep && scene !== 'clouds') for (const k of NEEDS) if (S[k] > LOW) S[k] -= (DROP[k] / 3600) * dt;
    if (started) dark = near(dark, 0, 3.4, dt);
    P.speed *= Math.exp(-9 * dt);
    if (P.down && Scene[scene].hold && typeof Scene[scene].hold === 'function') Scene[scene].hold(dt);
    Scene[scene].step(dt);
    if (faceT > 0) {
      faceT -= dt;
      if (faceT <= 0) {
        if (pufu.eye !== 'sleep') pufu.eye = 'open';
        pufu.blushTo = 0;
      }
    } else if (!S.asleep && scene !== 'title' && scene !== 'clouds') pufu.mood = restMood();
    spots(dt);
    pufu.fat = near(pufu.fat, scene === 'clouds' ? 0 : S.full / 100, 2, dt);
    pufu.step(dt, scene === 'title' ? null : Snd.beat());
    Bits.step(dt);
    if (sayT > 0) {
      sayT -= dt;
      if (sayT <= 0) $('bubble').classList.remove('open');
      else if (scene !== 'clouds') bubble();
    }
    stitchIn -= dt;
    meters();
    Snd.mood = mean() / 100;
    if (saveIn > 0) {
      saveIn -= dt;
      if (saveIn <= 0) save();
    }
    draw();
    /* on a slow phone, lower the resolution a step (twice at most) */
    if (started && ++frames > 90 && !wipe) {
      slow = gap > 0.026 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 70 && drops < 2 && !P.down) {
        drops++;
        cap = DPR * 0.77;
        slow = 0;
        frames = 0;
        size();
      }
    }
  }
  function spots(dt) {
    const base = PHOTO_SPOTS.length + MUD.length;
    if (pufu.spots.length < base) pufu.spots = [...PHOTO_SPOTS, ...MUD].map(s => ({ ...s, a: 0, w: 0 }));
    while (pufu.spots.length < base + S.stains.length) {
      const s = S.stains[pufu.spots.length - base];
      pufu.spots.push({ x: +s.x || 0, y: +s.y || 190, c: /^#[0-9a-f]{6}$/i.test(s.c) ? s.c : '#ffb72e', r: 7.5, sx: 1.15, a: 0, w: 0, food: true });
    }
    if (pufu.spots.length > base + S.stains.length) pufu.spots.length = base + S.stains.length;
    pufu.spots.forEach((s, i) => {
      const to = (s.food ? 1 : clamp((97 - i * 7.2 - S.clean) / 9)) * (1 - (s.w || 0));
      s.a = near(s.a, to, 6, dt);
    });
  }

  /* ---------- touch ---------- */
  function pos(e) {
    P.x = e.clientX;
    P.y = e.clientY;
  }
  cv.addEventListener('pointerdown', e => {
    if (!started || (P.down && P.id !== e.pointerId)) return;
    touchAudio();
    pos(e);
    Object.assign(P, { down: true, id: e.pointerId, sx: P.x, sy: P.y, t: time, far: 0, speed: 0, vx: 0, vy: 0, lt: performance.now() });
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (x) {
      /* not needed */
    }
    const ok = Scene[scene].down ? Scene[scene].down() : false;
    if (!ok) {
      P.down = scene === 'clouds';
      if (scene !== 'clouds') {
        pufu.look.x = clamp((P.x - L.cx) / (140 * L.u), -1, 1);
        pufu.look.y = clamp((P.y - pufu.mouthXY[1]) / (180 * L.u), -1, 1);
        Snd.fx('bubble');
        Bits.burst('star', P.x, P.y, 5, { speed: 90, r: 6, colors: ['#fff', '#ffd25e'], life: 0.5 });
      }
    }
  });
  cv.addEventListener('pointermove', e => {
    if (!P.down) {
      if (e.pointerType === 'mouse' && started && !S.asleep && scene !== 'clouds') {
        pufu.look.x = clamp((e.clientX - L.cx) / (200 * L.u), -1, 1);
        pufu.look.y = clamp((e.clientY - pufu.mouthXY[1]) / (240 * L.u), -1, 1);
      }
      return;
    }
    if (e.pointerId !== P.id) return;
    const x = P.x,
      y = P.y;
    pos(e);
    const dx = P.x - x,
      dy = P.y - y,
      now = performance.now(),
      dt = Math.max(4, now - P.lt) / 1000;
    P.lt = now;
    P.far += Math.hypot(dx, dy);
    P.vx = lerp(P.vx, dx / dt, 0.4);
    P.vy = lerp(P.vy, dy / dt, 0.4);
    P.speed = Math.max(P.speed * 0.8, Math.hypot(dx, dy) / dt);
    if (Scene[scene].move) Scene[scene].move(dx, dy);
  });
  const lift = e => {
    if (!P.down || e.pointerId !== P.id) return;
    P.down = false;
    if (performance.now() - P.lt > 90) P.vx = P.vy = 0;
    if (Scene[scene].up) Scene[scene].up(P.far < 11 && time - P.t < 0.4);
  };
  cv.addEventListener('pointerup', lift);
  cv.addEventListener('pointercancel', lift);
  for (const type of ['touchmove', 'gesturestart'])
    document.addEventListener(
      type,
      e => {
        if (!e.target.closest('.sheet')) e.preventDefault();
      },
      { passive: false }
    );
  document.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (!started || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (!$('about').hidden) {
      if (k === 'Escape') about(false);
      return;
    }
    if (scene === 'clouds') {
      if (k === 'ArrowLeft' || k === 'a') {
        Clouds.key = -1;
        e.preventDefault();
      }
      if (k === 'ArrowRight' || k === 'd') {
        Clouds.key = 1;
        e.preventDefault();
      }
      if (k === 'Escape') go('home');
      return;
    }
    const d = DOCK[+k - 1];
    if (d) d.el.click();
  });
  addEventListener('keyup', e => {
    if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) Clouds.key = 0;
  });

  /* ---------- buttons at the top ---------- */
  function touchAudio() {
    if (started) Snd.wake();
  }
  function muteUI() {
    $('sound').setAttribute('aria-pressed', quiet);
    $('sound').setAttribute('aria-label', quiet ? 'Sesi aç' : 'Sesi kapat');
  }
  $('sound').addEventListener('click', () => {
    quiet = !quiet;
    Snd.init();
    Snd.wake();
    Snd.mute(quiet);
    muteUI();
    if (!quiet) Snd.fx('pop');
    try {
      localStorage.setItem(DEVICE, JSON.stringify({ quiet }));
    } catch (e) {
      /* private tab */
    }
  });
  /* Pufu's head looking over the top edge of a card */
  function peek(id, mood, eye) {
    const c = $(id).querySelector('canvas'),
      w = 190,
      h = 108,
      p = new Pufu();
    c.width = w * DPR;
    c.height = h * DPR;
    Object.assign(p, { s: 0.8, x: w / 2, y: h + 190 * 0.8, mood, smile: mood, eye, rimA: 0.3, blush: eye === 'happy' ? 0.8 : 0 });
    p.spots = pufu.spots;
    const k = c.getContext('2d');
    k.scale(DPR, DPR);
    p.draw(k);
  }
  function about(open) {
    if (open && !started) return;
    if (open) {
      const happy = restMood() > 0.5;
      $('aboutAge').textContent = `${days()} günlük.`;
      $('aboutBest').textContent = S.best ? `Bulutlarda en çok ${S.best} metreye çıktı.` : 'Bulutlarda henüz zıplamadı.';
      peek('about', restMood(), happy ? 'happy' : 'open');
      Snd.fx('pop');
      Snd.talk('ask');
    } else Snd.fx('tap');
    $('about').hidden = !open;
    $(open ? 'aboutClose' : 'tag').focus({ preventScroll: true });
  }
  $('tag').addEventListener('click', () => about(true));
  $('aboutClose').addEventListener('click', () => about(false));
  $('exit').addEventListener('click', () => go('home', L.W - 60, 30));
  $('cardHome').addEventListener('click', () => go('home'));
  $('again').addEventListener('click', () => {
    touchAudio();
    if (S.energy < 12) {
      go('bedroom');
      return;
    }
    $('card').hidden = true;
    pufu.calm();
    pufu.brow = 0;
    Bits.list = [];
    faceT = 0;
    Scene.clouds.enter();
    Snd.fx('pop');
  });
  $('start').addEventListener('click', () => {
    Snd.init();
    Snd.wake();
    Snd.mute(quiet);
    Snd.fx('lamp');
    started = true;
    titleOut = time;
    $('start').remove();
    note();
    pufu.leanTo = 0;
    const first = !S.met;
    if (S.asleep) {
      dark = 0.6;
      scene = 'home';
      go('bedroom', L.cx, L.H * 0.6, true);
      return;
    }
    scene = 'home';
    document.body.dataset.room = 'home';
    for (const d of DOCK) d.el.setAttribute('aria-current', d.id === 'home');
    Scene.home.part = null;
    idle = first ? 9 : 7;
    Snd.play('home');
    Bits.list = [];
    pufu.yawn();
    Snd.talk('yawn');
    pufu.mood = restMood();
    after(1.4, () => {
      face(0.9, 'happy', 1.5, 0.6);
      pufu.hop(40);
      hearts(2);
      say(
        first
          ? 'Merhaba! Ben Pufu.'
          : away > 6
            ? 'Neredeydin? Özledim!'
            : pick([
                'Aa, geldin!',
                'Seni bekliyordum.',
                { morning: 'Günaydın!', day: 'Oh, iyi uyumuşum.', evening: 'İyi akşamlar!', night: 'Aa, hâlâ uyanık mısın?' }[dayPart()]
              ]),
        2.5,
        first ? 'hello' : 'happy'
      );
    });
    if (first) {
      S.met = true;
      soon();
      after(4.3, () => {
        if (scene !== 'home') return;
        Snd.fx('growl');
        pufu.sway.kick(70);
        say('Karnım guruldadı. Mutfağa gidelim mi?', 4, 'ask');
        nudge(DOCK[0].el);
        idle = 12;
      });
    }
  });
  /* capture: the save has to be written before hesap.js sends it off */
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        if (started) save();
        Snd.sleep();
      } else {
        if (started) {
          pass(S);
          Snd.wake();
        }
        last = performance.now();
      }
    },
    true
  );
  addEventListener(
    'pagehide',
    () => {
      if (started) save();
    },
    true
  );

  /* ---------- size ---------- */
  let cap = 3;
  function size() {
    const W = innerWidth,
      H = innerHeight;
    if (!W || !H) return;
    DPR = Math.min(devicePixelRatio || 1, cap, Math.max(1, Math.sqrt(2.7e6 / (W * H))));
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    const head = document.querySelector('header'),
      nav = document.querySelector('nav');
    layout(W, H, head.offsetHeight + 4, nav.offsetHeight + 10);
    dropBackgrounds();
    for (const k in SPRITE) delete SPRITE[k];
    if (scene !== 'clouds') seat();
    else if (Clouds.run) Clouds.k = Clouds.scale();
    Scene.home.place();
    Scene.kitchen.place();
    Scene.bath.place();
    if (!titleOut) makeTitle();
    bubble();
    wipe = null;
  }
  let sizing = 0;
  addEventListener('resize', () => {
    clearTimeout(sizing);
    sizing = setTimeout(size, 120);
  });

  function boot() {
    const read = key => {
      try {
        return JSON.parse(localStorage.getItem(key));
      } catch (e) {
        return null;
      }
    };
    quiet = !!read(DEVICE)?.quiet;
    const here = read(KEY);
    if (here) {
      S = tidy(here);
      away = (Date.now() - S.t) / 3600000;
      pass(S);
    }
    makeFuzz();
    const skin = document.createElement('canvas');
    skin.width = skin.height = 256;
    const sg = skin.getContext('2d');
    sg.globalAlpha = 0.42;
    sg.drawImage(FUZZ.felt, 0, 0);
    document.documentElement.style.setProperty('--felt', `url(${skin.toDataURL()}) 0 0/150px`);
    size();
    muteUI();
    meters(true);
    Scene.title.enter();
    pufu.x = L.cx;
    requestAnimationFrame(frame);
    const idleDo = window.requestIdleCallback || (f => setTimeout(f, 120));
    ['kitchen', 'bath', 'bedroom'].forEach(n =>
      idleDo(() => {
        if (!BG[n]) {
          background(n);
          front(n);
        }
      })
    );
    if (document.fonts)
      document.fonts.load('700 40px DynaPuff', 'Pufuğş').then(() => {
        if (!titleOut) makeTitle();
        delete BG.home;
      });
    if (lab) for (const b of document.querySelectorAll('[data-nasildi]')) b.hidden = false;
  }
  boot();

  /* for tests */
  window.PUFU = {
    get S() {
      return S;
    },
    set S(v) {
      S = v;
    },
    pufu,
    go,
    Scene,
    Clouds,
    P,
    L,
    get scene() {
      return scene;
    }
  };
}
