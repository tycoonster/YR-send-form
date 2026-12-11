/* ---------- 07 living ink: real pieces that move on the skin ---------- */
(function () {
  const root = $('#c7 .site'), stage = $('#c7stage'), cv = $('#c7cv'), cap = $('#c7cap'), hint = $('#c7hint'), mv = $('#c7move'), box = $('#c7pieces');
  const W = cv.width, H = cv.height;
  /* Each piece: the photo crop to show, where its parts sit (photo pixels), and how its ink moves.
     The shader works backwards: for every screen pixel it asks where that bit of ink came from. */
  const PIECES = {
    sea: {
      name: 'turtle', he: 'צב ים, מנטה וסוסון ים', style: 'נקודות', tip: 'געו בצב, במנטה או בסוסון.', view: [60, 0, 512, 640],
      centers: [[150, 268], [353, 305], [511, 235]],
      glsl: `
        float w0 = smoothstep(64., 215., P.x);
        vec2 d0 = (uOff[0] + uAmp[0] * vec2(1.2 * sin(uT * 1.05 + P.y * .016), 3.4 * sin(uT * 1.45 - P.y * .02 + P.x * .012))) * w0;
        a = ink(P - d0, vec3(1., 0., 0.));
        vec2 c1 = vec2(353., 305.);
        vec2 r1 = P - c1 - uOff[1] - uAmp[1] * vec2(2.4 * sin(uT * .8), 3.2 * sin(uT * .6 + 1.));
        float g1 = uAmp[1] * (.016 * sin(uT * .7) + .042 * sin(uT * 1.6) * smoothstep(120., 270., length(r1)));
        a = max(a, ink(c1 + rot(-g1) * r1, vec3(0., 1., 0.)));
        vec2 c2 = vec2(511., 235.);
        vec2 r2 = P - c2 - uOff[2] - uAmp[2] * vec2(1.6 * sin(uT * .9 + 2.), 3.6 * sin(uT * 1.1 + .5));
        vec2 q2 = c2 + rot(-uAmp[2] * .03 * sin(uT * .9 + 1.)) * r2;
        vec2 ct = vec2(501., 393.);
        float wt = 1. - smoothstep(30., 58., length(q2 - ct));
        q2 = ct + rot(-uAmp[2] * .2 * sin(uT * 1.3) * wt) * (q2 - ct);
        a = max(a, ink(q2, vec3(0., 0., 1.)));`,
    },
    phoenix: {
      name: 'phoenix', he: 'עוף החול', style: 'הצללה', tip: 'געו בכנפיים.', view: [92, 2, 432, 540],
      centers: [[320, 250]],
      glsl: `
        vec2 sh = vec2(348., 200.);
        vec2 r = P - sh;
        float head = 1. - smoothstep(16., 44., length(P - vec2(393., 180.)));
        float wW = smoothstep(22., 150., length(r)) * (1. - smoothstep(200., 262., P.y)) * (1. - head);
        float wT = smoothstep(280., 500., P.y);
        vec2 q = sh + rot(-uAmp[0] * .06 * sin(uT * 1.25) * wW) * r;
        q.x -= uAmp[0] * 6. * sin(uT * 1.4 - (P.y - 280.) * .03) * wT;
        q.y -= uAmp[0] * 1.6 * sin(uT * 1.1) * head;
        q -= uOff[0] * (.25 + .75 * max(wW, wT));
        a = ink(q, vec3(1., 0., 0.));`,
    },
    branch: {
      name: 'botanical', he: 'ענף פורח', style: 'פיין ליין', tip: 'געו בענף.', view: [64, 0, 512, 640],
      centers: [[320, 340]],
      glsl: `
        vec2 c = vec2(330., 330.);
        vec2 r = P - c;
        float far = length(r) / 300.;
        float g = uAmp[0] * (.011 * sin(uT * .8) + .013 * sin(uT * 1.3 + 1.) * far * far);
        vec2 q = c + rot(-g) * r;
        q += uAmp[0] * 1.3 * far * vec2(sin(uT * 2.1 + P.y * .05), cos(uT * 1.7 + P.x * .045));
        q -= uOff[0] * (.3 + .7 * far);
        a = ink(q, vec3(1., 0., 0.));`,
    },
  };
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 v;
    uniform sampler2D uSkin, uInk;
    uniform vec4 uView, uBox;
    uniform vec3 uCol;
    uniform float uT;
    uniform vec2 uOff[3];
    uniform float uAmp[3];
    mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
    float ink(vec2 q, vec3 m) {
      vec2 u = (q - uBox.xy) / uBox.zw;
      if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return 0.;
      return dot(texture2D(uInk, u).rgb, m);
    }
    void main() {
      vec2 P = uView.xy + vec2(v.x, 1. - v.y) * uView.zw;
      vec3 skin = texture2D(uSkin, P / 640.).rgb;
      float a = 0.;
      BODY
      gl_FragColor = vec4(mix(skin, uCol, a), 1.);
    }`;

  let gl = null, flat = null, cur = null, key = 'sea', raf = 0, last = 0, tm = 0, mot = RM ? 0 : 1, still = 0;
  let booted = false, loading = false, lost = false;
  const off = new Float32Array(6), vel = new Float32Array(6), amp = new Float32Array(3), ua = new Float32Array(3);
  mv.checked = !RM;

  function initGL() {
    try {
      gl = cv.getContext('webgl', { alpha: false, antialias: false }) || cv.getContext('experimental-webgl');
      if (!gl) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    } catch (e) { gl = null; }
  }
  function tex(src, w, h) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  async function load(k) {
    const d = PIECES[k];
    if (d.ready) return d;
    const [P, im] = await Promise.all([getPiece(d.name), loadImg(A.img[d.name])]);
    d.P = P; d.im = im;
    if (gl) {
      /* one colour channel per part, so each animal can be moved on its own */
      const n = P.w * P.h, px = new Uint8Array(n * 4), multi = (P.m.parts || 1) > 1;
      for (let i = 0; i < n; i++) {
        px[4 * i + (multi ? clamp(Math.round((P.time[i] >> 8) / 80) - 1, 0, 2) : 0)] = P.alpha[i];
        px[4 * i + 3] = 255;
      }
      d.ink = tex(px, P.w, P.h); d.skin = tex(im);
      d.prog = glProg(gl, VS, FS.replace('BODY', d.glsl));
      d.u = {};
      for (const u of ['uSkin', 'uInk', 'uView', 'uBox', 'uCol', 'uT', 'uOff[0]', 'uAmp[0]']) d.u[u] = gl.getUniformLocation(d.prog, u);
      d.ap = gl.getAttribLocation(d.prog, 'p');
    }
    d.ready = true;
    return d;
  }

  function render() {
    const d = cur, m = d.P.m;
    if (!gl) {
      /* no WebGL here: the piece itself, still */
      const s = W / d.view[2];
      flat.drawImage(d.im, d.view[0], d.view[1], d.view[2], d.view[3], 0, 0, W, H);
      flat.drawImage(inkCanvas(d.P, m.ink), (m.x - d.view[0]) * s, (m.y - d.view[1]) * s, m.w * s, m.h * s);
      return;
    }
    for (let i = 0; i < 3; i++) ua[i] = amp[i] * mot;
    gl.viewport(0, 0, W, H);
    gl.useProgram(d.prog);
    gl.enableVertexAttribArray(d.ap); gl.vertexAttribPointer(d.ap, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, d.skin); gl.uniform1i(d.u.uSkin, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, d.ink); gl.uniform1i(d.u.uInk, 1);
    gl.uniform4f(d.u.uView, d.view[0], d.view[1], d.view[2], d.view[3]);
    gl.uniform4f(d.u.uBox, m.x, m.y, m.w, m.h);
    gl.uniform3f(d.u.uCol, m.ink[0] / 255, m.ink[1] / 255, m.ink[2] / 255);
    gl.uniform1f(d.u.uT, tm);
    gl.uniform2fv(d.u['uOff[0]'], off); gl.uniform1fv(d.u['uAmp[0]'], ua);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  async function select(k) {
    if (loading) return;
    loading = true;
    try {
      cur = await load(k); key = k;
      off.fill(0); vel.fill(0); amp.fill(1);
      cap.textContent = cur.he + ' · ' + cur.style;
      hint.textContent = gl ? cur.tip : 'הדפדפן הזה לא מציג את התנועה, אז רואים את העבודה עצמה.';
      $$('button', box).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === k ? 'true' : 'false'));
      still = 0;
      render();
    } catch (e) {
      hint.textContent = 'העבודה לא נטענה. נסו לרענן.';
    }
    loading = false;
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(50, t - last) / 1000; last = t;
    if (!cur || loading || lost || !gl) return;
    const want = mv.checked ? 1 : 0;
    mot += (want - mot) * Math.min(1, dt * 4);
    if (Math.abs(want - mot) < 0.002) mot = want;
    tm += dt * mot;
    let e = 0;
    for (let i = 0; i < 6; i++) {
      vel[i] += (-38 * off[i] - 7 * vel[i]) * dt; off[i] += vel[i] * dt;
      e += Math.abs(off[i]) + Math.abs(vel[i]) * 0.1;
    }
    for (let i = 0; i < 3; i++) amp[i] += (1 - amp[i]) * Math.min(1, dt * 0.55);
    if (mot > 0.002 || e > 0.05) still = 0; else if (++still > 2) return;
    render();
  }

  /* a touch startles the nearest part: it darts away and swims back */
  function nearest(q) {
    let bi = -1, bd = 210;
    cur.centers.forEach((c, i) => { const d = Math.hypot(q[0] - c[0] - off[2 * i], q[1] - c[1] - off[2 * i + 1]); if (d < bd) { bd = d; bi = i; } });
    return [bi, bd];
  }
  const toPhoto = (e) => { const q = localXY(cv, e), v = cur.view; return [v[0] + q[0] / W * v[2], v[1] + q[1] / H * v[3]]; };
  function push(q, i, k) {
    const c = cur.centers[i];
    let dx = c[0] + off[2 * i] - q[0], dy = c[1] + off[2 * i + 1] - q[1];
    const l = Math.hypot(dx, dy);
    if (l < 1) { dx = 0; dy = -1; } else { dx /= l; dy /= l; }
    vel[2 * i] += dx * k; vel[2 * i + 1] += dy * k;
    still = 0;
  }
  stage.addEventListener('pointerdown', (e) => {
    if (!cur || !gl) return;
    const q = toPhoto(e), [i] = nearest(q);
    if (i < 0) return;
    push(q, i, 250); amp[i] = Math.min(2.8, amp[i] + 1.3);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!cur || !gl) return;
    const q = toPhoto(e), [i, d] = nearest(q);
    if (i >= 0 && d < 130) push(q, i, (1 - d / 130) * 12);
  });
  mv.addEventListener('change', () => { still = 0; });
  $$('button', box).forEach((b) => b.addEventListener('click', () => select(b.dataset.v)));
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  cv.addEventListener('webglcontextrestored', () => { lost = false; for (const k in PIECES) PIECES[k].ready = false; initGL(); select(key); });

  onScreen(root, () => {
    if (!booted) { booted = true; initGL(); if (!gl) { flat = cv.getContext('2d'); mv.closest('label').hidden = true; } select(key); }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }, () => { cancelAnimationFrame(raf); raf = 0; });
})();
