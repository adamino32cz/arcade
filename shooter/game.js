(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("overlay");
  const panel = document.getElementById("panel");
  const hud = document.getElementById("hud");
  const scoreEl = document.getElementById("score");
  const coinsEl = document.getElementById("coins");
  const waveEl = document.getElementById("wave");
  const livesEl = document.getElementById("lives");
  const bannerEl = document.getElementById("banner");
  const muteBtn = document.getElementById("mute");

  const PATHS = {
    player: "assets/ships/playerShip1_blue.png",
    life: "assets/ui/playerLife1_blue.png",
    enemyRed1: "assets/enemies/enemyRed1.png",
    enemyRed2: "assets/enemies/enemyRed2.png",
    enemyRed3: "assets/enemies/enemyRed3.png",
    enemyRed4: "assets/enemies/enemyRed4.png",
    enemyRed5: "assets/enemies/enemyRed5.png",
    enemyBlack3: "assets/enemies/enemyBlack3.png",
    ufoRed: "assets/enemies/ufoRed.png",
    laserBlue: "assets/lasers/laserBlue01.png",
    laserBlueWide: "assets/lasers/laserBlue08.png",
    laserRed: "assets/lasers/laserRed01.png",
    metBig: "assets/meteors/meteorBrown_big1.png",
    metMed: "assets/meteors/meteorBrown_med1.png",
    metSmall: "assets/meteors/meteorBrown_small1.png",
    starGold: "assets/powerups/star_gold.png",
    bolt: "assets/powerups/powerupBlue_bolt.png",
    shieldUp: "assets/powerups/powerupGreen_shield.png",
    pill: "assets/powerups/pill_red.png",
    fire: "assets/effects/fire14.png",
    star2: "assets/effects/star2.png",
    bg: "assets/bg/darkPurple.png",
  };

  const TYPES = {
    grunt:  { img: "enemyRed1", hp: 1, speed: 85,  score: 10, coins: 1, scale: 0.62, shoot: 0 },
    zig:    { img: "enemyRed2", hp: 1, speed: 95,  score: 15, coins: 1, scale: 0.62, shoot: 0, sine: 70 },
    tank:   { img: "enemyRed3", hp: 3, speed: 55,  score: 30, coins: 2, scale: 0.66, shoot: 1.8 },
    shooter:{ img: "enemyRed4", hp: 2, speed: 70,  score: 25, coins: 2, scale: 0.62, shoot: 1.35 },
    dive:   { img: "enemyRed5", hp: 1, speed: 150, score: 20, coins: 1, scale: 0.62, shoot: 0, dive: true },
    heavy:  { img: "enemyBlack3", hp: 5, speed: 50, score: 45, coins: 3, scale: 0.7, shoot: 1.5 },
    ufo:    { img: "ufoRed", hp: 12, speed: 130, score: 150, coins: 8, scale: 0.72, shoot: 0.7, boss: true },
    metBig: { img: "metBig", hp: 4, speed: 70, score: 20, coins: 2, scale: 0.7, spin: 1.1, meteor: true },
    metMed: { img: "metMed", hp: 2, speed: 105, score: 12, coins: 1, scale: 0.9, spin: 1.6, meteor: true },
    metSmall:{ img: "metSmall", hp: 1, speed: 140, score: 8, coins: 1, scale: 1, spin: 2.2, meteor: true },
  };

  const img = {};
  const sfx = {};
  let W = 800, H = 600;
  let state = "load";
  let last = 0;
  let score = 0, coins = 0, wave = 1, high = 0;
  let muted = false;
  let player, bullets, eBullets, enemies, pickups, particles, sparks;
  let spawnQ, spawnT, waveClearT, bannerT;
  let bgY = 0;
  let pointer = { down: false, x: 0, y: 0, used: false };
  const keys = Object.create(null);
  const demo = /(?:\?|&)demo=1(?:&|$)/.test(location.search);

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error(src));
      i.src = src;
    });
  }

  function loadSfx(name, src) {
    const a = new Audio(src);
    a.preload = "auto";
    sfx[name] = a;
  }

  function playSfx(name, vol) {
    if (muted || !sfx[name]) return;
    try {
      const a = sfx[name].cloneNode();
      a.volume = vol == null ? 0.28 : vol;
      a.play().catch(() => {});
    } catch (_) {}
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(W * dpr));
    canvas.height = Math.max(1, Math.floor(H * dpr));
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function irand(a, b) { return Math.floor(rand(a, b + 1)); }
  function hit(a, b) {
    const dx = a.x - b.x, dy = a.y - b.y;
    const r = (a.r || 16) + (b.r || 16);
    return dx * dx + dy * dy < r * r;
  }

  function setBanner(text, time) {
    bannerEl.textContent = text;
    bannerEl.hidden = false;
    bannerT = time;
  }

  function updateHud() {
    scoreEl.textContent = String(score);
    coinsEl.textContent = String(coins);
    waveEl.textContent = String(wave);
    if (!img.life) return;
    const maxShow = Math.max(player.lives, 3);
    livesEl.innerHTML = "";
    for (let i = 0; i < maxShow; i++) {
      const el = img.life.cloneNode();
      if (i >= player.lives) el.className = "gone";
      livesEl.appendChild(el);
    }
  }

  function resetRun() {
    score = 0;
    coins = 0;
    wave = 1;
    player = {
      x: W / 2,
      y: H - 90,
      vx: 0, vy: 0,
      speed: 390,
      r: 22,
      lives: 3,
      maxLives: 5,
      inv: 0,
      shield: 0,
      spread: 1,
      rateLvl: 0,
      cooldown: 0,
      fireDelay: 0.28,
      flick: 0,
    };
    bullets = [];
    eBullets = [];
    enemies = [];
    pickups = [];
    particles = [];
    sparks = [];
    spawnQ = [];
    spawnT = 0;
    waveClearT = -1;
    updateHud();
  }

  function fireDelay() {
    return player.fireDelay * Math.pow(0.78, player.rateLvl);
  }

  function queue(delay, fn) { spawnQ.push({ t: delay, fn }); }

  function spawnEnemy(type, x, y) {
    const t = TYPES[type];
    const im = img[t.img];
    const sc = t.scale;
    const w = im.width * sc, h = im.height * sc;
    const hpMul = 1 + Math.max(0, wave - 1) * 0.12;
    const spMul = 1 + Math.max(0, wave - 1) * 0.06;
    enemies.push({
      type, img: t.img, x, y,
      w, h, r: Math.min(w, h) * 0.36,
      hp: Math.max(1, Math.round(t.hp * hpMul)),
      maxHp: Math.max(1, Math.round(t.hp * hpMul)),
      speed: t.speed * spMul,
      score: t.score,
      coins: t.coins,
      shoot: t.shoot || 0,
      shootT: t.shoot ? rand(0.4, 1.2) : 0,
      sine: t.sine || 0,
      originX: x,
      phase: rand(0, Math.PI * 2),
      dive: !!t.dive,
      diving: false,
      boss: !!t.boss,
      meteor: !!t.meteor,
      spin: t.spin || 0,
      rot: rand(0, Math.PI * 2),
      age: 0,
      dir: Math.random() < 0.5 ? -1 : 1,
    });
  }

  function startWave(n) {
    wave = n;
    spawnQ = [];
    spawnT = 0;
    waveClearT = -1;
    updateHud();
    setBanner("Vlna " + n, 1.4);
    const mid = () => W / 2;
    if (n === 1) {
      for (let i = 0; i < 5; i++) {
        const x = W * (i + 1) / 6;
        queue(0.35 * i, () => spawnEnemy("grunt", x, -50));
      }
    } else if (n === 2) {
      for (let i = 0; i < 8; i++) {
        queue(0.28 * i, () => spawnEnemy("zig", 70 + (i % 8) * ((W - 140) / 7), -50));
      }
    } else if (n % 5 === 0) {
      queue(0.2, () => spawnEnemy("ufo", mid(), -70));
      for (let i = 0; i < 4; i++) {
        queue(0.8 + i * 0.25, () => spawnEnemy("shooter", 90 + i * ((W - 180) / 3), -50));
      }
    } else if (n % 3 === 0) {
      for (let i = 0; i < 4 + (n > 6 ? 2 : 0); i++) {
        const kinds = ["metSmall", "metMed", "metBig"];
        const k = kinds[Math.min(irand(0, 2), 2)];
        queue(0.2 + i * 0.35, () => spawnEnemy(k, rand(60, W - 60), -60));
      }
      for (let i = 0; i < 4; i++) {
        queue(1.4 + i * 0.25, () => spawnEnemy("grunt", rand(60, W - 60), -50));
      }
    } else {
      const count = Math.min(6 + n, 14);
      const roster = n >= 7
        ? ["grunt", "zig", "shooter", "tank", "dive", "heavy"]
        : ["grunt", "zig", "shooter", "tank", "dive"];
      for (let i = 0; i < count; i++) {
        const k = roster[i % roster.length];
        const x = 60 + (i % 6) * ((W - 120) / 5);
        queue(0.22 * i, () => spawnEnemy(k, x, -50));
      }
    }
  }

  function burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      particles.push({
        x, y,
        vx: rand(-140, 140),
        vy: rand(-160, 80),
        life: rand(0.25, 0.7),
        max: 0.7,
        s: rand(2, 5),
        color: color || "#ffb347",
      });
    }
  }

  function boom(x, y, big) {
    burst(x, y, big ? 22 : 12, "#ffd56a");
    burst(x, y, big ? 10 : 6, "#ff6b4a");
    sparks.push({ x, y, t: 0, max: 0.35, big });
    playSfx("zap", big ? 0.4 : 0.28);
  }

  function dropLoot(e) {
    coins += e.coins;
    const roll = Math.random();
    let kind = null;
    if (e.boss || roll < 0.08) kind = "shield";
    else if (roll < 0.16) kind = "bolt";
    else if (roll < 0.22) kind = "pill";
    if (kind) {
      pickups.push({ kind, x: e.x, y: e.y, vy: 70, r: 14, rot: 0 });
    }
    updateHud();
  }

  function killEnemy(e, i) {
    boom(e.x, e.y, e.boss || e.meteor);
    score += e.score;
    dropLoot(e);
    enemies.splice(i, 1);
    updateHud();
  }

  function hurtPlayer() {
    if (player.inv > 0) return;
    if (player.shield > 0) {
      player.shield -= 1;
      player.inv = 1.1;
      playSfx("shield", 0.4);
      burst(player.x, player.y, 16, "#39ff9a");
      return;
    }
    player.lives -= 1;
    player.inv = 1.6;
    boom(player.x, player.y, false);
    playSfx("hurt", 0.45);
    updateHud();
    if (player.lives <= 0) {
      playSfx("lose", 0.5);
      endGame();
    }
  }

  function shootPlayer() {
    if (player.cooldown > 0) return;
    player.cooldown = fireDelay();
    const spread = player.spread;
    const spacing = 16;
    const start = -((spread - 1) * spacing) / 2;
    for (let i = 0; i < spread; i++) {
      const x = player.x + start + i * spacing;
      bullets.push({
        x, y: player.y - 28,
        vy: -620,
        vx: (i - (spread - 1) / 2) * 40,
        r: 8,
        wide: spread > 2 && i === Math.floor(spread / 2),
      });
    }
    playSfx("laser", 0.18);
  }

  function enemyShoot(e) {
    const aim = Math.atan2(player.y - e.y, player.x - e.x);
    const speed = e.boss ? 240 : 200;
    const shots = e.boss ? 3 : 1;
    for (let i = 0; i < shots; i++) {
      const a = aim + (shots === 1 ? 0 : (i - 1) * 0.18);
      eBullets.push({
        x: e.x, y: e.y + 16,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: 7,
      });
    }
  }

  function showOverlay(html) {
    panel.innerHTML = html;
    overlay.hidden = false;
  }

  function hideOverlay() { overlay.hidden = true; }

  function menu() {
    state = "menu";
    hud.hidden = true;
    bannerEl.hidden = true;
    high = Number(localStorage.getItem("arcade_shooter_high") || 0);
    showOverlay(
      "<h1>Vesmírná střílečka</h1>" +
      "<p class=\"sub\">Sestřel vlny lodí, sbírej mince a vylepšuj si loď mezi vlnami.</p>" +
      "<div class=\"btn-row\">" +
      "<button class=\"game-btn\" id=\"btnPlay\" type=\"button\">Hrát</button>" +
      "</div>" +
      (high ? "<p class=\"stats\">Nejlepší skóre: " + high + "</p>" : "") +
      "<p class=\"hint\">Šipky nebo WASD · mezerník střelba<br>Myš nebo prst: pohyb a držení střelby<br>Mezi vlnami otevřeš obchod s vylepšeními.</p>"
    );
    document.getElementById("btnPlay").onclick = startGame;
  }

  function startGame() {
    hideOverlay();
    hud.hidden = false;
    resetRun();
    state = "play";
    startWave(1);
  }

  function endGame() {
    state = "over";
    high = Math.max(high, score);
    localStorage.setItem("arcade_shooter_high", String(high));
    bannerEl.hidden = true;
    showOverlay(
      "<h1>Konec hry</h1>" +
      "<p class=\"sub\">Skóre " + score + " · vlna " + wave + " · mince " + coins + "</p>" +
      "<p class=\"stats\">Nejlepší skóre: " + high + "</p>" +
      "<div class=\"btn-row\">" +
      "<button class=\"game-btn\" id=\"btnAgain\" type=\"button\">Znovu</button>" +
      "<a class=\"game-btn secondary\" href=\"../\" style=\"display:inline-block;text-decoration:none;min-width:220px;padding:12px 20px\">Zpět do automatu</a>" +
      "</div>"
    );
    const again = document.getElementById("btnAgain");
    if (again) again.onclick = startGame;
  }

  function shopCost(id) {
    if (id === "spread") return 20 + player.spread * 10;
    if (id === "rate") return 20 + player.rateLvl * 10;
    if (id === "shield") return 30;
    if (id === "life") return 40;
    return 99;
  }

  function shopDisabled(id) {
    if (coins < shopCost(id)) return true;
    if (id === "spread") return player.spread >= 3;
    if (id === "rate") return player.rateLvl >= 3;
    if (id === "shield") return player.shield >= 1;
    if (id === "life") return player.lives >= player.maxLives;
    return false;
  }

  function buy(id) {
    if (shopDisabled(id)) return;
    coins -= shopCost(id);
    if (id === "spread") player.spread += 1;
    if (id === "rate") player.rateLvl += 1;
    if (id === "shield") { player.shield = 1; playSfx("shield", 0.4); }
    if (id === "life") player.lives += 1;
    playSfx("tone", 0.35);
    updateHud();
    openShop();
  }

  function openShop() {
    state = "shop";
    const item = (id, name, desc, sold) => {
      const off = shopDisabled(id);
      const label = sold || (shopDisabled(id) && coins < shopCost(id) ? "" : "");
      const right = off && (
        (id === "spread" && player.spread >= 3) ||
        (id === "rate" && player.rateLvl >= 3) ||
        (id === "shield" && player.shield >= 1) ||
        (id === "life" && player.lives >= player.maxLives)
      ) ? "MAX" : shopCost(id) + " ☆";
      return "<button class=\"shop-item\" data-id=\"" + id + "\" type=\"button\" " + (off ? "disabled" : "") + ">" +
        "<span><span class=\"name\">" + name + "</span><br><span class=\"desc\">" + desc + "</span></span>" +
        "<span class=\"cost\">" + right + "</span></button>";
    };
    showOverlay(
      "<h1>Obchod</h1>" +
      "<p class=\"sub\">Vlna " + wave + " hotova. Máš " + coins + " mincí. Vyber vylepšení a pokračuj.</p>" +
      "<div class=\"shop-list\">" +
      item("spread", "Širší palba", "Další paprsek (až 3)") +
      item("rate", "Rychlejší palba", "Kratší interval (až 3×)") +
      item("shield", "Štít", "Pohltí jeden zásah") +
      item("life", "Extra život", "Až 5 životů") +
      "</div>" +
      "<div class=\"btn-row\">" +
      "<button class=\"game-btn\" id=\"btnNext\" type=\"button\">Další vlna</button>" +
      "</div>"
    );
    panel.querySelectorAll(".shop-item").forEach((btn) => {
      btn.addEventListener("click", () => buy(btn.getAttribute("data-id")));
    });
    document.getElementById("btnNext").onclick = () => {
      hideOverlay();
      state = "play";
      startWave(wave + 1);
    };
  }

  function wantsFire() {
    return keys[" "] || keys["Space"] || keys["Spacebar"] || pointer.down;
  }

  function moveAxis() {
    let ax = 0, ay = 0;
    if (keys.ArrowLeft || keys.a || keys.A) ax -= 1;
    if (keys.ArrowRight || keys.d || keys.D) ax += 1;
    if (keys.ArrowUp || keys.w || keys.W) ay -= 1;
    if (keys.ArrowDown || keys.s || keys.S) ay += 1;
    if (pointer.used) {
      const dx = pointer.x - player.x;
      const dy = pointer.y - 50 - player.y;
      if (Math.abs(dx) > 6) ax = clamp(dx / 80, -1, 1);
      if (Math.abs(dy) > 6) ay = clamp(dy / 80, -1, 1);
    }
    return [ax, ay];
  }

  function updatePlay(dt) {
    if (spawnQ.length) {
      spawnT += dt;
      while (spawnQ.length && spawnT >= spawnQ[0].t) {
        spawnQ.shift().fn();
      }
    }

    if (demo) {
      keys[" "] = true;
      pointer.used = true;
      pointer.x = W / 2 + Math.sin(performance.now() / 450) * Math.min(180, W * 0.28);
      pointer.y = H - 90;
    }
    const [ax, ay] = moveAxis();
    player.x = clamp(player.x + ax * player.speed * dt, 36, W - 36);
    player.y = clamp(player.y + ay * player.speed * dt, 70, H - 40);
    if (player.cooldown > 0) player.cooldown -= dt;
    if (player.inv > 0) player.inv -= dt;
    player.flick += dt;
    if (wantsFire()) shootPlayer();

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += (b.vx || 0) * dt;
      b.y += b.vy * dt;
      if (b.y < -30 || b.x < -20 || b.x > W + 20) bullets.splice(i, 1);
    }
    for (let i = eBullets.length - 1; i >= 0; i--) {
      const b = eBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > H + 30 || b.y < -30 || b.x < -30 || b.x > W + 30) eBullets.splice(i, 1);
      else if (hit(b, player)) {
        eBullets.splice(i, 1);
        hurtPlayer();
      }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.age += dt;
      if (e.spin) e.rot += e.spin * dt;
      if (e.boss) {
        if (e.y < 110) e.y += Math.min(e.speed, 90) * dt;
        else {
          e.x += e.dir * e.speed * dt;
          if (e.x < 80 || e.x > W - 80) e.dir *= -1;
        }
      } else if (e.meteor) {
        e.y += e.speed * dt;
        e.x += Math.sin(e.phase + e.age) * 20 * dt;
      } else if (e.dive) {
        if (!e.diving && e.y > 80) e.diving = true;
        if (e.diving) {
          const a = Math.atan2(player.y - e.y, player.x - e.x);
          e.x += Math.cos(a) * e.speed * dt;
          e.y += Math.sin(a) * e.speed * dt;
        } else e.y += e.speed * 0.5 * dt;
      } else {
        e.y += e.speed * dt;
        if (e.sine) e.x = e.originX + Math.sin(e.phase + e.age * 2.2) * e.sine;
      }
      if (e.shoot && e.y > 20 && e.y < H - 80) {
        e.shootT -= dt;
        if (e.shootT <= 0) {
          e.shootT = e.shoot * rand(0.8, 1.2);
          enemyShoot(e);
        }
      }
      if (e.y > H + 60 || e.x < -80 || e.x > W + 80) {
        enemies.splice(i, 1);
        continue;
      }
      if (hit(e, player)) {
        hurtPlayer();
        if (!e.boss) killEnemy(e, i);
        else {
          e.hp -= 2;
          if (e.hp <= 0) killEnemy(e, i);
        }
        continue;
      }
      for (let j = bullets.length - 1; j >= 0; j--) {
        if (hit(e, bullets[j])) {
          bullets.splice(j, 1);
          e.hp -= 1;
          burst(e.x, e.y - 8, 5, "#7adcff");
          if (e.hp <= 0) {
            killEnemy(e, i);
            break;
          }
        }
      }
    }

    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.y += p.vy * dt;
      p.rot += dt * 2;
      if (p.y > H + 30) { pickups.splice(i, 1); continue; }
      if (hit(p, player)) {
        if (p.kind === "shield") player.shield = 1;
        if (p.kind === "bolt") player.rateLvl = Math.min(3, player.rateLvl + 1);
        if (p.kind === "pill") player.lives = Math.min(player.maxLives, player.lives + 1);
        playSfx("tone", 0.35);
        burst(p.x, p.y, 10, "#39ff9a");
        pickups.splice(i, 1);
        updateHud();
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 80 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      sparks[i].t += dt;
      if (sparks[i].t >= sparks[i].max) sparks.splice(i, 1);
    }

    if (!spawnQ.length && !enemies.length && waveClearT < 0 && state === "play") {
      waveClearT = 1.15;
      setBanner("Vlna " + wave + " hotova", 1.1);
    }
    if (waveClearT >= 0) {
      waveClearT -= dt;
      if (waveClearT <= 0 && state === "play") openShop();
    }
  }

  function drawImg(image, x, y, w, h, rot, alpha) {
    if (!image) return;
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (alpha != null) ctx.globalAlpha = alpha;
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function drawBg(dt) {
    const tile = img.bg;
    if (!tile) {
      ctx.fillStyle = "#12081c";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    bgY = (bgY + 40 * dt) % tile.height;
    const tw = tile.width, th = tile.height;
    for (let y = -th + (bgY % th); y < H; y += th) {
      for (let x = 0; x < W; x += tw) ctx.drawImage(tile, x, y, tw, th);
    }
    ctx.fillStyle = "rgba(4,4,14,0.25)";
    ctx.fillRect(0, 0, W, H);
  }

  function draw() {
    if (state === "load") {
      ctx.fillStyle = "#07060e";
      ctx.fillRect(0, 0, W, H);
      return;
    }

    // player
    if (player && (state === "play" || state === "shop" || state === "over")) {
      for (const b of bullets) {
        const im = b.wide ? img.laserBlueWide : img.laserBlue;
        const w = b.wide ? 22 : 9, h = b.wide ? 22 : 28;
        drawImg(im, b.x, b.y, w, h);
      }
      for (const b of eBullets) drawImg(img.laserRed, b.x, b.y, 8, 26, Math.atan2(b.vy, b.vx) + Math.PI / 2);
      for (const e of enemies) {
        drawImg(img[e.img], e.x, e.y, e.w, e.h, e.meteor ? e.rot : (e.boss ? 0 : Math.PI));
        if (e.maxHp > 1) {
          const bw = e.w * 0.7, bh = 5;
          ctx.fillStyle = "rgba(0,0,0,0.5)";
          ctx.fillRect(e.x - bw / 2, e.y - e.h / 2 - 10, bw, bh);
          ctx.fillStyle = "#39ff9a";
          ctx.fillRect(e.x - bw / 2, e.y - e.h / 2 - 10, bw * (e.hp / e.maxHp), bh);
        }
      }
      for (const p of pickups) {
        const im = p.kind === "shield" ? img.shieldUp : p.kind === "bolt" ? img.bolt : p.kind === "pill" ? img.pill : img.starGold;
        drawImg(im, p.x, p.y, 28, 28, p.rot);
      }
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.max);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.s, p.s);
        ctx.globalAlpha = 1;
      }
      for (const s of sparks) {
        const k = 1 - s.t / s.max;
        drawImg(img.fire, s.x, s.y, 28 * (s.big ? 2 : 1) * (1.4 - k * 0.4), 40 * (s.big ? 2 : 1) * k, 0, k);
      }

      const blink = player.inv > 0 && Math.floor(player.inv * 12) % 2 === 0;
      if (!blink) {
        drawImg(img.fire, player.x, player.y + 32, 12, 22 + Math.sin(player.flick * 20) * 4, 0, 0.9);
        drawImg(img.player, player.x, player.y, 66, 50);
        if (player.shield > 0) {
          ctx.beginPath();
          ctx.strokeStyle = "rgba(57,255,154,0.7)";
          ctx.lineWidth = 2;
          ctx.arc(player.x, player.y, 34 + Math.sin(player.flick * 6) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  function loop(ts) {
    const dt = Math.min(0.033, last ? (ts - last) / 1000 : 0.016);
    last = ts;
    if (bannerT > 0) {
      bannerT -= dt;
      if (bannerT <= 0) bannerEl.hidden = true;
    }
    drawBg(state === "play" ? dt : dt * 0.4);
    if (state === "play") updatePlay(dt);
    draw();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("keydown", (e) => {
    keys[e.key] = true;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
    if (e.key === "Enter") {
      if (state === "menu") startGame();
      else if (state === "shop") document.getElementById("btnNext") && document.getElementById("btnNext").click();
      else if (state === "over") startGame();
    }
    if (e.key === "m" || e.key === "M") toggleMute();
  });
  window.addEventListener("keyup", (e) => { keys[e.key] = false; });

  function setPointer(e, down) {
    const rec = canvas.getBoundingClientRect();
    const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
    if (!t || t.clientX == null) return;
    pointer.x = t.clientX - rec.left;
    pointer.y = t.clientY - rec.top;
    pointer.used = true;
    if (down != null) pointer.down = down;
  }
  canvas.addEventListener("mousedown", (e) => { setPointer(e, true); });
  window.addEventListener("mousemove", (e) => { if (pointer.down || pointer.used) setPointer(e); });
  window.addEventListener("mouseup", () => { pointer.down = false; });
  canvas.addEventListener("touchstart", (e) => { setPointer(e, true); e.preventDefault(); }, { passive: false });
  canvas.addEventListener("touchmove", (e) => { setPointer(e, true); e.preventDefault(); }, { passive: false });
  window.addEventListener("touchend", () => { pointer.down = false; pointer.used = false; });

  function toggleMute() {
    muted = !muted;
    muteBtn.textContent = muted ? "🔇" : "🔊";
  }
  muteBtn.addEventListener("click", toggleMute);

  async function boot() {
    resize();
    panel.innerHTML = "<h1>Vesmírná střílečka</h1><p class=\"sub\">Načítám…</p>";
    requestAnimationFrame(loop);
    try {
      const entries = Object.entries(PATHS);
      await Promise.all(entries.map(async ([k, src]) => { img[k] = await loadImage(src); }));
      loadSfx("laser", "assets/sfx/sfx_laser1.ogg");
      loadSfx("zap", "assets/sfx/sfx_zap.ogg");
      loadSfx("lose", "assets/sfx/sfx_lose.ogg");
      loadSfx("tone", "assets/sfx/sfx_twoTone.ogg");
      loadSfx("shield", "assets/sfx/sfx_shieldUp.ogg");
      sfx.hurt = sfx.zap;
    } catch (err) {
      panel.innerHTML = "<h1>Chyba</h1><p class=\"sub\">Nepodařilo se načíst grafiku.</p>";
      console.error(err);
      return;
    }
    if (demo) {
      startGame();
      const skip = Number(new URLSearchParams(location.search).get("t") || 0);
      if (skip > 0) {
        let left = skip;
        while (left > 0 && state === "play") {
          const step = 1 / 60;
          updatePlay(step);
          if (img.bg) bgY = (bgY + 40 * step) % img.bg.height;
          if (bannerT > 0) {
            bannerT -= step;
            if (bannerT <= 0) bannerEl.hidden = true;
          }
          left -= step;
        }
      }
    } else {
      menu();
    }
  }

  boot();
})();
