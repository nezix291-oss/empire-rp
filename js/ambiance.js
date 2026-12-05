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
  <button class="icon-btn amb-btn amb-music ${Music.on ? 'on' : ''}" data-action="toggle-music" title="${Music.on ? 'Couper la musique' : 'Lancer la musique'}" aria-label="Musique">${icon(Music.on ? 'music' : 'mute', 18)}</button>`;
};

/* ---------- Musique ----------
 * Chaque morceau = plusieurs pistes de même longueur (en temps).
 * Une note = [midi | null (silence), durée en temps, voix]. */
const VOICES = {
  bell: { parts: [[1, 'sine', 1], [2, 'sine', .32], [3.01, 'sine', .12]], attack: .004, release: 1.9 },
  pluck: { parts: [[1, 'triangle', .75]], attack: .01, release: .9 },
  soft: { parts: [[1, 'sine', .8], [2, 'triangle', .1]], attack: .03, release: 1.7 },
  pad: { parts: [[1, 'sine', .45], [2.003, 'sine', .08]], attack: .35, release: 1.15 },
};

function jingleBells() {
  const E = 64, F = 65, G = 67, C = 60, D = 62;
  const A = [[E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, .5], [E, 4]];
  const B = [[F, 1], [F, 1], [F, 1.5], [F, .5], [F, 1], [E, 1], [E, 1], [E, .5], [E, .5], [E, 1], [D, 1], [D, 1], [E, 1], [D, 2], [G, 2]];
  const Cend = [[F, 1], [F, 1], [F, 1.5], [F, .5], [F, 1], [E, 1], [E, 1], [E, .5], [E, .5], [G, 1], [G, 1], [F, 1], [D, 1], [C, 4]];
  const melody = [...A, ...B, ...A, ...Cend].map(([m, d]) => [m + 12, d, 'bell']);
  const bar = (r, f) => [[r, 2, 'pluck'], [f, 2, 'pluck']];
  const bass = [
    ...bar(48, 55), ...bar(48, 55), ...bar(48, 55), ...bar(48, 55),
    ...bar(53, 48), ...bar(48, 55), ...bar(50, 45), ...bar(43, 50),
    ...bar(48, 55), ...bar(48, 55), ...bar(48, 55), ...bar(48, 55),
    ...bar(53, 48), ...bar(48, 55), ...bar(43, 50), ...bar(48, 55),
  ];
  return { beat: .27, gain: .065, tracks: [melody, bass, [[null, 4]].concat(Array(15).fill([null, 4]))] };
}
function cityLofi() {
  const chords = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 64]];
  const order = [0, 2, 1, 3, 2, 1, 3, 2];
  const arp = [], bass = [], pad = [];
  chords.forEach(ch => {
    order.forEach(i => arp.push([ch[i] + 12, .5, 'soft']));
    bass.push([ch[0] - 12, 4, 'pad']);
    pad.push([ch[1], 4, 'pad']);
  });
  return { beat: .5, gain: .055, tracks: [arp, bass, pad] };
}
const SONGS = { noel: jingleBells(), normal: cityLofi() };

const Music = {
  ctx: null, master: null, on: false, timer: null, song: null, tracks: [],
  pref() { try { return localStorage.getItem('rpnet_music') === '1'; } catch (e) { return false; } },
  toggle() {
    if (this.on) { this.stop(); try { localStorage.setItem('rpnet_music', '0'); } catch (e) { /* */ } }
    else { try { localStorage.setItem('rpnet_music', '1'); } catch (e) { /* */ } this.start(); }
  },
  start() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return toast('La musique n\'est pas disponible sur ce navigateur.');
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
    }
    this.ctx.resume();
    this.song = SONGS[Season.get()] || SONGS.normal;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setValueAtTime(0, this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(this.song.gain, this.ctx.currentTime + 1.2);
    const t0 = this.ctx.currentTime + .15;
    this.tracks = this.song.tracks.map(notes => ({ notes, i: 0, next: t0 }));
    this.on = true;
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 120);
    this.tick();
  },
  stop() {
    this.on = false;
    clearInterval(this.timer);
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setValueAtTime(this.master.gain.value, t);
      this.master.gain.linearRampToValueAtTime(0, t + .4);
    }
  },
  refresh() { if (this.on) this.start(); },
  tick() {
    if (!this.on) return;
    const ahead = this.ctx.currentTime + .5, beat = this.song.beat;
    for (const tr of this.tracks) {
      while (tr.next < ahead) {
        const [m, d, v] = tr.notes[tr.i % tr.notes.length];
        if (m != null) this.note(m, tr.next, d * beat, v);
        tr.next += d * beat; tr.i++;
      }
    }
  },
  note(m, t, dur, voice) {
    const V = VOICES[voice] || VOICES.soft, c = this.ctx;
    const f = 440 * Math.pow(2, (m - 69) / 12);
    const g = c.createGain();
    g.connect(this.master);
    const end = t + Math.max(.35, dur * V.release);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(1, t + V.attack);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    for (const [ratio, type, amp] of V.parts) {
      const o = c.createOscillator(), og = c.createGain();
      o.type = type; o.frequency.value = f * ratio; og.gain.value = amp;
      o.connect(og); og.connect(g);
      o.start(t); o.stop(end + .05);
    }
  },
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
