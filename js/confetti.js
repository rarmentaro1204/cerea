/* Cerea — coriandoli. Nessuna libreria: un canvas a tutto schermo che si rimuove da solo.
   Uso:  CereaConfetti.fire();   // lancio completo
         CereaConfetti.stop();   // ferma subito
   Con "riduci movimento" attivo non parte nulla. */
(function () {
  'use strict';

  var COLORS = ['#8b2a1c', '#c9553d', '#e3a999', '#d8b36a', '#f0d9a0', '#2f7f95', '#6f7f6c', '#fcfbf8', '#b8863b'];
  var raf = 0, canvas = null, ctx = null, parts = [], last = 0, spawnUntil = 0, hardStop = 0, dpr = 1, W = 0, H = 0;

  function reduced() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  function makePiece(x, y, angle, speed) {
    var shape = Math.random() < 0.28 ? 'dot' : (Math.random() < 0.5 ? 'rect' : 'strip');
    return {
      x: x, y: y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      w: shape === 'strip' ? rnd(3, 5) : rnd(6, 11),
      h: shape === 'strip' ? rnd(10, 18) : rnd(5, 9),
      shape: shape,
      rot: rnd(0, Math.PI * 2), vr: rnd(-0.22, 0.22),
      flip: rnd(0, Math.PI * 2), vf: rnd(0.08, 0.25),       // effetto "carta che gira"
      wob: rnd(0, Math.PI * 2), vw: rnd(0.04, 0.1),
      color: pick(COLORS),
      age: 0, ttl: rnd(2800, 4400)
    };
  }

  function burst(x, y, from, to, count, minV, maxV) {
    for (var i = 0; i < count; i++) parts.push(makePiece(x, y, rnd(from, to), rnd(minV, maxV)));
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(p) {
    var fade = p.age > p.ttl - 700 ? Math.max(0, (p.ttl - p.age) / 700) : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.shape === 'dot') {
      ctx.beginPath();
      ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.scale(1, Math.cos(p.flip));          // il pezzo "gira" su sé stesso
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    }
    ctx.restore();
  }

  function frame(t) {
    var ms = Math.max(0, Math.min(t - last, 100));   // tempo reale trascorso (max 100 ms)
    var dt = Math.min(ms / 16.67, 3);                // 1 = un fotogramma a 60 fps
    last = t;
    ctx.clearRect(0, 0, W, H);

    // pioggia leggera dall'alto per i primi secondi
    if (t < spawnUntil) {
      var n = W < 600 ? 1 : 2;
      for (var k = 0; k < n; k++) {
        var q = makePiece(rnd(0, W), -14, rnd(Math.PI * 0.35, Math.PI * 0.65), rnd(1, 3));
        q.ttl = rnd(3200, 5000);
        parts.push(q);
      }
    }

    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy += 0.24 * dt;                          // gravità
      p.vx *= Math.pow(0.985, dt);                // attrito dell'aria
      p.vy *= Math.pow(0.992, dt);
      p.wob += p.vw * dt;
      p.x += (p.vx + Math.sin(p.wob) * 0.9) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.flip += p.vf * dt;
      p.age += ms;
      if (p.age >= p.ttl || p.y > H + 30) { parts.splice(i, 1); continue; }
      draw(p);
    }

    if (t > hardStop || (!parts.length && t >= spawnUntil)) stop();
    else raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; parts = [];
    window.removeEventListener('resize', resize);
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = ctx = null;
  }

  function fire() {
    if (reduced()) return;
    stop();
    canvas = document.createElement('canvas');
    canvas.className = 'confetti-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    if (!ctx) { stop(); return; }
    resize();
    window.addEventListener('resize', resize);

    var small = window.innerWidth < 600;
    var cnt = small ? 70 : 110;
    // due cannoni dagli angoli in basso, verso il centro
    burst(0, H, -Math.PI * 0.48, -Math.PI * 0.20, cnt, 15, small ? 24 : 30);
    burst(W, H, -Math.PI * 0.80, -Math.PI * 0.52, cnt, 15, small ? 24 : 30);
    // scoppio centrale dall'alto, un attimo dopo
    setTimeout(function () {
      if (!canvas) return;
      burst(W / 2, H * 0.32, 0, Math.PI * 2, small ? 40 : 70, 3, 11);
    }, 450);

    last = performance.now();
    spawnUntil = last + 2600;
    hardStop = last + 9000;               // sicurezza: dopo 9 secondi si ferma comunque
    raf = requestAnimationFrame(frame);
  }

  window.CereaConfetti = { fire: fire, stop: stop };
})();
