/* 星跃远征 · 兴趣卡版
   竖屏像素动作：八境远征 + 三兵器 + 符印 + 玄烬魔君
   美术全部取自《星跃远征 v5.2.17》 */
(function () {
  'use strict';

  /* ── 基础 ─────────────────────────────────────────── */
  var VW = 390, VH = 844, GY = 640;          // 设计坐标与地面线
  var cv = document.getElementById('cv');
  var ctx = cv.getContext('2d');
  var root = document.documentElement;
  var view = function (v) { root.setAttribute('data-state', v); };
  var $ = function (s) { return document.querySelector(s); };

  function fit() {
    var r = cv.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.max(1, Math.round(r.width * dpr));
    cv.height = Math.max(1, Math.round(r.height * dpr));
    ctx.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', fit);

  /* ── 素材 ─────────────────────────────────────────── */
  var ART = {
    run: 'assets/art/ashen-hero/run.png',
    blade: 'assets/art/ashen-hero/blade.png',
    jump: 'assets/art/ashen-hero/jump.png',
    dodge: 'assets/art/ashen-hero/dodge.png',
    hurt: 'assets/art/ashen-hero/hurt.png',
    guard: 'assets/art/ashen-hero/guard.png',
    cast: 'assets/art/ashen-hero/cast.png',
    mob0: 'assets/art/campaign/mob-0.png',
    mob1: 'assets/art/campaign/mob-1.png',
    mob2: 'assets/art/campaign/mob-2.png',
    mob3: 'assets/art/campaign/mob-3.png',
    boss: 'assets/art/campaign/boss-5.png',
    warden: 'assets/art/ashen-cloister/warden.png',
    bg1: 'assets/art/campaign/theme-1/background.png',
    bg2: 'assets/art/campaign/theme-2/background.png'
  };
  var IMG = {}, loaded = 0, total = Object.keys(ART).length;

  function load() {
    return new Promise(function (res) {
      Object.keys(ART).forEach(function (k) {
        var im = new Image();
        im.onload = im.onerror = function () { if (++loaded >= total) res(); };
        im.src = ART[k];
        IMG[k] = im;
      });
    });
  }

  /* 英雄帧：128×112，锚点 (64,108) */
  var HF = 128, HH = 112, HAX = 64, HAY = 108;
  var MF = 176, MH = 128;        /* 小怪 176×128 */
  var BF = 256, BH = 192;        /* 首领 256×192 */
  var WF = 176, WH = 112;

  /* ── 状态 ─────────────────────────────────────────── */
  var S = {
    mode: 'cover',           // cover | play | rune | over
    t: 0,
    stage: 0,
    t0: 0,
    elapsed: 0,
    paused: false,
    banner: 0,
    bannerText: '',
    gateOpen: false,
    waves: [],
    bullets: [],
    parts: [],
    slash: [],
    hurtFx: 0,
    shake: 0
  };

  var P = {
    x: 120, y: GY, vx: 0, vy: 0, face: 1, onGround: true,
    hp: 3, maxHp: 3, shield: 0,
    anim: 'guard', frame: 0, ft: 0,
    atkCd: 0, dashCd: 0, inv: 0, hurtT: 0,
    weapon: 0,             // 0 短刃 1 法杖 2 飞轮
    dmg: 1, atkSpd: 1, speed: 1, extra: 0, shieldPerStage: 0,
    runes: [],
    alive: true
  };

  var WEAPONS = [
    { name: '星陨短刃', reach: 74, rate: 0.42, kind: 'melee', color: '#7CE8D4' },
    { name: '萤火法杖', reach: 0, rate: 0.56, kind: 'ranged', color: '#FFB03A' },
    { name: '回声飞轮', reach: 0, rate: 0.7, kind: 'wheel', color: '#C9A6FF' }
  ];

  var STAGES = [
    { n: '第一境 青竹', bg: 'bg1', mobs: 3, pool: [0] },
    { n: '第二境 朱灯', bg: 'bg1', mobs: 4, pool: [0, 1] },
    { n: '第三境 逆风', bg: 'bg1', mobs: 4, pool: [0, 1] },
    { n: '第四境 钟波', bg: 'bg2', mobs: 5, pool: [1, 2] },
    { n: '第五境 涌泉', bg: 'bg2', mobs: 5, pool: [1, 2] },
    { n: '第六境 炉火', bg: 'bg2', mobs: 6, pool: [2, 3] },
    { n: '第七境 星闸', bg: 'bg2', mobs: 6, pool: [2, 3] },
    { n: '第八境 天烬', bg: 'bg2', boss: true }
  ];

  var RUNES = [
    { id: 'dmg', icon: '刃', name: '星刃淬火', desc: '每次伤害 +40%', apply: function () { P.dmg *= 1.4; } },
    { id: 'spd', icon: '疾', name: '疾风节拍', desc: '出手速度 +35%', apply: function () { P.atkSpd *= 1.35; } },
    { id: 'hp', icon: '心', name: '不灭星心', desc: '生命上限 +1，立即回满', apply: function () { P.maxHp += 1; P.hp = P.maxHp; } },
    { id: 'mv', icon: '靴', name: '追风旅靴', desc: '移速 +20%，闪避冷却 -35%', apply: function () { P.speed *= 1.2; P.dashCdBase *= 0.65; } },
    { id: 'dbl', icon: '星', name: '双星共鸣', desc: '每次出手追加一段伤害', apply: function () { P.extra += 1; } },
    { id: 'sld', icon: '月', name: '月光守护', desc: '每境开始获得 1 层护盾', apply: function () { P.shieldPerStage += 1; } }
  ];
  P.dashCdBase = 1.1;

  /* ── 输入 ─────────────────────────────────────────── */
  var IN = { left: false, right: false, atk: false, jump: false, dodge: false, ax: 0 };

  var stick = $('#stick'), knob = stick.querySelector('i');
  var stickId = null, stickOx = 0;
  stick.addEventListener('pointerdown', function (e) {
    stickId = e.pointerId; stickOx = e.clientX;
    stick.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  stick.addEventListener('pointermove', function (e) {
    if (e.pointerId !== stickId) return;
    var d = Math.max(-46, Math.min(46, e.clientX - stickOx));
    IN.ax = d / 46;
    knob.style.transform = 'translateX(' + d + 'px)';
    e.preventDefault();
  });
  function stickEnd(e) {
    if (e.pointerId !== stickId) return;
    stickId = null; IN.ax = 0; knob.style.transform = '';
  }
  stick.addEventListener('pointerup', stickEnd);
  stick.addEventListener('pointercancel', stickEnd);

  Array.prototype.forEach.call(document.querySelectorAll('.ab'), function (b) {
    var k = b.getAttribute('data-k');
    b.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (k === 'atk') doAttack();
      if (k === 'jump') doJump();
      if (k === 'dodge') doDodge();
    });
  });

  document.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft') IN.left = true;
    if (k === 'd' || k === 'arrowright') IN.right = true;
    if (S.mode !== 'play') return;
    if (k === 'j' || k === 'x') doAttack();
    if (k === 'k' || k === ' ' || k === 'arrowup') { e.preventDefault(); doJump(); }
    if (k === 'l' || k === 'shift') doDodge();
    if (k === '1') P.weapon = 0;
    if (k === '2') P.weapon = 1;
    if (k === '3') P.weapon = 2;
  });
  document.addEventListener('keyup', function (e) {
    var k = e.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft') IN.left = false;
    if (k === 'd' || k === 'arrowright') IN.right = false;
  });

  /* ── 音效（合成，无外部素材） ─────────────────────── */
  var AC = null;
  function beep(freq, dur, type, vol) {
    try {
      if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = type || 'square'; o.frequency.value = freq;
      g.gain.value = vol || 0.05;
      o.connect(g); g.connect(AC.destination);
      var now = AC.currentTime;
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.start(now); o.stop(now + dur);
    } catch (err) {}
  }

  /* ── 动作 ─────────────────────────────────────────── */
  function setAnim(name, frame) {
    if (P.anim !== name) { P.anim = name; P.frame = frame || 0; P.ft = 0; }
  }

  function doAttack() {
    if (S.mode !== 'play' || !P.alive || P.atkCd > 0) return;
    if (P.hurtT > 0) return;
    var w = WEAPONS[P.weapon];
    P.atkCd = w.rate / P.atkSpd;
    setAnim('blade', 0);
    beep(P.weapon === 0 ? 520 : P.weapon === 1 ? 660 : 440, 0.09, 'square', 0.035);
    if (w.kind === 'melee') {
      setTimeout(function () {
        if (S.mode !== 'play') return;
        meleeHit(w);
      }, 110);
    } else {
      setTimeout(function () {
        if (S.mode !== 'play') return;
        spawnShot(w);
      }, 150);
    }
  }

  function meleeHit(w) {
    var cx = P.x + P.face * (w.reach * 0.55);
    var hw = w.reach * 0.6, hh = 70;
    S.slash.push({ x: cx, y: P.y - 48, t: 0, face: P.face, color: w.color });
    for (var i = 0; i < S.waves.length; i++) {
      var e = S.waves[i];
      if (e.dead) continue;
      if (Math.abs(e.x - cx) < hw + e.hw && Math.abs(e.y - P.y) < hh) {
        damage(e, P.dmg * (1 + P.extra * 0.5));
        e.x += P.face * 14;
      }
    }
    S.shake = Math.max(S.shake, 4);
  }

  function spawnShot(w) {
    if (w.kind === 'ranged') {
      S.bullets.push({ x: P.x + P.face * 26, y: P.y - 56, vx: P.face * 420, r: 9, dmg: P.dmg, life: 1.2, kind: 'orb', color: w.color });
    } else {
      S.bullets.push({ x: P.x, y: P.y - 56, vx: P.face * 330, r: 14, dmg: P.dmg, life: 1.6, kind: 'wheel', color: w.color, back: false, spin: 0 });
    }
  }

  function doJump() {
    if (S.mode !== 'play' || !P.alive || !P.onGround) return;
    P.vy = -560; P.onGround = false;
    setAnim('jump', 0);
    beep(300, 0.07, 'sine', 0.03);
  }

  function doDodge() {
    if (S.mode !== 'play' || !P.alive || P.dashCd > 0) return;
    P.dashCd = P.dashCdBase;
    P.inv = Math.max(P.inv, 0.34);
    P.vx = P.face * 520;
    setAnim('dodge', 0);
    beep(240, 0.12, 'sawtooth', 0.03);
  }

  function hurtPlayer(n) {
    if (P.inv > 0 || !P.alive) return;
    if (P.shield > 0) {
      P.shield--; P.inv = 0.7;
      beep(180, 0.14, 'sine', 0.05);
      return;
    }
    P.hp -= n;
    P.inv = 1.0;
    P.hurtT = 0.36;
    setAnim('hurt', 0);
    S.shake = 10;
    S.hurtFx = 0.5;
    beep(120, 0.2, 'sawtooth', 0.06);
    if (P.hp <= 0) { P.hp = 0; P.alive = false; setTimeout(gameOver, 700); }
    renderHearts();
  }

  function damage(e, n) {
    e.hp -= n;
    e.flash = 0.12;
    for (var i = 0; i < 5; i++) {
      S.parts.push({ x: e.x, y: e.y - 40, vx: (Math.random() - .5) * 200, vy: -Math.random() * 220, life: .4, c: '#FFB03A' });
    }
    if (e.hp <= 0 && !e.dead) {
      e.dead = true;
      beep(160, 0.18, 'square', 0.04);
      for (var j = 0; j < 10; j++) {
        S.parts.push({ x: e.x, y: e.y - 40, vx: (Math.random() - .5) * 280, vy: -Math.random() * 300, life: .7, c: e.boss ? '#FF7A5C' : '#7CE8D4' });
      }
    }
  }

  /* ── 关卡 ─────────────────────────────────────────── */
  function startStage(i) {
    S.stage = i;
    S.gateOpen = false;
    S.bullets.length = 0;
    S.waves.length = 0;
    S.slash.length = 0;
    var st = STAGES[i];
    P.x = 120; P.y = GY; P.vx = 0; P.vy = 0; P.onGround = true;
    P.shield = P.shieldPerStage;
    $('#stageName').textContent = st.n;

    if (st.boss) {
      spawnBoss();
    } else {
      for (var k = 0; k < st.mobs; k++) {
        var t = st.pool[k % st.pool.length];
        spawnMob(t, k);
      }
    }
    showBanner(st.n);
    renderHearts();
  }

  function spawnMob(type, idx) {
    var left = idx % 2 === 0;
    var imgs = ['mob0', 'mob1', 'mob2', 'mob3'];
    S.waves.push({
      boss: false, type: type, img: imgs[type],
      x: left ? -40 - idx * 18 : 430 + idx * 18,
      y: GY, hw: 42, hp: 2 + Math.floor(S.stage / 3), maxHp: 2 + Math.floor(S.stage / 3),
      sp: 52 + S.stage * 4 + Math.random() * 18,
      face: left ? 1 : -1, t: Math.random() * 2, flash: 0, cd: 0, dead: false
    });
  }

  function spawnBoss() {
    S.waves.push({
      boss: true, img: 'boss', x: 300, y: GY - 6, hw: 74,
      hp: 34, maxHp: 34, sp: 62, face: -1, t: 0, flash: 0, cd: 2.4, dead: false, phase: 1
    });
  }

  function showBanner(txt) {
    var b = $('#banner');
    b.textContent = txt;
    b.classList.add('on');
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(function () { b.classList.remove('on'); }, 1200);
  }

  /* ── 更新 ─────────────────────────────────────────── */
  function update(dt) {
    S.t += dt;
    if (S.mode !== 'play' || S.paused) return;
    S.elapsed += dt;
    S.hurtFx = Math.max(0, S.hurtFx - dt * 2);
    S.shake *= 0.86;

    /* 玩家移动 */
    var dir = (IN.ax || 0);
    if (IN.left) dir -= 1;
    if (IN.right) dir += 1;
    dir = Math.max(-1, Math.min(1, dir));

    if (P.alive) {
      if (Math.abs(dir) > 0.12) {
        P.face = dir > 0 ? 1 : -1;
        P.vx += (dir * 210 * P.speed - P.vx) * Math.min(1, dt * 14);
        if (P.hurtT <= 0 && P.anim !== 'blade') setAnim('run', 0);
      } else {
        P.vx *= Math.pow(0.0008, dt);
        if (P.hurtT <= 0 && P.anim !== 'blade' && P.anim !== 'jump') setAnim('guard', 0);
      }
    }

    P.x += P.vx * dt;
    P.x = Math.max(28, Math.min(VW - 28, P.x));

    /* 重力 */
    if (!P.onGround) {
      P.vy += 1500 * dt;
      P.y += P.vy * dt;
      if (P.y >= GY) { P.y = GY; P.vy = 0; P.onGround = true; setAnim('guard', 0); }
    }

    P.atkCd = Math.max(0, P.atkCd - dt);
    P.dashCd = Math.max(0, P.dashCd - dt);
    P.inv = Math.max(0, P.inv - dt);
    P.hurtT = Math.max(0, P.hurtT - dt);
    P.vx *= Math.pow(0.02, dt);

    /* 动画推进 */
    P.ft += dt;
    var fps = P.anim === 'blade' ? 30 : P.anim === 'run' ? 20 : P.anim === 'guard' ? 6 : 22;
    if (P.ft > 1 / fps) { P.ft = 0; P.frame++; }
    var maxF = P.anim === 'blade' ? 36 : P.anim === 'dodge' ? 16 : P.anim === 'hurt' ? 16 : P.anim === 'jump' ? 24 : P.anim === 'guard' ? 24 : 24;
    if (P.frame >= maxF) {
      P.frame = 0;
      if (P.anim === 'blade') setAnim('guard', 0);
    }

    updateWaves(dt);
    updateBullets(dt);

    /* 粒子 */
    for (var i = S.parts.length - 1; i >= 0; i--) {
      var p = S.parts[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt;
      if (p.life <= 0) S.parts.splice(i, 1);
    }
    for (var s = S.slash.length - 1; s >= 0; s--) {
      S.slash[s].t += dt;
      if (S.slash[s].t > 0.22) S.slash.splice(s, 1);
    }

    /* 星门 */
    var alive = S.waves.filter(function (w) { return !w.dead; }).length;
    if (alive === 0 && !S.gateOpen && P.alive) {
      S.gateOpen = true;
      S.gateT = 0;
      showBanner(S.stage === STAGES.length - 1 ? '玄阙王庭已开' : '星门已开');
    }
    if (S.gateOpen && P.alive) {
      S.gateT += dt;
      var gx = VW / 2;
      if (S.gateT > 0.8 && Math.abs(P.x - gx) < 34) nextStage();
    }

    $('#hudTime').textContent = fmt(S.elapsed);
  }

  function updateWaves(dt) {
    for (var i = S.waves.length - 1; i >= 0; i--) {
      var e = S.waves[i];
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);
      e.cd = Math.max(0, e.cd - dt);
      if (e.dead) { S.waves.splice(i, 1); continue; }

      var dx = P.x - e.x;
      var range = e.boss ? 128 : 58;
      if (Math.abs(dx) > range) {
        e.face = dx > 0 ? 1 : -1;
        e.x += e.face * e.sp * dt;
      } else if (!e.boss) {
        if (e.cd <= 0 && Math.abs(P.y - e.y) < 60) {
          e.cd = 1.6;
          hurtPlayer(1);
        }
        e.x += Math.sign(dx) * 8 * dt;
      }

      /* 首领攻击 */
      if (e.boss) {
        if (e.cd <= 0) {
          e.cd = e.phase === 1 ? 2.2 : 1.5;
          var n = e.phase === 1 ? 1 : 3;
          for (var b = 0; b < n; b++) {
            var ang = Math.atan2((P.y - 56) - (e.y - 90), P.x - e.x) + (b - (n - 1) / 2) * 0.3;
            S.bullets.push({ x: e.x, y: e.y - 90, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230, r: 12, dmg: 1, life: 2.6, kind: 'enemy', color: '#E2563F', hostile: true });
          }
          beep(110, 0.18, 'sawtooth', 0.05);
        }
        if (e.phase === 1 && e.hp < e.maxHp * 0.5) { e.phase = 2; e.sp *= 1.35; showBanner('玄烬·二形'); }
      }
      e.x = Math.max(24, Math.min(VW - 24, e.x));
    }
  }

  function updateBullets(dt) {
    for (var i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      b.life -= dt;
      if (b.kind === 'wheel') {
        b.spin += dt * 20;
        b.age = (b.age || 0) + dt;
        if (b.age > 0.42 && !b.returned) { b.vx = -b.vx * 1.7; b.returned = true; }
        b.x += b.vx * dt;
      } else {
        b.x += b.vx * dt;
        b.y += (b.vy || 0) * dt;
      }
      if (b.life <= 0 || b.x < -40 || b.x > VW + 40 || b.y > GY + 20) { S.bullets.splice(i, 1); continue; }

      if (b.hostile) {
        if (P.alive && Math.abs(b.x - P.x) < 22 && Math.abs(b.y - (P.y - 56)) < 60) {
          hurtPlayer(1); S.bullets.splice(i, 1);
        }
      } else {
        for (var k = 0; k < S.waves.length; k++) {
          var e = S.waves[k];
          if (e.dead) continue;
          if (Math.abs(b.x - e.x) < e.hw + b.r && Math.abs(b.y - (e.y - (e.boss ? 90 : 50))) < 70) {
            damage(e, b.dmg);
            if (b.kind !== 'wheel') { S.bullets.splice(i, 1); }
            break;
          }
        }
      }
    }
  }

  function nextStage() {
    if (S.gateOpen === 'done') return;
    S.gateOpen = 'done';
    var nx = S.stage + 1;
    if (nx >= STAGES.length) { win(); return; }
    if (nx % 2 === 0 && P.runes.length < RUNES.length) {
      openRune(function () { startStage(nx); });
    } else {
      startStage(nx);
    }
  }

  /* ── 符印 ─────────────────────────────────────────── */
  var runeCb = null;
  function openRune(cb) {
    runeCb = cb;
    S.mode = 'rune';
    var list = $('#runeList');
    var pool = RUNES.filter(function (r) { return P.runes.indexOf(r.id) < 0; });
    pool.sort(function () { return Math.random() - 0.5; });
    var pick = pool.slice(0, 3);
    list.innerHTML = '';
    pick.forEach(function (r) {
      var b = document.createElement('button');
      b.className = 'rune';
      b.innerHTML = '<i>' + r.icon + '</i><div><b>' + r.name + '</b><span>' + r.desc + '</span></div>';
      b.addEventListener('click', function () {
        r.apply();
        P.runes.push(r.id);
        S.mode = 'play';
        if (runeCb) runeCb();
      });
      list.appendChild(b);
    });
    view('rune');
  }

  /* ── 绘制 ─────────────────────────────────────────── */
  function draw() {
    if (S.mode === 'cover' || S.mode === 'over') return;
    var st = STAGES[Math.min(S.stage, STAGES.length - 1)];
    var bg = IMG[st.bg];
    ctx.save();
    if (S.shake > 0.4) ctx.translate((Math.random() - .5) * S.shake, (Math.random() - .5) * S.shake);

    /* 背景 cover */
    ctx.fillStyle = '#060a0b';
    ctx.fillRect(-20, -20, VW + 40, VH + 40);
    if (bg && bg.width) {
      var sc = Math.max(VW / bg.width, VH / bg.height);
      var bw = bg.width * sc, bh = bg.height * sc;
      ctx.drawImage(bg, (VW - bw) / 2, (VH - bh) / 2, bw, bh);
    }
    ctx.fillStyle = 'rgba(4,8,10,.42)';
    ctx.fillRect(0, 0, VW, VH);

    /* 地面 */
    ctx.fillStyle = 'rgba(8,16,16,.85)';
    ctx.fillRect(0, GY, VW, VH - GY);
    ctx.fillStyle = 'rgba(47,216,180,.55)';
    ctx.fillRect(0, GY, VW, 2);

    /* 星门 */
    if (S.gateOpen) {
      var gx = VW / 2;
      var g = ctx.createLinearGradient(gx, GY - 200, gx, GY);
      g.addColorStop(0, 'rgba(47,216,180,0)');
      g.addColorStop(1, 'rgba(47,216,180,.55)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - 26, GY - 200, 52, 200);
      ctx.strokeStyle = 'rgba(124,232,212,.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx - 26, GY - 200, 52, 200);
    }

    /* 敌人 */
    S.waves.forEach(function (e) {
      var img = IMG[e.img];
      if (!img || !img.width) return;
      var fw = e.boss ? BF : MF, fh = e.boss ? BH : MH;
      var fr = Math.floor(e.t * 12) % 16;
      var s = e.boss ? 1.25 : 0.78;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.scale(e.face, 1);
      if (e.flash > 0) { ctx.globalAlpha = 0.55; }
      ctx.drawImage(img, fr * fw, 0, fw, fh, -fw * s / 2, -fh * s, fw * s, fh * s);
      ctx.restore();
      if (e.flash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = e.flash * 4;
        ctx.fillStyle = '#fff';
        ctx.fillRect(e.x - 30, e.y - 90, 60, 80);
        ctx.restore();
      }
      /* 小血条 */
      if (!e.dead) {
        var w = e.boss ? 150 : 44;
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.fillRect(e.x - w / 2, e.y - (e.boss ? 250 : 120), w, 4);
        ctx.fillStyle = e.boss ? '#E2563F' : '#7CE8D4';
        ctx.fillRect(e.x - w / 2, e.y - (e.boss ? 250 : 120), w * Math.max(0, e.hp / e.maxHp), 4);
      }
    });

    /* 玩家 */
    drawHero();

    /* 弹 */
    S.bullets.forEach(function (b) {
      if (b.kind === 'wheel') {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.spin);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-b.r, 0); ctx.lineTo(b.r, 0); ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.globalAlpha = .9;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    });

    /* 斩击 */
    S.slash.forEach(function (s) {
      var k = 1 - s.t / 0.22;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.face, 1);
      ctx.globalAlpha = k * .85;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 6 * k + 1;
      ctx.beginPath();
      ctx.arc(0, 0, 46, -0.9, 0.9);
      ctx.stroke();
      ctx.restore();
    });

    /* 粒子 */
    S.parts.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    });
    ctx.globalAlpha = 1;

    /* 受伤红屏 */
    if (S.hurtFx > 0) {
      ctx.fillStyle = 'rgba(226,86,63,' + (S.hurtFx * 0.35) + ')';
      ctx.fillRect(0, 0, VW, VH);
    }

    ctx.restore();
  }

  function drawHero() {
    var set = P.anim === 'blade' ? IMG.blade : P.anim === 'run' ? IMG.run : P.anim === 'jump' ? IMG.jump
      : P.anim === 'dodge' ? IMG.dodge : P.anim === 'hurt' ? IMG.hurt : IMG.guard;
    if (!set || !set.width) return;
    var s = 1.0;
    ctx.save();
    if (P.inv > 0 && Math.floor(P.inv * 14) % 2 === 0) ctx.globalAlpha = 0.42;
    ctx.translate(P.x, P.y);
    ctx.scale(P.face * s, s);
    ctx.drawImage(set, P.frame * HF, 0, HF, HH, -HAX, -HAY, HF, HH);
    ctx.restore();
  }

  /* ── 顶栏血量 ─────────────────────────────────────── */
  function renderHearts() {
    var h = $('#hearts');
    var s = '';
    for (var i = 0; i < P.maxHp; i++) s += '<span class="heart' + (i < P.hp ? '' : ' off') + '"></span>';
    for (var j = 0; j < P.shield; j++) s += '<span class="shield"></span>';
    h.innerHTML = s;
  }

  function fmt(t) {
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  /* ── 主循环 ───────────────────────────────────────── */
  var last = 0;
  function loop(ts) {
    var dt = Math.min(0.033, (ts - last) / 1000 || 0);
    last = ts;
    if (S.mode === 'play') { update(dt); draw(); }
    requestAnimationFrame(loop);
  }

  /* ── 开始 / 结束 ──────────────────────────────────── */
  function resetRun() {
    P.hp = 3; P.maxHp = 3; P.shield = 0; P.runes = [];
    P.dmg = 1; P.atkSpd = 1; P.speed = 1; P.extra = 0; P.shieldPerStage = 0;
    P.dashCdBase = 1.1; P.weapon = 0; P.alive = true; P.inv = 0; P.hurtT = 0;
    S.elapsed = 0; S.stage = 0;
  }

  function startGame() {
    resetRun();
    S.mode = 'play';
    S.gateOpen = false;
    S.bullets.length = 0;
    S.waves.length = 0;
    view('play');
    fit();
    renderHearts();
    startStage(0);
  }

  function gameOver() {
    S.mode = 'over';
    $('#overKicker').textContent = '远征结束';
    $('#overTitle').textContent = '星灯熄灭';
    fillOver('第 ' + (S.stage + 1) + ' 境', false);
  }

  function win() {
    S.mode = 'over';
    $('#overKicker').textContent = '八境星灯复明';
    $('#overTitle').textContent = '玄阙同征';
    fillOver('第八境 · 通关', true);
  }

  function fillOver(stageTxt, cleared) {
    $('#overHero').textContent = '裴行舟 · 红笠主角';
    $('#overStage').textContent = stageTxt;
    $('#overTime').textContent = fmt(S.elapsed);
    $('#overRunes').textContent = P.runes.length
      ? P.runes.map(function (id) { return (RUNES.filter(function (r) { return r.id === id; })[0] || {}).name || id; }).join(' / ')
      : '无';
    view('over');
  }

  /* ── 结算图 ───────────────────────────────────────── */
  $('#btnShot').addEventListener('click', function () {
    var c = $('#shot'), g = c.getContext('2d');
    var W = c.width, H = c.height;
    g.fillStyle = '#070B0C'; g.fillRect(0, 0, W, H);
    var rg = g.createRadialGradient(W / 2, 200, 20, W / 2, 200, 640);
    rg.addColorStop(0, 'rgba(47,216,180,.22)'); rg.addColorStop(1, 'rgba(47,216,180,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(47,216,180,.07';
    g.strokeStyle = 'rgba(47,216,180,.07)';
    for (var x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (var y = 0; y < H; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

    g.strokeStyle = 'rgba(47,216,180,.55)'; g.lineWidth = 2;
    g.strokeRect(64, 84, 128, 42);
    g.fillStyle = '#7CE8D4';
    g.font = '600 20px "PingFang SC",sans-serif';
    g.fillText('AI 生成', 86, 112);

    g.fillStyle = '#E9F6F1';
    g.font = '900 96px "PingFang SC",sans-serif';
    g.fillText('星跃远征', 60, 280);

    g.fillStyle = '#7CE8D4';
    g.font = '400 26px "PingFang SC",sans-serif';
    g.fillText('裴行舟 · 红笠主角', 64, 336);

    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(64, 380, W - 128, 2);

    var rows = [
      ['抵达', $('#overStage').textContent],
      ['用时', $('#overTime').textContent],
      ['符印', $('#overRunes').textContent || '无']
    ];
    rows.forEach(function (r, i) {
      var yy = 460 + i * 78;
      g.fillStyle = '#5C7671';
      g.font = '400 20px "SF Mono",Menlo,monospace';
      g.fillText(r[0], 64, yy);
      g.fillStyle = '#E9F6F1';
      g.font = '600 28px "PingFang SC",sans-serif';
      g.fillText(r[1].slice(0, 18), 64, yy + 38);
    });

    g.fillStyle = '#FFB03A';
    g.font = '400 22px "PingFang SC",sans-serif';
    g.fillText('星跃远征 v5.2.17 · 兴趣卡版', 64, H - 84);

    var a = document.createElement('a');
    a.download = '星跃远征-战绩.png';
    a.href = c.toDataURL('image/png');
    a.click();
  });

  /* ── 绑定 ─────────────────────────────────────────── */
  $('#btnStart').addEventListener('click', function () {
    view('pick');
    buildPick();
  });

  function buildPick() {
    var grid = $('#pickGrid');
    if (grid.dataset.done) return;
    grid.dataset.done = '1';
    var heroes = [
      { n: '裴行舟', on: true },
      { n: '沈霄' }, { n: '陆照月' }, { n: '青翎' }, { n: '闻朔' }, { n: '怀岳' }
    ];
    heroes.forEach(function (h) {
      var b = document.createElement('button');
      b.className = 'pick-item' + (h.on ? ' on' : '');
      b.innerHTML = '<span style="opacity:' + (h.on ? 1 : .4) + '">' + h.n + '</span>' +
        (h.on ? '' : '<em>原版</em>');
      b.addEventListener('click', function () {
        if (!h.on) { window.open('https://le3334515-tech.github.io/starhop-expedition/classic/?v=5.2.17', '_blank'); }
      });
      grid.appendChild(b);
    });
    $('#pickDetail').innerHTML =
      '<p class="pd-name">裴行舟</p>' +
      '<p class="pd-title">红笠主角 · 原版角色</p>' +
      '<div class="pd-weapons"><b>星陨短刃</b><b>萤火法杖</b><b>回声飞轮</b></div>' +
      '<p class="pd-awaken">战斗中按 1 / 2 / 3 换兵器：短刃近身三连、法杖远射、飞轮往返。觉醒 · 星陨符阵。</p>';
  }

  $('#btnGo').addEventListener('click', startGame);
  $('#btnAgain').addEventListener('click', function () { view('cover'); });
  $('#btnQuit').addEventListener('click', function () {
    S.mode = 'cover';
    view('cover');
  });

  /* ── 启动 ─────────────────────────────────────────── */
  fit();
  load().then(function () {
    var st = new URLSearchParams(location.search).get('state');
    if (st === 'play') { startGame(); }
    else if (st === 'pick') { view('pick'); buildPick(); }
    else if (st === 'rune') { S.mode = 'play'; startGame(); setTimeout(function () { openRune(function () {}); }, 260); }
    else if (st === 'over') {
      resetRun(); P.runes = ['dmg', 'spd', 'sld']; S.elapsed = 137; S.stage = 7;
      $('#overKicker').textContent = '八境星灯复明';
      $('#overTitle').textContent = '玄阙同征';
      fillOver('第八境 · 通关', true);
    }
    requestAnimationFrame(loop);
  });
  window.addEventListener('resize', fit);

})();
