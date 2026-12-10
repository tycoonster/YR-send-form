/* ---------- 03 your noise: a voice becomes a tattoo ---------- */
(function () {
  const root = $('#c3 .site'), cv = $('#c3cv'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const F = mk(W, H), fx = F.getContext('2d');
  const S = mk(640, 280), sx = S.getContext('2d');
  const V = { x: 168, y: 128, s: 400 }, K = W / V.s, LIMB = LIMBS.mom;
  const POS = { cx: 322, cy: 318, w: 168, rot: -7 };
  const el = { txt: $('#c3txt'), ptext: $('#c3ptext'), bars: $('#c3bars'), dur: $('#c3dur'), play: $('#c3play'), ico: $('#c3ico'), note: $('#c3note'), file: $('#c3file') };
  const NOTE = 0.24, SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
  const NOTES = { text: 'בהדגמה המילים הופכות למנגינה. באתר האמיתי מעלים הקלטה, ונוי מקבלת את הקו המדויק שלה.', heart: 'דופק לדוגמה. באתר האמיתי מעלים הקלטה של הדופק עצמו.', sea: 'גלים לדוגמה. אפשר להקליט את הים מול הסטודיו.', file: 'זו ההקלטה שלכם. היא נשארת במכשיר ולא נשלחת לשום מקום.' };
  let bg = null, booted = false, kind = 'text', style = 'bars', amps = [], notes = [], dur = 3, buf = null;
  let ac = null, live = [], playing = false, t0 = 0, raf = 0;

  function fromText() {
    const t = (el.txt.value || '').trim() || 'אני אוהבת אותך';
    notes = []; amps = [];
    for (const ch of t) {
      const code = ch.codePointAt(0);
      if (/\s/.test(ch)) { notes.push(null); amps.push(0.05, 0.04, 0.05); continue; }
      const a = 0.45 + ((code * 7) % 11) / 20;
      notes.push({ f: SCALE[code % 10], a });
      amps.push(a, a * 0.66, a * 0.34);
    }
    dur = notes.length * NOTE + 0.3;
  }
  function fromHeart() {
    const beat = [0.06, 0.05, 0.1, 0.17, 0.1, 0.05, 0.22, 1, 0.36, 0.08, 0.05, 0.12, 0.25, 0.15, 0.06, 0.05];
    amps = [...beat, ...beat, ...beat, ...beat]; dur = 3.4;
  }
  function fromSea() {
    amps = [];
    for (let i = 0; i < 64; i++) { const u = (i / 64 * 3) % 1; amps.push(0.14 + 0.78 * Math.pow(Math.sin(Math.PI * u), 2) * (0.62 + 0.38 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1))); }
    dur = 6;
  }
  function fromBuffer(b) {
    const d = b.getChannelData(0), n = 64, win = Math.floor(d.length / n);
    let mx = 0; amps = [];
    for (let i = 0; i < n; i++) { let m = 0; for (let j = i * win; j < (i + 1) * win; j += 8) { const v = Math.abs(d[j]); if (v > m) m = v; } amps.push(m); if (m > mx) mx = m; }
    amps = amps.map((v) => Math.max(0.04, mx ? v / mx : 0.04));
    dur = Math.min(b.duration, 20);
  }

  const env = (u) => { const f = clamp(u, 0, 1) * (amps.length - 1), i = Math.floor(f), j = Math.min(amps.length - 1, i + 1); return lerp(amps[i], amps[j], f - i); };
  function drawSticker() {
    const w = S.width, h = S.height, n = amps.length, mid = h / 2;
    sx.clearRect(0, 0, w, h);
    sx.fillStyle = sx.strokeStyle = '#000'; sx.lineCap = 'round'; sx.lineJoin = 'round';
    if (style === 'bars') {
      const g = (w - 24) / n; sx.lineWidth = Math.max(2.5, g * 0.52);
      for (let i = 0; i < n; i++) { const x = 12 + g * (i + 0.5), a = Math.max(3, amps[i] * (h / 2 - 14)); sx.beginPath(); sx.moveTo(x, mid - a); sx.lineTo(x, mid + a); sx.stroke(); }
    } else if (style === 'line') {
      sx.lineWidth = 3.2; sx.beginPath();
      for (let x = 8; x <= w - 8; x += 1.5) { const y = mid + env((x - 8) / (w - 16)) * (h / 2 - 14) * Math.sin(x * 0.2); if (x === 8) sx.moveTo(x, y); else sx.lineTo(x, y); }
      sx.stroke();
    } else if (style === 'dots') {
      const g = (w - 24) / n, r = Math.min(4.2, g * 0.3);
      for (let i = 0; i < n; i++) {
        const x = 12 + g * (i + 0.5), k = Math.max(1, Math.round(amps[i] * 9));
        for (let j = 0; j < k; j++) for (const s of (j ? [-1, 1] : [1])) { sx.beginPath(); sx.arc(x, mid + s * j * (h / 2 - 16) / 9, r * (1 - j / 14), 0, 6.283); sx.fill(); }
      }
    } else {
      sx.lineWidth = Math.max(2.6, 300 / n);
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 - 1.571, r0 = 46, r1 = r0 + 8 + amps[i] * 76; sx.beginPath(); sx.moveTo(w / 2 + Math.cos(a) * r0, mid + Math.sin(a) * r0); sx.lineTo(w / 2 + Math.cos(a) * r1, mid + Math.sin(a) * r1); sx.stroke(); }
    }
  }
  function buildBars() {
    el.bars.textContent = '';
    const n = Math.min(amps.length, 48);
    for (let i = 0; i < n; i++) { const b = document.createElement('i'); b.style.height = Math.round(10 + env(i / (n - 1)) * 86) + '%'; el.bars.appendChild(b); }
    el.dur.textContent = '0:' + String(Math.round(dur)).padStart(2, '0');
  }
  function render(ph) {
    if (!bg) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(bg, V.x, V.y, V.s, V.s, 0, 0, W, H);
    const cxC = (POS.cx - V.x) * K, cyC = (POS.cy - V.y) * K, wC = POS.w * K * (style === 'ring' ? 1.55 : 1), hC = wC * S.height / S.width;
    fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, W, H);
    fx.translate(cxC, cyC); fx.rotate(POS.rot * Math.PI / 180);
    fx.globalAlpha = 0.9; fx.drawImage(S, -wC / 2, -hC / 2, wC, hC); fx.globalAlpha = 1;
    if (ph >= 0 && ph <= 1 && style !== 'ring') { fx.fillStyle = '#c4321c'; fx.beginPath(); fx.arc(-wC / 2 + ph * wC, hC / 2 + 12, 5, 0, 6.283); fx.fill(); }
    fx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    wrapDraw(ctx, F, (edgeAt(LIMB.L, POS.cy) - V.x) * K, (edgeAt(LIMB.R, POS.cy) - V.x) * K, cxC);
    ctx.globalCompositeOperation = 'source-over';
  }
  function refresh() { stop(); drawSticker(); buildBars(); render(-1); el.note.textContent = NOTES[kind]; el.note.classList.remove('err'); }
  function pick(k) {
    kind = k; el.ptext.hidden = k !== 'text';
    if (k === 'text') fromText(); else if (k === 'heart') fromHeart(); else if (k === 'sea') fromSea(); else fromBuffer(buf);
    refresh();
  }

  function stop() {
    playing = false; cancelAnimationFrame(raf);
    for (const n of live) { try { n.stop(); } catch (e) { /* already stopped */ } }
    live = [];
    el.ico.setAttribute('d', 'M5 3l12 7-12 7z'); el.play.setAttribute('aria-label', 'להשמיע');
    $$('i', el.bars).forEach((b) => b.classList.remove('p'));
  }
  function tick() {
    const u = (performance.now() - t0) / 1000 / dur, bs = $$('i', el.bars);
    bs.forEach((b, i) => b.classList.toggle('p', i / bs.length <= u));
    render(u);
    if (u >= 1) { stop(); render(-1); } else raf = requestAnimationFrame(tick);
  }
  function play() {
    if (playing) { stop(); render(-1); return; }
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
      const at = ac.currentTime + 0.06, out = ac.destination;
      if (kind === 'file' && buf) {
        const s = ac.createBufferSource(); s.buffer = buf; s.connect(out); s.start(at, 0, dur); live.push(s);
      } else if (kind === 'text') {
        notes.forEach((n, i) => {
          if (!n) return;
          const o = ac.createOscillator(), g = ac.createGain(), t = at + i * NOTE;
          o.type = 'triangle'; o.frequency.value = n.f;
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.17 * n.a, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + NOTE * 1.7);
          o.connect(g); g.connect(out); o.start(t); o.stop(t + NOTE * 1.8); live.push(o);
        });
      } else if (kind === 'heart') {
        for (let b = 0; b < 4; b++) for (const [off, f, v] of [[0.37, 62, 0.5], [0.62, 78, 0.34]]) {
          const o = ac.createOscillator(), g = ac.createGain(), t = at + b * 0.85 + off;
          o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.14);
          g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.2);
          o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.24); live.push(o);
        }
      } else {
        const nb = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate), d = nb.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        s.buffer = nb; f.type = 'lowpass'; f.frequency.value = 620;
        g.gain.setValueCurveAtTime(new Float32Array(amps.map((a) => a * 0.3)), at, dur - 0.05);
        s.connect(f); f.connect(g); g.connect(out); s.start(at); live.push(s);
      }
      playing = true; t0 = performance.now() + 60;
      el.ico.setAttribute('d', 'M5 4h4v12H5zM11 4h4v12h-4z'); el.play.setAttribute('aria-label', 'לעצור');
      raf = requestAnimationFrame(tick);
    } catch (e) {
      stop(); el.note.textContent = 'הדפדפן הזה לא משמיע צליל כאן. הקעקוע עדיין מצויר לפי הקול.'; el.note.classList.add('err');
    }
  }

  const setSrc = chipGroup($('#c3src'), pick);
  chipGroup($('#c3style'), (v) => { style = v; refresh(); });
  el.txt.addEventListener('input', () => { if (kind === 'text') { fromText(); refresh(); } });
  el.play.addEventListener('click', play);
  el.file.addEventListener('change', async () => {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const data = await readFile(el.file, 'buffer');
      buf = await new Promise((res, rej) => { const p = ac.decodeAudioData(data, res, rej); if (p && p.catch) p.catch(rej); });
      setSrc('none'); pick('file');
    } catch (e) { el.note.textContent = 'ההקלטה לא נפתחה. נסו קובץ קול אחר, למשל m4a או mp3.'; el.note.classList.add('err'); }
    el.file.value = '';
  });

  onScreen(root, async () => {
    if (booted) return;
    booted = true;
    fromText(); buildBars(); drawSticker();
    try { bg = await loadImg(A.img.mom); render(-1); } catch (e) { el.note.textContent = 'התמונה לא נטענה.'; }
  }, () => { if (playing) { stop(); render(-1); } });
})();
