(() => {
  const canvas = document.getElementById("bouquet-canvas");
  const ctx = canvas.getContext("2d");
  const topTextEl = document.getElementById("top-text");
  const bottomTextEl = document.getElementById("bottom-text");
  const musicBtn = document.getElementById("music-toggle");
  const musicIcon = document.getElementById("music-icon");
  const bgMusic = document.getElementById("bg-music");
  const letterDialog = document.getElementById("letter-dialog");
  const letterEnvelope = document.getElementById("letter-envelope");
  const letterOpenBtn = document.getElementById("letter-open");
  const letterContent = document.getElementById("letter-content");
  const letterCloseBtn = document.getElementById("letter-close");

  // Управление музыкой
  let isPlaying = false;
  function updateMusicUI() {
    musicBtn.classList.toggle("playing", isPlaying);
    musicIcon.textContent = isPlaying ? "♫" : "♪";
  }

  musicBtn.addEventListener("click", async () => {
    try {
      if (bgMusic.paused) {
        await bgMusic.play();
        isPlaying = true;
      } else {
        bgMusic.pause();
        isPlaying = false;
      }
      updateMusicUI();
    } catch (err) {
      console.warn("Добавь файл music.mp3 рядом с index.html:", err);
    }
  });

  // Параметры сцены
  const CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#@*+";
  const TOP_PHRASE = "Real flowers die. These don't.";
  const BOTTOM_PHRASE = "Yours, forever.";

  let width = 0;
  let height = 0;
  let scale = 1;
  let dpr = 1;
  const startTime = performance.now();

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.min(width / 560, height / 760);
  }

  window.addEventListener("resize", resize);
  resize();

  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function clamp(v, min = 0, max = 1) {
    return Math.max(min, Math.min(max, v));
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - clamp(t), 3);
  }

  function easeOutBack(t) {
    t = clamp(t);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  // Палитра розовой темы
  const ROSE_COLORS = [
    [138, 12, 62],   // тень
    [206, 30, 102],  // сердцевина
    [238, 66, 134],  // середина
    [255, 118, 174], // внешний лепесток
    [255, 198, 224], // блик по краю
  ];

  // Генерация точек одной розы
  function buildRose(cx, cy, radius, tiltY, layerCount, delay, seed) {
    const points = [];
    for (let layer = 0; layer < layerCount; layer++) {
      const f = layer / (layerCount - 1);
      const rLayer = radius * (0.14 + f * 0.86);
      const petals = Math.floor(5 + f * 6);
      const count = Math.floor(26 + f * 72);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + layer * 0.7;
        const wave = 0.76 + 0.24 * Math.sin(a * petals + seed + layer * 1.1);
        const r = rLayer * wave;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r * tiltY - (1 - f) * radius * 0.22 + Math.sin(a * 2) * 1.5;
        const edge = wave > 0.9;
        const colorIdx = edge
          ? 4
          : f < 0.28
          ? 1
          : f < 0.62
          ? 2
          : f < 0.86
          ? 3
          : 0;
        const c = ROSE_COLORS[colorIdx];
        points.push({
          dx: px,
          dy: py,
          z: f,
          color: c,
          alpha: 0.45 + 0.55 * (1 - f * 0.28),
          charIdx: Math.floor(hash(seed * 100 + layer * 31 + i) * CHARS.length),
          phase: hash(seed * 17 + i * 3.1 + layer) * Math.PI * 2,
          size: edge ? 7.8 : 7.0,
        });
      }
    }
    return { cx, cy, radius, tiltY, delay, points, seed };
  }

  // 7 роз в букете (появляются по очереди)
  const roses = [
    buildRose(0, -108, 92, 0.56, 12, 0.0, 1.1),
    buildRose(-98, -72, 62, 0.58, 9, 2.8, 2.3),
    buildRose(100, -70, 62, 0.58, 9, 3.6, 3.7),
    buildRose(-56, -162, 58, 0.56, 9, 4.5, 4.9),
    buildRose(60, -158, 58, 0.56, 9, 5.4, 5.5),
    buildRose(-118, -12, 50, 0.6, 8, 6.2, 6.8),
    buildRose(116, -8, 50, 0.6, 8, 7.0, 7.4),
  ];

  function getRoseAtPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const t = (performance.now() - startTime) / 1000;
    const breathe = 1 + Math.sin(t * 0.9) * 0.012;
    const introZoom = 1.32 - easeOutCubic(t / 2.2) * 0.32;
    const visualScale = scale * breathe * introZoom;
    let closestRose = null;
    let closestDistance = Infinity;

    for (const rose of roses) {
      const progress = clamp((t - rose.delay) / 1.7);
      if (progress <= 0) continue;

      const radius = rose.radius * easeOutBack(progress) * visualScale;
      const radiusX = Math.max(radius, 14);
      const radiusY = Math.max(radius * rose.tiltY, 12);
      const centerX = width * 0.5 + rose.cx * visualScale;
      const centerY = height * 0.52 + rose.cy * visualScale;
      const dx = (x - centerX) / radiusX;
      const dy = (y - centerY) / radiusY;
      const distance = dx * dx + dy * dy;

      if (distance <= 1 && distance < closestDistance) {
        closestRose = rose;
        closestDistance = distance;
      }
    }

    return closestRose;
  }

  function openLetter() {
    if (!letterDialog.open) {
      letterEnvelope.hidden = false;
      letterContent.hidden = true;
      letterDialog.showModal();
    }
  }

  canvas.addEventListener("click", (event) => {
    if (getRoseAtPoint(event.clientX, event.clientY)) openLetter();
  });

  canvas.addEventListener("pointermove", (event) => {
    canvas.style.cursor = getRoseAtPoint(event.clientX, event.clientY) ? "pointer" : "default";
  });

  canvas.addEventListener("pointerleave", () => {
    canvas.style.cursor = "default";
  });

  letterOpenBtn.addEventListener("click", () => {
    letterEnvelope.hidden = true;
    letterContent.hidden = false;
    letterCloseBtn.focus();
  });

  letterCloseBtn.addEventListener("click", () => letterDialog.close());

  letterDialog.addEventListener("click", (event) => {
    if (event.target === letterDialog) letterDialog.close();
  });

  letterDialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") letterDialog.close();
  });

  letterDialog.addEventListener("close", () => {
    letterEnvelope.hidden = false;
    letterContent.hidden = true;
  });

  // Зелёная листва вокруг букета
  const foliage = [];
  for (let i = 0; i < 480; i++) {
    const angle = (i / 480) * Math.PI * 2;
    const spread = 128 + hash(i * 1.9) * 52;
    const x = Math.cos(angle) * spread * 1.05;
    const y = -82 + Math.sin(angle) * spread * 0.62 + 34;
    if (y > 88) continue;
    foliage.push({
      x,
      y,
      g: 105 + Math.floor(hash(i * 3.3) * 85),
      b: 75 + Math.floor(hash(i * 5.7) * 55),
      alpha: 0.25 + hash(i * 2.1) * 0.45,
      charIdx: Math.floor(hash(i * 7.1) * CHARS.length),
      phase: hash(i * 4.3) * Math.PI * 2,
    });
  }

  // Обёртка (конус)
  const wrap = [];
  for (let row = 0; row < 44; row++) {
    const t = row / 43;
    const y = 32 + t * 208;
    const halfW = t < 0.52 ? 128 - t * 180 : 34 + (t - 0.52) * 82;
    const cols = Math.floor(halfW * 0.36) + 10;
    for (let col = 0; col <= cols; col++) {
      const u = col / cols - 0.5;
      const x = u * halfW * 2;
      const rim = Math.abs(Math.abs(u) - 0.5) < 0.04;
      wrap.push({
        x,
        y: y + Math.abs(u) * (t < 0.5 ? -18 : 10),
        lum: rim ? 228 : 125 + Math.floor(Math.cos(u * Math.PI) * 58),
        alpha: rim ? 0.72 : 0.28 + (1 - Math.abs(u) * 1.6) * 0.26,
        charIdx: Math.floor(hash(row * 41 + col * 13) * CHARS.length),
        phase: hash(row * 19 + col * 7) * Math.PI * 2,
      });
    }
  }

  // Бант и ленты
  const ribbon = [];
  // Левая и правая петли банта
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const lx = dir * (36 + Math.cos(a) * 32);
      const ly = 132 + Math.sin(a) * 18 + Math.cos(a) * dir * -4;
      ribbon.push({
        x: lx,
        y: ly,
        lum: 215 + Math.floor(hash(i * 2.7) * 38),
        alpha: 0.7 + hash(i) * 0.25,
        charIdx: Math.floor(hash(i * 11 + dir) * CHARS.length),
      });
    }
    // Свисающие концы
    for (let i = 0; i < 75; i++) {
      const t = i / 74;
      const x = dir * (10 + t * 28 + Math.sin(t * 4) * 5);
      const y = 140 + t * 92;
      ribbon.push({
        x,
        y,
        lum: 210 + Math.floor(hash(i * 3.1) * 40),
        alpha: 0.68 + (1 - t) * 0.24,
        charIdx: Math.floor(hash(i * 13 + dir) * CHARS.length),
      });
    }
  }
  // Узел банта
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ribbon.push({
      x: Math.cos(a) * 9,
      y: 132 + Math.sin(a) * 8,
      lum: 245,
      alpha: 0.9,
      charIdx: i % CHARS.length,
    });
  }

  // Парящие лепестки
  const petals = [];
  for (let i = 0; i < 24; i++) {
    petals.push({
      x: (hash(i * 5.2) - 0.5) * 620,
      y: (hash(i * 8.4) - 0.5) * 680,
      speed: 14 + hash(i * 3.7) * 20,
      drift: 18 + hash(i * 2.9) * 24,
      phase: hash(i * 6.1) * Math.PI * 2,
      size: 6 + hash(i * 4.5) * 5,
    });
  }

  function drawTag(cx, cy, t, alpha) {
    const swing = Math.sin(t * 1.4) * 0.08;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx + 12 * scale, cy + 138 * scale);
    ctx.rotate(0.28 + swing);

    // Ниточка
    ctx.strokeStyle = "rgba(235, 220, 228, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(38 * scale, 18 * scale);
    ctx.stroke();

    // Бирка "for you"
    ctx.translate(38 * scale, 18 * scale);
    const w = 68 * scale;
    const h = 24 * scale;
    ctx.fillStyle = "rgba(18, 12, 16, 0.85)";
    ctx.strokeStyle = "rgba(235, 220, 228, 0.62)";
    ctx.lineWidth = 1;
    ctx.fillRect(0, -h / 2, w, h);
    ctx.strokeRect(0, -h / 2, w, h);

    ctx.fillStyle = "#f9dce9";
    ctx.font = `${Math.max(9, Math.round(11 * scale))}px "Courier New", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("for you", w / 2, 0);
    ctx.restore();
  }

  function updateTypewriter(t) {
    const topChars = Math.floor(clamp((t - 1.2) / 1.8) * TOP_PHRASE.length);
    topTextEl.textContent = TOP_PHRASE.slice(0, topChars);

    const bottomChars = Math.floor(clamp((t - 8.2) / 1.5) * BOTTOM_PHRASE.length);
    if (bottomChars >= BOTTOM_PHRASE.length) {
      bottomTextEl.innerHTML = `${BOTTOM_PHRASE}<span class="heart">♥</span>`;
    } else {
      bottomTextEl.textContent = BOTTOM_PHRASE.slice(0, bottomChars);
    }
  }

  function render(now) {
    const t = (now - startTime) / 1000;
    updateTypewriter(t);

    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.52;
    const breathe = 1 + Math.sin(t * 0.9) * 0.012;
    const introZoom = 1.32 - easeOutCubic(t / 2.2) * 0.32;
    const totalScale = scale * breathe * introZoom;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Фоновые парящие лепестки
    for (const p of petals) {
      const py = ((p.y + t * p.speed + 360) % 720) - 360;
      const px = p.x + Math.sin(t * 0.9 + p.phase) * p.drift;
      ctx.font = `${Math.max(7, Math.round(p.size * scale))}px "Courier New", monospace`;
      ctx.fillStyle = `rgba(255, 110, 175, ${0.22 + 0.25 * Math.sin(t * 1.5 + p.phase)})`;
      ctx.fillText("✿", cx + px * scale, cy + py * scale);
    }

    const wrapAlpha = easeOutCubic((t - 0.8) / 1.6);

    // Листва
    if (wrapAlpha > 0.01) {
      const fSize = Math.max(6, Math.round(7.5 * totalScale));
      ctx.font = `${fSize}px "Courier New", monospace`;
      for (const f of foliage) {
        const flicker = 0.72 + 0.28 * Math.sin(t * 2.2 + f.phase);
        const ch = CHARS[(f.charIdx + Math.floor(t * 2)) % CHARS.length];
        ctx.fillStyle = `rgba(38, ${f.g}, ${f.b}, ${f.alpha * wrapAlpha * flicker})`;
        ctx.fillText(ch, cx + f.x * totalScale, cy + f.y * totalScale);
      }
    }

    // Обёртка
    if (wrapAlpha > 0.01) {
      const wSize = Math.max(6, Math.round(7.2 * totalScale));
      ctx.font = `${wSize}px "Courier New", monospace`;
      for (const w of wrap) {
        const shimmer = 0.8 + 0.2 * Math.sin(t * 2.4 + w.phase);
        const ch = CHARS[(w.charIdx + Math.floor(t * 1.4)) % CHARS.length];
        ctx.fillStyle = `rgba(${w.lum}, ${w.lum - 6}, ${w.lum - 2}, ${w.alpha * wrapAlpha * shimmer})`;
        ctx.fillText(ch, cx + w.x * totalScale, cy + w.y * totalScale);
      }
    }

    // Розы
    for (const rose of roses) {
      const progress = clamp((t - rose.delay) / 1.7);
      if (progress <= 0) continue;
      const bloom = easeOutBack(progress);
      const rAlpha = easeOutCubic(progress);

      for (const pt of rose.points) {
        const x = cx + (rose.cx + pt.dx * bloom) * totalScale;
        const y = cy + (rose.cy + pt.dy * bloom) * totalScale;
        const shimmer = 0.78 + 0.22 * Math.sin(t * 3 + pt.phase);
        const ch = CHARS[(pt.charIdx + Math.floor(t * 2.2 + pt.phase)) % CHARS.length];
        const [r, g, b] = pt.color;
        ctx.font = `${Math.max(6, Math.round(pt.size * totalScale))}px "Courier New", monospace`;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${pt.alpha * rAlpha * shimmer})`;
        ctx.fillText(ch, x, y);
      }
    }

    // Бант
    if (wrapAlpha > 0.01) {
      const bSize = Math.max(6, Math.round(7.6 * totalScale));
      ctx.font = `${bSize}px "Courier New", monospace`;
      for (const b of ribbon) {
        const ch = CHARS[(b.charIdx + Math.floor(t * 1.5)) % CHARS.length];
        ctx.fillStyle = `rgba(${b.lum}, ${b.lum - 8}, ${b.lum - 4}, ${b.alpha * wrapAlpha})`;
        ctx.fillText(ch, cx + b.x * totalScale, cy + b.y * totalScale);
      }
      drawTag(cx, cy, t, wrapAlpha);
    }

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
})();