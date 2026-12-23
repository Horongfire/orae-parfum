/* ORAE, the evaporation: the First Light bottle drawn as ~35k points sampled
   from its photograph. It reads as the photo until you touch it or scroll;
   then it leaves the way a perfume does, top notes first, the heart next,
   the base last, and drifts up as a scented cloud. At the end of the section
   the cloud gathers back into the bottle. The cursor pushes the points. */
(() => {
  const sec = document.getElementById('evap');
  if (!sec) return;
  const cv = sec.querySelector('canvas');
  const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  // the bottle in the source photo (580 x 1040): cap, collar and the rounded glass body
  const BOX = { x0: 48, x1: 532, y0: 158, y1: 902 }, CX = 290, CY = 530;
  const rr = (x, y, a, b, c, d, r) => {
    if (x < a || x > c || y < b || y > d) return false;
    const qx = Math.max(a + r - x, 0, x - (c - r)), qy = Math.max(b + r - y, 0, y - (d - r));
    return qx * qx + qy * qy <= r * r;
  };
  const inBottle = (x, y) => rr(x, y, 192, 158, 393, 352, 7) || rr(x, y, 220, 350, 367, 382, 2) || rr(x, y, 48, 380, 532, 902, 24);

  // three waves on the section's scroll progress, as on skin: top, heart, base
  const WAVES = [{ to: 0.36, a: 0.12, b: 0.30 }, { to: 0.74, a: 0.33, b: 0.55 }, { to: 9, a: 0.58, b: 0.78 }];

  const vs = `attribute vec3 p; attribute vec3 c; uniform vec2 res; uniform float size;
    varying vec3 vc; varying float vf;
    void main(){ vc = c; vf = p.z;
      gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
      gl_PointSize = size * (1. - p.z * 0.2); }`;
  const fs = `precision mediump float; varying vec3 vc; varying float vf;
    void main(){ float d = length(gl_PointCoord - 0.5);
      // a square tile while it is still the photograph, a soft drop once it is free
      float a = mix(1., smoothstep(0.5, 0.1, d), clamp(vf * 3., 0., 1.)) * (1. - vf * 0.3);
      if (a < 0.01) discard;
      gl_FragColor = vec4(vc + vf * vec3(0.06, 0.04, 0.0), a); }`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const U = (n) => gl.getUniformLocation(prog, n);
  const posBuf = gl.createBuffer(), colBuf = gl.createBuffer();
  const aP = gl.getAttribLocation(prog, 'p'), aC = gl.getAttribLocation(prog, 'c');

  let src = null, N = 0, home, pos, vel, gpu, par, W = 0, H = 0, dpr = 1, step = 3, scale = 1;
  const hud = sec.querySelector('[data-clock]'), rows = [...sec.querySelectorAll('[data-wave]')];

  function build() {
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    gl.viewport(0, 0, cv.width, cv.height);
    const phone = W < 760;
    scale = phone ? Math.min(0.5 * H / 744, 0.72 * W / 484) : Math.min(0.74 * H / 744, 0.44 * W / 484);
    const cx = phone ? W / 2 : W * 0.33, cy = phone ? H * 0.34 : H * 0.53;
    // sample spacing: about two screen pixels, but never more than ~40k points
    step = Math.max(2.1 / scale, Math.sqrt(296000 / 40000));
    const px = src.data, sw = src.width;
    const H0 = [], C0 = [], P0 = [];
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let y = BOX.y0; y <= BOX.y1; y += step) {
      for (let x = BOX.x0; x <= BOX.x1; x += step) {
        if (!inBottle(x, y)) continue;
        const k = ((y | 0) * sw + (x | 0)) * 4;
        H0.push(cx + (x - CX) * scale, cy + (y - CY) * scale);
        C0.push(px[k], px[k + 1], px[k + 2]);
        // which wave lifts this point, and when: a noisy sweep from the top down
        const g = (y - BOX.y0) / (BOX.y1 - BOX.y0) + (rnd() - 0.5) * 0.18;
        const wi = WAVES.findIndex((w) => g < w.to), w = WAVES[wi], g0 = wi ? WAVES[wi - 1].to : -0.1;
        const f = clamp((g - g0) / (Math.min(w.to, 1.1) - g0), 0, 1);
        const t = w.a + (w.b - w.a) * (f * 0.7 + rnd() * 0.3);
        // per point: leave time, drift heading, rise, phase, return stagger
        P0.push(t, -0.7 + rnd() * 1.8, 0.35 + rnd() * 0.65, rnd() * 6.283, rnd());
      }
    }
    N = H0.length / 2;
    home = new Float32Array(H0); pos = new Float32Array(home); vel = new Float32Array(N * 2);
    par = new Float32Array(P0); gpu = new Float32Array(N * 3);
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(C0), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aC); gl.vertexAttribPointer(aC, 3, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.uniform2f(U('res'), W, H);
    gl.uniform1f(U('size'), (step * scale + 0.7) * dpr);
  }

  // the cursor, in section pixels; it fades out when the pointer leaves
  let mx = -1e4, my = -1e4, mpow = 0;
  sec.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; mpow = 1; });
  sec.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; mpow = 1.8; });
  sec.addEventListener('pointerleave', () => { mpow = 0; });

  const clock = (p) => {
    // minutes on skin against the section's progress: 0 to 15 min, to 3 h, to 8 h
    const k = [[0.1, 0], [0.3, 15], [0.55, 180], [0.8, 480]];
    let m = 0;
    for (let i = 1; i < k.length; i++) if (p >= k[i - 1][0]) m = k[i - 1][1] + (k[i][1] - k[i - 1][1]) * clamp((p - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), 0, 1);
    return `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
  };

  let glide = -1, visible = false, last = performance.now(), shown = '';
  function frame(now) {
    if (!visible) return;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    const t = reduce.matches ? 0 : now / 1000;
    const r = sec.getBoundingClientRect();
    const goal = clamp(-r.top / (r.height - innerHeight), 0, 1);
    glide = reduce.matches || glide < 0 ? goal : glide + (goal - glide) * (1 - Math.exp(-dt * 9)); // follows the scroll with a little glide
    const p = glide;
    const R = Math.max(W, H) * 0.09, still = reduce.matches;
    mpow *= still ? 0 : 0.96;
    for (let i = 0; i < N; i++) {
      const j = i * 2, q = i * 5, Ti = par[q];
      const back = ss(0.84 + par[q + 4] * 0.06, 0.92 + par[q + 4] * 0.06, p);
      const free = ss(Ti, Ti + 0.06, p) * (1 - back);
      const e = clamp((p - Ti) / 0.3, 0, 1.5) * (1 - back);
      const hx = home[j], hy = home[j + 1];
      // the drift: a haze that rises and spreads through the room, curling as it goes
      let tx = hx, ty = hy;
      if (e > 0) {
        const ph = par[q + 3];
        tx += e * (par[q + 1] * W * 0.34 + 46 * Math.sin(hy * 0.013 + t * 0.6 + ph)) + free * 14 * Math.sin(t * 0.9 + ph);
        ty -= e * H * (0.12 + 0.36 * par[q + 2]) - e * 34 * Math.cos(hx * 0.011 + t * 0.5 + ph);
      }
      let vx = vel[j] + (tx - pos[j]) * 0.07, vy = vel[j + 1] + (ty - pos[j + 1]) * 0.07;
      if (mpow > 0.02) {
        const dx = pos[j] - mx, dy = pos[j + 1] - my, d2 = dx * dx + dy * dy;
        if (d2 < R * R) { const d = Math.sqrt(d2) + 0.001, f = (1 - d / R) * 7 * mpow; vx += dx / d * f; vy += dy / d * f; }
      }
      vx *= 0.82; vy *= 0.82;
      vel[j] = vx; vel[j + 1] = vy;
      pos[j] += vx; pos[j + 1] += vy;
      // how loose this point looks: its own drift, or a shove from the cursor
      const shove = Math.min(Math.hypot(pos[j] - tx, pos[j + 1] - ty) / 40, 1);
      gpu[i * 3] = pos[j]; gpu[i * 3 + 1] = pos[j + 1]; gpu[i * 3 + 2] = Math.max(free * Math.min(0.4 + e * 0.45, 1), shove * 0.6);
    }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, gpu, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, N);
    // the hours on skin, and which notes are leaving
    const c = clock(p);
    if (c !== shown) { shown = c; hud.textContent = c; }
    rows.forEach((el, k) => { const w = WAVES[k]; el.classList.toggle('on', p > w.a - 0.02 && p < w.b + 0.04); el.classList.toggle('gone', p >= w.b + 0.04 && p < 0.86); });
    sec.classList.toggle('back', p > 0.86);
    requestAnimationFrame(frame);
  }

  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    src = x.getImageData(0, 0, c.width, c.height);
    build();
    sec.classList.add('live');
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(build, 120); }).observe(cv);
    new IntersectionObserver(([en]) => {
      const was = visible; visible = en.isIntersecting;
      if (visible && !was) { last = performance.now(); requestAnimationFrame(frame); }
    }).observe(sec);
  };
  img.src = 'assets/bottle-0.webp';
})();
