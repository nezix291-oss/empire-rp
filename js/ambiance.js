'use strict';
/* =========================================================================
 * Ambiance : mode normal / mode Noël (décor, neige, guirlande)
 * et petite musique générée dans le navigateur (aucun fichier audio),
 * qui change selon le mode. Les choix sont gardés dans ce navigateur.
 * ========================================================================= */

Object.assign(ICONS, {
  snow: '<path d="M12 2.5v19M4.2 7l15.6 10M4.2 17 19.8 7"/><path d="m9.5 4 2.5 2 2.5-2M9.5 20l2.5-2 2.5 2M3.6 10.4l3 .6-1 2.8M20.4 13.6l-3-.6 1-2.8M5.6 13.6l1-2.8-3-.4M18.4 10.4l-1 2.8 3 .4"/>',
  music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  mute: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/><path d="M3 3l18 18"/>',
});

/* ---------- Mode ---------- */
const Season = {
  get() {
    let v = null;
    try { v = localStorage.getItem('rpnet_season'); } catch (e) { /* */ }
    return v || (new Date().getMonth() === 11 ? 'noel' : 'normal');
  },
  set(v) { try { localStorage.setItem('rpnet_season', v); } catch (e) { /* */ } applySeason(); Music.refresh(); },
};
function applySeason() {
  document.documentElement.classList.toggle('xmas', Season.get() === 'noel');
  if (!document.querySelector('.snow')) {
    const d = document.createElement('div');
    d.className = 'snow'; d.setAttribute('aria-hidden', 'true');
    let h = '';
    const rnd = seeded(7);
    for (let i = 0; i < 70; i++) {
      h += `<i style="left:${(rnd() * 100).toFixed(2)}%;--s:${(2 + rnd() * 5).toFixed(1)}px;--d:${(8 + rnd() * 12).toFixed(1)}s;--dl:${(-rnd() * 20).toFixed(1)}s;--x:${((rnd() - .5) * 120).toFixed(0)}px;--o:${(.35 + rnd() * .6).toFixed(2)}"></i>`;
    }
    d.innerHTML = h;
    document.body.appendChild(d);
  }
}
const ambianceButtons = () => {
  const noel = Season.get() === 'noel';
  return `<button class="icon-btn amb-btn amb-season ${noel ? 'on' : ''}" data-action="toggle-season" title="${noel ? 'Passer en mode normal' : 'Passer en mode Noël'}" aria-label="Mode Noël">${icon('snow', 18)}</button>
  ${typeof EMBED !== 'undefined' && EMBED ? '' : `<button class="icon-btn amb-btn amb-music ${Music.on ? 'on' : ''}" data-action="toggle-music" title="${Music.on ? 'Couper la musique' : 'Lancer la musique'}" aria-label="Musique">${icon(Music.on ? 'music' : 'mute', 18)}</button>`}`;
};

/* ---------- Musique ----------
 * Un petit orchestre synthétisé dans le navigateur (aucun fichier audio) :
 * réverbération + compresseur, boîte à musique, glockenspiel, harpe, cordes,
 * chœur, basse, nappe, grelots, timbales, cheminée et vent.
 * Un morceau = une liste d'événements { b: temps, t: instrument, n: note(s) midi, d: durée en temps, v: volume }. */
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const CH = {
  C: [60, 64, 67], G: [55, 59, 62], G7: [55, 59, 62, 65], F: [53, 57, 60], Am: [57, 60, 64],
  Am7: [57, 60, 64, 67], Fmaj7: [53, 57, 60, 64], Cmaj7: [60, 64, 67, 71], Gsus: [55, 60, 62],
  Em7: [52, 55, 59, 62], Dm7: [50, 53, 57, 60], Esus: [52, 57, 59], E: [52, 56, 59],
};

/* Noël : « Douce nuit » (Franz Gruber, 1818, domaine public), en 3 temps. */
function songNoel() {
  const G = 67, A = 69, E = 64, D5 = 74, B = 71, C5 = 72, F5 = 77, E5 = 76, F = 65, D = 62, C = 60;
  const mel = [
    [G, 1.5], [A, .5], [G, 1], [E, 3], [G, 1.5], [A, .5], [G, 1], [E, 3],
    [D5, 2], [D5, 1], [B, 3], [C5, 2], [C5, 1], [G, 3],
    [A, 2], [A, 1], [C5, 1.5], [B, .5], [A, 1], [G, 1.5], [A, .5], [G, 1], [E, 3],
    [A, 2], [A, 1], [C5, 1.5], [B, .5], [A, 1], [G, 1.5], [A, .5], [G, 1], [E, 3],
    [D5, 2], [D5, 1], [F5, 1.5], [D5, .5], [B, 1], [C5, 3], [E5, 3],
    [C5, 1.5], [G, .5], [E, 1], [G, 1.5], [F, .5], [D, 1], [C, 6],
  ];
  const bars = ['C', 'C', 'C', 'C', 'G', 'G', 'C', 'C', 'F', 'F', 'C', 'C', 'F', 'F', 'C', 'C', 'G', 'G', 'C', 'C', 'C', 'G7', 'C', 'C'];
  const ev = [];
  const intro = 3;
  // glockenspiel en cascade + timbale pour ouvrir
  [96, 93, 91, 88, 86, 84, 81, 79].forEach((m, i) => ev.push({ b: i * .12, t: 'glock', n: m, v: .5 }));
  ev.push({ b: 0, t: 'timbale', n: 43, v: .9 });
  let b = intro;
  mel.forEach(([m, d]) => { ev.push({ b, t: 'boite', n: m + 12, d, v: 1 }); b += d; });
  bars.forEach((c, i) => {
    const t0 = intro + i * 3, ch = CH[c];
    ev.push({ b: t0, t: 'basse', n: ch[0] - 24, d: 2.8, v: 1 });
    ch.slice(0, 3).forEach((m, j) => ev.push({ b: t0 + j, t: 'harpe', n: m, v: j ? .6 : .8 }));
    if (i % 2 === 0) ev.push({ b: t0, t: 'cordes', n: ch, d: 6, v: 1 });
    if (i >= 8) ev.push({ b: t0, t: 'choeur', n: ch, d: 3, v: i >= 16 ? 1 : .6 });
    if (i >= 4 && i < 23) { ev.push({ b: t0 + 1, t: 'grelots', v: .6 }); ev.push({ b: t0 + 2, t: 'grelots', v: .35 }); }
  });
  const end = intro + bars.length * 3;
  [79, 81, 84, 86, 88, 91, 93, 96].forEach((m, i) => ev.push({ b: end - 3 + i * .14, t: 'glock', n: m, v: .45 }));
  return { tempo: 92, longueur: end, pause: 3, ev: ev.sort((x, y) => x.b - y.b), cheminee: true, gain: .42 };
}

/* Normal : ambiance de ville la nuit, calme. */
function songVille() {
  const prog = ['Am7', 'Fmaj7', 'Cmaj7', 'Gsus', 'Am7', 'Fmaj7', 'Dm7', 'Esus'];
  const order = [0, 1, 2, 3, 2, 1, 2, 3];
  const chimes = [76, 72, 79, 74, 76, 69, 77, 71];
  const ev = [];
  prog.forEach((c, i) => {
    const ch = CH[c], t0 = i * 4;
    const arp = ch.concat(ch.map(m => m + 12));
    ev.push({ b: t0, t: 'nappe', n: ch, d: 4 });
    ev.push({ b: t0, t: 'basse', n: ch[0] - 12, d: 3.6, v: 1 });
    order.forEach((o, j) => ev.push({ b: t0 + j / 2, t: 'pincee', n: arp[(o + (i % 2)) % arp.length] + 12, v: j === 0 ? 1 : .7 }));
    if (i % 2 === 1) ev.push({ b: t0 + 3, t: 'boite', n: chimes[i] + 12, d: 2, v: .45 });
  });
  return { tempo: 66, longueur: prog.length * 4, pause: 0, ev: ev.sort((x, y) => x.b - y.b), vent: true, gain: .32 };
}
const SONGS = { noel: songNoel, normal: songVille };

class Orchestre {
  constructor(ctx, dest, reverb, mode) {
    this.ctx = ctx; this.reverb = reverb;
    this.song = (SONGS[mode] || SONGS.normal)();
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.out.gain.linearRampToValueAtTime(this.song.gain, ctx.currentTime + 3);
    this.out.connect(dest);
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.start = ctx.currentTime + .4; this.idx = 0; this.nextCrackle = ctx.currentTime + 1;
    if (this.song.vent) this.wind();
    this.timer = setInterval(() => this.schedule(), 120);
    this.schedule();
  }
  schedule() {
    const c = this.ctx, horizon = c.currentTime + 1.2, s = this.song, spb = 60 / s.tempo;
    for (let k = 0; k < 600; k++) {
      if (this.idx >= s.ev.length) {
        const nextStart = this.start + (s.longueur + s.pause) * spb;
        if (nextStart > horizon) break;
        this.start = nextStart; this.idx = 0; continue;
      }
      const e = s.ev[this.idx], t = this.start + e.b * spb;
      if (t > horizon) break;
      if (t >= c.currentTime - .05) this.play(e, t, spb);
      this.idx++;
    }
    if (s.cheminee) {
      while (this.nextCrackle < horizon) {
        this.crackle(this.nextCrackle);
        this.nextCrackle += .1 + Math.random() * (Math.random() < .15 ? 1.4 : .45);
      }
    }
  }
  play(e, t, spb) {
    const v = e.v == null ? 1 : e.v;
    switch (e.t) {
      case 'boite': return this.boite(hz(e.n), t, e.d * spb, .05 * v);
      case 'glock': return this.glock(hz(e.n), t, .02 * v);
      case 'harpe': return this.harpe(hz(e.n), t, .016 * v);
      case 'pincee': return this.pincee(hz(e.n), t, v);
      case 'basse': return this.basse(hz(e.n), t, e.d * spb, .05 * v);
      case 'nappe': return this.nappe(e.n.map(hz), t, e.d * spb);
      case 'cordes': return this.cordes(e.n.map(hz), t, e.d * spb, .006 * v);
      case 'choeur': return this.choeur(e.n.map(hz), t, e.d * spb, .008 * v);
      case 'grelots': return this.grelots(t, v);
      case 'timbale': return this.timbale(hz(e.n), t, .09 * v);
    }
  }
  /* --- briques --- */
  send(node, wet) {
    node.connect(this.out);
    if (this.reverb && wet) { const g = this.ctx.createGain(); g.gain.value = wet; node.connect(g); g.connect(this.reverb); }
  }
  osc(type, f, t0, t1, dest, amp = 1, detune = 0) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = f; o.detune.value = detune; g.gain.value = amp;
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t1);
    return o;
  }
  env(t, attack, peak, end, holdUntil) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    if (holdUntil) { g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.setValueAtTime(peak, holdUntil); g.gain.linearRampToValueAtTime(0.0001, end); }
    else { g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, end); }
    return g;
  }
  lowpass(f, q = .5) { const b = this.ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = q; return b; }
  vibrato(oscs, t0, t1, rate, depth, delay) {
    const l = this.ctx.createOscillator(), g = this.ctx.createGain();
    l.frequency.value = rate; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(depth, t0 + delay + .3);
    l.connect(g); oscs.forEach(o => g.connect(o.detune)); l.start(t0); l.stop(t1);
  }
  /* --- instruments --- */
  boite(f, t, dur, vol) {           // boîte à musique : sinus + harmoniques métalliques
    const end = t + Math.max(.9, dur * 1.8), g = this.env(t, .004, vol, end);
    this.osc('sine', f, t, end, g, 1); this.osc('sine', f * 2, t, end, g, .3);
    this.osc('sine', f * 3.99, t, end, g, .07); this.osc('sine', f * 5.42, t, t + .25, g, .05);
    this.send(g, .55);
  }
  glock(f, t, vol) {
    const end = t + 1.1, g = this.env(t, .002, vol, end);
    this.osc('sine', f, t, end, g, 1); this.osc('sine', f * 2.76, t, t + .5, g, .28); this.osc('sine', f * 5.4, t, t + .18, g, .12);
    this.send(g, .7);
  }
  harpe(f, t, vol) {
    const end = t + 1.3, g = this.env(t, .003, vol, end), lp = this.lowpass(3200);
    lp.connect(g); this.osc('triangle', f, t, end + .05, lp, 1); this.osc('sine', f * 2, t, t + .6, lp, .38);
    this.send(g, .5);
  }
  pincee(f, t, v) {
    const end = t + 1.4, g = this.env(t, .01, .03 * v, end), lp = this.lowpass(2200);
    lp.connect(g); this.osc('triangle', f, t, end + .05, lp, 1); this.osc('sine', f * 2, t, end + .05, lp, .25);
    this.send(g, .6);
  }
  basse(f, t, dur, vol) {
    const end = t + dur, g = this.env(t, .012, vol, end);
    this.osc('sine', f, t, end + .05, g, 1); this.osc('triangle', f * 2, t, end + .05, g, .12);
    this.send(g, .12);
  }
  nappe(fs, t, dur) {
    const end = t + dur + .6, g = this.env(t, Math.min(1.4, dur * .35), .011, end, t + dur * .8), lp = this.lowpass(1300, .4);
    lp.connect(g); fs.forEach(f => { this.osc('triangle', f, t, end + .05, lp, 1, -7); this.osc('triangle', f, t, end + .05, lp, 1, 7); });
    this.send(g, .5);
  }
  cordes(fs, t, dur, vol) {
    const end = t + dur + .5, g = this.env(t, Math.min(.5, dur * .3), vol, end, t + dur * .85), lp = this.lowpass(2100);
    lp.connect(g);
    const os = []; fs.forEach(f => [-9, 9].forEach(dt => os.push(this.osc('sawtooth', f, t, end + .05, lp, 1, dt))));
    this.vibrato(os, t, end, 5.6, 6, .2);
    this.send(g, .7);
  }
  choeur(fs, t, dur, vol) {         // voyelle « ah » : deux formants
    const end = t + dur + .7, g = this.env(t, Math.min(.7, dur * .4), vol, end, t + dur * .8);
    const f1 = this.ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 760; f1.Q.value = 5;
    const f2 = this.ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1180; f2.Q.value = 7;
    const boost = this.ctx.createGain(); boost.gain.value = 3;
    f1.connect(boost); f2.connect(boost); boost.connect(g);
    const os = []; fs.forEach((f, i) => { const o = this.osc('sawtooth', f, t, end + .05, f1, 1.4, i % 2 ? 6 : -6); o.connect(f2); os.push(o); });
    this.vibrato(os, t, end, 4.8, 5, .4);
    this.send(g, .8);
  }
  grelots(t, v) {                   // grelots de traîneau : bruit aigu + petites cloches
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
    const g = this.env(t, .004, .015 * v, t + .14);
    src.connect(hp); hp.connect(g); src.start(t, Math.random() * 1.5, .16);
    [4700 + Math.random() * 900, 6100 + Math.random() * 1200].forEach((f, i) => {
      const s = t + i * .012, e = this.env(s, .003, .006 * v, s + .1);
      this.osc('sine', f, s, s + .12, e, 1); e.connect(g);
    });
    this.send(g, .25);
  }
  timbale(f, t, vol) {
    const end = t + 1.4, g = this.env(t, .004, vol, end), o = this.ctx.createOscillator();
    o.type = 'sine'; o.frequency.setValueAtTime(f * 1.35, t); o.frequency.exponentialRampToValueAtTime(f, t + .09);
    o.connect(g); o.start(t); o.stop(end + .05);
    const src = this.ctx.createBufferSource(); src.buffer = this.noise;
    const lp = this.lowpass(500), n = this.env(t, .002, vol * .5, t + .12);
    src.connect(lp); lp.connect(n); n.connect(g); src.start(t, Math.random(), .15);
    this.send(g, .35);
  }
  crackle(t) {                      // feu de cheminée
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1200 + Math.random() * 3000; bp.Q.value = .9;
    const len = .006 + Math.random() * .025, g = this.env(t, .002, .003 + Math.random() * .009, t + len + .02);
    src.connect(bp); bp.connect(g); g.connect(this.out); src.start(t, Math.random() * 1.8, len + .03);
  }
  wind() {                          // vent léger sur la ville
    const c = this.ctx, len = 2 * c.sampleRate, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = .7;
    const g = c.createGain(); g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.03, c.currentTime + 3);
    const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = .045; depth.gain.value = 260;
    lfo.connect(depth); depth.connect(bp.frequency);
    src.connect(bp); bp.connect(g); g.connect(this.out); src.start(); lfo.start();
    this.windNodes = [src, lfo];
  }
  stop() {
    clearInterval(this.timer);
    const t = this.ctx.currentTime, out = this.out;
    out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0.0001, t + .8);
    setTimeout(() => { (this.windNodes || []).forEach(n => { try { n.stop(); } catch (e) { /* */ } }); try { out.disconnect(); } catch (e) { /* */ } }, 2000);
  }
}

const Music = {
  ctx: null, master: null, reverb: null, band: null, on: false,
  pref() { try { return localStorage.getItem('rpnet_music') === '1'; } catch (e) { return false; } },
  toggle() {
    if (this.on) { this.stop(); try { localStorage.setItem('rpnet_music', '0'); } catch (e) { /* */ } }
    else { try { localStorage.setItem('rpnet_music', '1'); } catch (e) { /* */ } this.start(); }
  },
  setup() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (this.ctx) return true;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = .75;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = .005; comp.release.value = .2;
    this.master.connect(comp); comp.connect(c.destination);
    // réverbération : réponse impulsionnelle générée (bruit qui décroît)
    const len = Math.floor(c.sampleRate * 2.2), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const conv = c.createConvolver(); conv.buffer = ir;
    this.reverb = c.createGain(); this.reverb.gain.value = .3;
    this.reverb.connect(conv); conv.connect(this.master);
    return true;
  },
  start() {
    if (!this.setup()) return toast('La musique n\'est pas disponible sur ce navigateur.');
    this.ctx.resume();
    if (this.band) this.band.stop();
    this.band = new Orchestre(this.ctx, this.master, this.reverb, Season.get());
    this.on = true;
  },
  stop() { this.on = false; if (this.band) { this.band.stop(); this.band = null; } },
  refresh() { if (this.on) { this.stop(); setTimeout(() => { if (!this.on && this.pref()) this.start(); }, 900); } },
};

/* La musique ne peut démarrer qu'après un geste de l'utilisateur (règle des navigateurs). */
function resumeMusicOnGesture() {
  if (!Music.pref()) return;
  const go = e => { if (e && e.target && e.target.closest && e.target.closest('[data-action="toggle-music"]')) return; if (!Music.on && Music.pref()) { Music.start(); if (typeof render === 'function') scheduleRender(); } };
  window.addEventListener('pointerdown', go, { once: true });
  window.addEventListener('keydown', go, { once: true });
}

Object.assign(Actions, {
  'toggle-season': () => { Season.set(Season.get() === 'noel' ? 'normal' : 'noel'); render(); },
  'toggle-music': () => { Music.toggle(); render(); },
});

applySeason();
resumeMusicOnGesture();
