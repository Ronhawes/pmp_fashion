// Scroll story and dress finder. Plain JavaScript, no libraries.
(() => {
  const root = document.documentElement, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const small = matchMedia('(max-width: 760px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = (t) => t * t * (3 - 2 * t), span = (v, a, b) => ease(clamp((v - a) / (b - a)));
  const story = document.querySelector('.story');

  if (story && !still.matches) {
    const stage = story.querySelector('.stage'), scenes = [...story.querySelectorAll('.scene')], N = scenes.length, E = .9; // E: extra scroll while the first dress comes apart
    root.classList.add('motion'); story.style.setProperty('--len', `${(N + E) * 125 + 60}svh`);
    const head = document.querySelector('.top'), strip = document.querySelector('.preview'); let HH = 0;
    const fit = () => { HH = head.offsetHeight + (strip ? strip.offsetHeight : 0); root.style.setProperty('--head', `${HH}px`); }; fit();
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const S = scenes.map((el) => ({ el, bg: rgb(el.dataset.bg), petal: el.dataset.petal, l: el.querySelector('.l'), r: el.querySelector('.r'), say: [...el.querySelectorAll('.say')], move: el.querySelector('.move'), parts: [...el.querySelectorAll('.part')], tags: [...el.querySelectorAll('.tagline')] }));

    const rail = document.createElement('nav'); rail.className = 'rail'; rail.setAttribute('aria-label', 'Scenes');
    const top = () => story.getBoundingClientRect().top + scrollY - HH, room = () => story.offsetHeight - stage.offsetHeight;
    // A scene rests at whole numbers of p: 0, 1, 2 …
    const LEN = N - 1 + .35 + E;
    const goTo = (i) => scrollTo({ top: top() + ((i && i + E) / LEN) * room(), behavior: 'smooth' });
    scenes.forEach((el, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', el.dataset.label); b.onclick = () => goTo(i); rail.append(b); });
    stage.append(rail);
    // Keyboard focus inside a scene that is off stage brings that scene on.
    story.addEventListener('focusin', (e) => { const i = scenes.indexOf(e.target.closest('.scene')); if (i >= 0 && i !== Math.round(p)) goTo(i); });

    /* falling petals, like the ruffled hems */
    const cv = stage.querySelector('#petals'), cx = cv.getContext('2d'); let W, H;
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = stage.clientWidth; H = stage.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); };
    const count = innerWidth < 760 ? 26 : 54, rnd = (a, b) => a + Math.random() * (b - a);
    size(); addEventListener('resize', () => { fit(); size(); });
    const petals = Array.from({ length: count }, () => ({ x: rnd(0, W), y: rnd(-H, H), s: rnd(7, 21), v: rnd(.5, 1.5), a: rnd(0, 7), w: rnd(-.03, .03), k: rnd(0, 7), vx: 0, vy: 0, t: Math.random() }));
    const mouse = { x: -999, y: -999, px: 0, py: 0, vx: 0, vy: 0 };
    stage.addEventListener('pointermove', (e) => { const b = stage.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; mouse.vx = clamp(x - mouse.x, -40, 40); mouse.vy = clamp(y - mouse.y, -40, 40); mouse.x = x; mouse.y = y; mouse.px = x / W - .5; mouse.py = y / H - .5; });
    stage.addEventListener('pointerleave', () => { mouse.x = mouse.y = -999; });
    function drawPetals(rush, color, dt) {
      cx.clearRect(0, 0, W, H); cx.fillStyle = color;
      for (const q of petals) {
        const dx = q.x - mouse.x, dy = q.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 130) { const f = (1 - d / 130) * .09; q.vx += mouse.vx * f + dx / (d + 1) * .25; q.vy += mouse.vy * f + dy / (d + 1) * .25; }
        q.vx *= .95; q.vy *= .95; q.k += .02 * dt; q.a += (q.w + q.vx * .008) * dt;
        q.x += (Math.sin(q.k) * .7 + q.vx) * dt; q.y += (q.v + q.vy + rush * (.4 + q.s / 22)) * dt;
        if (q.y > H + 30) { q.y = -30; q.x = rnd(0, W); } else if (q.y < -H) q.y = H;
        if (q.x < -40) q.x = W + 30; else if (q.x > W + 40) q.x = -30;
        // Keep the middle clearer so petals never hide the clothes.
        const mid = clamp(Math.abs(q.x / W - .5) * 5 - .3, .12, 1);
        cx.save(); cx.translate(q.x, q.y); cx.rotate(q.a); cx.scale(1, .45 + .5 * Math.abs(Math.sin(q.k * 1.3))); cx.globalAlpha = (.45 + q.t * .5) * mid;
        const s = q.s; cx.beginPath(); cx.moveTo(0, -s); cx.bezierCurveTo(s * 1.1, -s * .9, s * .9, s * .6, 0, s); cx.bezierCurveTo(-s * .8, s * .5, -s * .7, -s * .5, 0, -s); cx.fill(); cx.restore();
      }
      mouse.vx *= .8; mouse.vy *= .8;
    }

    let q = 0, p = 0, last = 0, seen = true, raf = 0, mx = 0, my = 0;
    const goal = () => clamp((scrollY - top()) / room()) * LEN;
    q = goal(); p = Math.max(0, q - E);
    function frame(now) {
      raf = 0; if (!seen || document.hidden) { last = 0; return; }
      const dt = last ? Math.min(3, (now - last) / 16.7) : 1; last = now;
      const g = goal(), before = q; q += (g - q) * (1 - Math.pow(.86, dt)); if (Math.abs(g - q) < .0004) q = g;
      p = Math.max(0, q - E); const burst = span(q / E, .12, .8);
      mx += (mouse.px - mx) * .07; my += (mouse.py - my) * .07;
      const i = clamp(Math.floor(p), 0, N - 1), j = Math.min(N - 1, i + 1), f = span(p - i, .5, .95), near = f < .5 ? i : j;
      stage.style.backgroundColor = `rgb(${S[i].bg.map((c, k) => Math.round(c + (S[j].bg[k] - c) * f))})`;
      stage.style.setProperty('--ink-now', getComputedStyle(scenes[near]).getPropertyValue('--fg'));
      S.forEach((s, n) => {
        const d = p - n, on = d > -.62 && (d < .98 || n === N - 1);
        s.el.classList.toggle('on', on); s.el.inert = n !== near; if (!on) return;
        const inn = 1 - span(d, -.6, -.04), out = n === N - 1 ? 0 : span(d, .45, .97), y = inn * 105 - out * 120;
        const wi = 1 - span(d, -.4, -.04), wo = n === N - 1 ? 0 : span(d, .4, .68), fade = s.parts.length ? 1 - burst * .84 : 1;
        if (s.l) s.l.style.transform = `translate3d(${-(wi + wo) * 105 - d * 4 - mx * 2}vw,0,0)`;
        if (s.l) s.l.style.opacity = s.r.style.opacity = fade;
        if (s.r) s.r.style.transform = `translate3d(${(wi + wo) * 105 + d * 4 - mx * 2}vw,0,0)`;
        s.move.style.transform = `translate3d(${mx * 26}px,calc(${y}svh + ${my * 16}px),0) rotate(${(inn * 7 - out * 5 + mx * 2.4).toFixed(3)}deg) scale(${1 - inn * .12})`;
        s.say.forEach((e, k) => { e.style.opacity = 1 - Math.max(span(d, .3, .55) * (n < N - 1), span(-d, .05, .35), !s.parts.length ? 0 : k ? 1 - (small.matches ? span(burst, .5, 1) : burst) : small.matches ? span(burst, 0, .5) : 0); e.style.visibility = e.style.opacity < .05 ? 'hidden' : ''; e.style.transform = `translate3d(0,${inn * 40 - out * 40}px,0)`; });
        if (s.parts.length) {
          const o = burst;
          [10, -8, -1].forEach((v, k) => { s.parts[k].style.transform = `translate3d(${[1.5, -2, 2][k] * o}%,${v * o}%,0) rotate(${[-2, 4, -3][k] * o}deg)`; });
          s.tags.forEach((e, k) => { e.style.opacity = clamp(o * 2 - .7 - k * .1); });
        }
      });
      [...rail.children].forEach((b, n) => (n === near ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
      drawPetals(clamp((q - before) * 260 / dt, -26, 26), S[near].petal, dt);
      raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(story);
    document.addEventListener('visibilitychange', wake); wake();
  }

  /* cards rise in as they reach the screen */
  if (!still.matches && document.querySelector('.grid')) {
    root.classList.add('motion');
    const io = new IntersectionObserver((es) => es.filter((e) => e.isIntersecting).forEach((e, k) => { e.target.style.transitionDelay = `${k * 60}ms`; e.target.classList.add('in'); io.unobserve(e.target); }), { rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll('.grid li').forEach((li) => io.observe(li));
  }

  /* dress finder: drag, swipe, arrows or tap a side card */
  const finder = document.querySelector('.finder');
  if (finder) {
    const ring = finder.querySelector('.ring'), cards = [...ring.children], M = cards.length, panes = [...finder.querySelectorAll('[data-pane]')];
    let at = 0, x0 = null, moved = 0;
    const lay = (shift = 0) => cards.forEach((c, n) => {
      let d = ((n - at) % M + M) % M; if (d > M / 2) d -= M; d += shift;
      const a = Math.abs(d), mid = Math.round(d) === 0;
      c.style.transform = `translate(-50%,-50%) translateX(${Math.sign(d) * (a < 1 ? a * 82 : 82 + (a - 1) * 58)}%) scale(${Math.max(.4, 1 - Math.min(a, 1) * .34 - Math.max(0, a - 1) * .1)}) rotateY(${clamp(d, -1, 1) * -16}deg) rotate(${clamp(d, -1, 1) * 3}deg)`;
      c.style.opacity = a > 3.2 ? 0 : a > 2.2 ? .45 : 1; c.style.zIndex = 20 - Math.round(a * 2); c.style.pointerEvents = a > 3.2 ? 'none' : '';
      c.classList.toggle('mid', mid); c.tabIndex = d === 0 ? 0 : -1;
    });
    const show = (n) => { at = (n + M) % M; lay(); finder.style.setProperty('--tone', cards[at].dataset.tone); panes.forEach((e, k) => { e.hidden = k !== at; }); };
    ring.addEventListener('pointerdown', (e) => { if (e.button) return; x0 = e.clientX; moved = 0; });
    addEventListener('pointermove', (e) => { if (x0 === null) return; moved = e.clientX - x0; if (Math.abs(moved) > 6) { ring.classList.add('drag'); lay(moved / (ring.clientHeight * .5)); } });
    const drop = () => { if (x0 === null) return; x0 = null; ring.classList.remove('drag'); show(at - Math.round(moved / (ring.clientHeight * .5) + Math.sign(moved) * (Math.abs(moved) > 40 ? .3 : 0))); };
    addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    ring.addEventListener('dragstart', (e) => e.preventDefault());
    ring.addEventListener('click', (e) => { const n = cards.indexOf(e.target.closest('a')); if (Math.abs(moved) > 6) e.preventDefault(); else if (n >= 0 && n !== at) { e.preventDefault(); show(n); } moved = 0; });
    finder.querySelectorAll('[data-step]').forEach((b) => { b.onclick = () => show(at + Number(b.dataset.step)); });
    ring.addEventListener('keydown', (e) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); show(at + s); cards[at].focus({ preventScroll: true }); } });
    show(0);
  }
})();
