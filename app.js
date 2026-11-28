/* ═══════════════════════════════════════════
   연구일구 · 0919 Creative Lab — app
   static, zero build, Supabase realtime sync
   ═══════════════════════════════════════════ */
(function () {
  'use strict';

  var PASSCODE = '0919';

  var SUPA = {
    url: 'https://eijkcyfqleknhkyybrrl.supabase.co',
    key: 'sb_publishable_Ax5uXBajGxczQhemnCiVOw_qbLHCvIO',
    table: '/rest/v1/lab_items',
    pollMs: 10000
  };

  var KEY = {
    unlocked: 'co.unlocked',
    author: 'co.author',
    cache: 'co.cache.v2'
  };

  /* ── storage helpers ─────────────────────── */
  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  /* ── tiny dom helpers ────────────────────── */
  function text(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-on');
    window.clearTimeout(toast._t);
    toast._t = window.setTimeout(function () { el.classList.remove('is-on'); }, 3800);
  }

  /* ── date helpers (Korea time) ───────────── */
  var TRIP_START = Date.UTC(2026, 11, 18);
  var TRIP_END = Date.UTC(2026, 11, 21);

  function kstParts() {
    var fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short'
    });
    var parts = {};
    fmt.formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
    return parts;
  }
  function todayUTC() {
    var p = kstParts();
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day));
  }
  function daysToTrip() { return Math.round((TRIP_START - todayUTC()) / 86400000); }
  function ddayLabel() {
    var n = daysToTrip();
    if (n > 0) return 'D-' + n;
    if (n === 0) return 'D-DAY';
    if (n >= -3) return '여행 중';
    return '다녀옴';
  }
  function todayText() {
    var p = kstParts();
    var wd = { Sun: '일', Mon: '월', Tue: '화', Wed: '수', Thu: '목', Fri: '금', Sat: '토' }[p.weekday] || '';
    return Number(p.month) + '월 ' + Number(p.day) + '일 ' + wd + '요일';
  }
  function stamp(ts, withYear) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    var mm = String(d.getMonth() + 1);
    var dd = String(d.getDate());
    var hh = String(d.getHours()).padStart(2, '0');
    var mi = String(d.getMinutes()).padStart(2, '0');
    return mm + '.' + dd + ' ' + hh + ':' + mi;
  }

  /* ── lock screen ─────────────────────────── */
  var html = document.documentElement;
  var lockCard = document.getElementById('lockCard');
  var dots = Array.prototype.slice.call(document.querySelectorAll('#dots .dot'));
  var lockError = document.getElementById('lockError');
  var entered = '';
  var busy = false;

  function paintDots() {
    dots.forEach(function (d, i) { d.classList.toggle('is-on', i < entered.length); });
  }

  function unlock() {
    try { sessionStorage.setItem(KEY.unlocked, '1'); } catch (e) {}
    html.classList.add('is-unlocked');
    entered = '';
    busy = false;
    paintDots();
    lockError.classList.remove('is-on');
    startApp();
  }

  function fail() {
    lockError.textContent = '비밀번호가 맞지 않아요';
    lockError.classList.add('is-on');
    lockCard.classList.remove('is-shaking');
    void lockCard.offsetWidth;
    lockCard.classList.add('is-shaking');
    entered = '';
    paintDots();
    busy = false;
  }

  function submitCode() {
    if (entered.length < 4 || busy) return;
    busy = true;
    window.setTimeout(function () {
      if (entered === PASSCODE) {
        unlock();
      } else {
        fail();
      }
    }, 140);
  }

  function press(key) {
    if (busy) return;
    if (key === 'clear') { entered = ''; paintDots(); return; }
    if (key === 'back') { entered = entered.slice(0, -1); paintDots(); return; }
    if (!/^\d$/.test(key)) return;
    if (entered.length >= 4) return;
    entered += key;
    paintDots();
    if (lockError.classList.contains('is-on')) lockError.classList.remove('is-on');
    if (entered.length === 4) submitCode();
  }

  document.getElementById('keypad').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-key]');
    if (btn) press(btn.getAttribute('data-key'));
  });

  document.addEventListener('keydown', function (e) {
    if (html.classList.contains('is-unlocked')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) { press(e.key); e.preventDefault(); }
    else if (e.key === 'Backspace') { press('back'); e.preventDefault(); }
    else if (e.key === 'Escape') { press('clear'); }
  });

  document.getElementById('lockBtn').addEventListener('click', function () {
    try { sessionStorage.removeItem(KEY.unlocked); } catch (e) {}
    html.classList.remove('is-unlocked');
    entered = '';
    busy = false;
    paintDots();
    stopPolling();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ═══════════════════════════════════════════
     INTERACTIVE 919 FACE
     eyes follow the pointer, a tap cycles
     normal → wink → heart → sparkle
     ═══════════════════════════════════════════ */

  var FACE_MARKUP =
    '<svg class="face" viewBox="11 14 78 76" role="button" tabindex="0" aria-label="919 표정 — 누르면 표정이 바뀌어요">' +
      '<title>919 · 눌러서 표정 바꾸기</title>' +
      '<g class="face__ink" fill="none" stroke="currentColor" stroke-width="6.3" stroke-linecap="round">' +
        '<circle class="face__ring face__ring--l" cx="30" cy="36" r="15.2"/>' +
        '<path class="face__tail face__tail--l" d="M24 49.2C22.7 56.4 21.4 62.4 20.2 67.6"/>' +
        '<circle class="face__ring face__ring--r" cx="70" cy="36" r="15.2"/>' +
        '<path class="face__tail face__tail--r" d="M76 49.2C77.3 56.4 78.6 62.4 79.8 67.6"/>' +
        '<path class="face__one" d="M45.6 27.2 51.4 22.8 51.4 67.4"/>' +
        '<path class="face__smile" d="M35.6 77.4C41.4 84.6 58.6 84.6 64.4 77.4"/>' +
      '</g>' +
      '<g class="face__pupils" fill="currentColor">' +
        '<circle class="p1" cx="30" cy="37.4" r="4.9"/>' +
        '<circle class="p2" cx="70" cy="37.4" r="4.9"/>' +
        '<g class="face__glint" fill="#FFFFFF">' +
          '<circle cx="28.5" cy="35.5" r="1.6"/>' +
          '<circle cx="68.5" cy="35.5" r="1.6"/>' +
        '</g>' +
      '</g>' +
      '<g class="face__wink" fill="none" stroke="currentColor" stroke-width="5.6" stroke-linecap="round">' +
        '<path d="M21.8 39.6C25.9 33.4 34.1 33.4 38.2 39.6"/>' +
      '</g>' +
      '<g class="face__hearts" fill="#B96B54">' +
        '<path transform="translate(30 35.6) scale(.78)" d="M0 6.2C-6 1.8 -8.6 -2 -8.6 -5.6C-8.6 -8.8 -6.3 -10.4 -3.8 -10.4C-1.7 -10.4 -0.2 -9 -0.1 -7.3C0 -9 1.5 -10.4 3.8 -10.4C6.3 -10.4 8.6 -8.8 8.6 -5.6C8.6 -2 6 1.8 0 6.2Z"/>' +
        '<path transform="translate(70 35.6) scale(.78)" d="M0 6.2C-6 1.8 -8.6 -2 -8.6 -5.6C-8.6 -8.8 -6.3 -10.4 -3.8 -10.4C-1.7 -10.4 -0.2 -9 -0.1 -7.3C0 -9 1.5 -10.4 3.8 -10.4C6.3 -10.4 8.6 -8.8 8.6 -5.6C8.6 -2 6 1.8 0 6.2Z"/>' +
      '</g>' +
      '<g class="face__sparkle" fill="#B08058">' +
        '<path class="s1" transform="translate(17.5 20.5) scale(.72)" d="M0 -6.4C.9 -1.6 1.6 -.9 6.4 0C1.6 .9 .9 1.6 0 6.4C-.9 1.6 -1.6 .9 -6.4 0C-1.6 -.9 -.9 -1.6 0 -6.4Z"/>' +
        '<path class="s2" transform="translate(82.5 20.5) scale(.72)" d="M0 -6.4C.9 -1.6 1.6 -.9 6.4 0C1.6 .9 .9 1.6 0 6.4C-.9 1.6 -1.6 .9 -6.4 0C-1.6 -.9 -.9 -1.6 0 -6.4Z"/>' +
        '<path class="s3" transform="translate(50 18.5) scale(.52)" d="M0 -6.4C.9 -1.6 1.6 -.9 6.4 0C1.6 .9 .9 1.6 0 6.4C-.9 1.6 -1.6 .9 -6.4 0C-1.6 -.9 -.9 -1.6 0 -6.4Z"/>' +
      '</g>' +
    '</svg>';

  var EXPRESSIONS = ['normal', 'wink', 'heart', 'sparkle'];
  var expression = 0;
  var faces = [];

  function paintFace(pop) {
    var name = EXPRESSIONS[expression];
    faces.forEach(function (svg) {
      svg.classList.toggle('face--wink', name === 'wink');
      svg.classList.toggle('face--heart', name === 'heart');
      svg.classList.toggle('face--sparkle', name === 'sparkle');
      if (pop) {
        svg.classList.remove('is-pop');
        void svg.getBoundingClientRect();
        svg.classList.add('is-pop');
      }
    });
  }

  function nextExpression() {
    expression = (expression + 1) % EXPRESSIONS.length;
    paintFace(true);
  }

  function setupFaces() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-face]'), function (slot) {
      slot.innerHTML = FACE_MARKUP;
    });
    faces = Array.prototype.slice.call(document.querySelectorAll('.face'));
    faces.forEach(function (svg) {
      svg.addEventListener('click', nextExpression);
      svg.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          nextExpression();
        }
      });
    });
  }

  var pointer = null;
  var eyeRaf = null;

  function moveEyes(px, py) {
    faces.forEach(function (svg) {
      var r = svg.getBoundingClientRect();
      if (!r.width) return;
      var dx = (px - (r.left + r.width / 2)) / Math.max(window.innerWidth * 0.45, 220);
      var dy = (py - (r.top + r.height / 2)) / Math.max(window.innerHeight * 0.45, 220);
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1) { dx /= d; dy /= d; }
      var group = svg.querySelector('.face__pupils');
      if (group) group.style.transform = 'translate(' + (dx * 3.6).toFixed(2) + 'px, ' + (dy * 3.2).toFixed(2) + 'px)';
    });
  }

  function onPointer(e) {
    var t = e.touches && e.touches[0] ? e.touches[0] : e;
    if (typeof t.clientX !== 'number') return;
    pointer = { x: t.clientX, y: t.clientY };
    if (eyeRaf) return;
    eyeRaf = window.requestAnimationFrame(function () {
      eyeRaf = null;
      if (pointer) moveEyes(pointer.x, pointer.y);
    });
  }

  if (window.PointerEvent) window.addEventListener('pointermove', onPointer, { passive: true });
  else window.addEventListener('mousemove', onPointer, { passive: true });
  window.addEventListener('touchmove', onPointer, { passive: true });
  window.addEventListener('touchend', function () {
    pointer = null;
    window.setTimeout(function () {
      faces.forEach(function (svg) {
        var group = svg.querySelector('.face__pupils');
        if (group) group.style.transform = '';
      });
    }, 500);
  }, { passive: true });

  /* ═══════════════════════════════════════════
     CELEBRATION — confetti + reaction toast
     ═══════════════════════════════════════════ */

  var reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var REACTIONS = [
    '오늘도 하나 일궜다! ✨',
    '오사카에 한 발 더! ✈️',
    '좋은 기록이에요 💡',
    '연구일구 레벨업! 🛠️',
    '둘이 같이 쌓는 중 💛',
    '이건 기억해 둘 만하다 🌿'
  ];
  var reactionIndex = 0;

  var confetti = (function () {
    var canvas = null, ctx = null, parts = [], raf = null;
    var COLORS = ['#E28E6E', '#E7B76C', '#9DB9A4', '#93B4D6', '#D3A0A6'];

    function size() {
      if (!canvas || !ctx) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = window.innerWidth, h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function ensure() {
      if (canvas) return;
      canvas = document.createElement('canvas');
      canvas.className = 'confetti';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      ctx = canvas.getContext('2d');
      size();
      window.addEventListener('resize', size);
    }

    function step() {
      var w = window.innerWidth, h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.vy += p.gy;
        p.vx *= 0.988;
        p.vy *= 0.994;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life -= p.decay;
        if (p.life <= 0 || p.y > h + 28) { parts.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }
      if (parts.length) raf = window.requestAnimationFrame(step);
      else { raf = null; ctx.clearRect(0, 0, w, h); }
    }

    function burst(x, y) {
      if (reducedMotion) return;
      ensure();
      var n = 26 + Math.floor(Math.random() * 12);
      for (var i = 0; i < n; i++) {
        var angle = (-Math.PI / 2) + (Math.random() - 0.5) * 2.5;
        var speed = 2.2 + Math.random() * 4.6;
        parts.push({
          x: x, y: y,
          vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 1.3,
          vy: Math.sin(angle) * speed,
          gy: 0.13 + Math.random() * 0.07,
          w: 4 + Math.random() * 5,
          h: 5 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.36,
          color: COLORS[(Math.random() * COLORS.length) | 0],
          life: 1,
          decay: 0.009 + Math.random() * 0.011,
          round: Math.random() > 0.62
        });
      }
      if (!raf) raf = window.requestAnimationFrame(step);
    }

    return { burst: burst };
  })();

  function centerOf(el) {
    if (!el) return null;
    var r = el.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function cheer(el) {
    var pt = centerOf(el) || { x: window.innerWidth / 2, y: window.innerHeight * 0.62 };
    confetti.burst(pt.x, pt.y);
    var box = document.getElementById('reaction');
    if (!box) {
      box = document.createElement('div');
      box.id = 'reaction';
      box.className = 'reaction';
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    box.textContent = REACTIONS[reactionIndex % REACTIONS.length];
    reactionIndex += 1;
    box.classList.add('is-on');
    window.clearTimeout(cheer._t);
    cheer._t = window.setTimeout(function () { box.classList.remove('is-on'); }, 2400);
  }

  /* ── tabs ────────────────────────────────── */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));

  function goTo(name) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-view') === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.view'), function (v) {
      v.classList.toggle('is-active', v.id === 'view-' + name);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (html.classList.contains('is-unlocked')) refresh(true);
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () { goTo(t.getAttribute('data-view')); });
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-goto]'), function (el) {
    el.addEventListener('click', function () { goTo(el.getAttribute('data-goto')); });
  });

  /* ═══════════════════════════════════════════
     SYNC — Supabase lab_items
     rows: id · room · kind · category · title · done · author · created_at
     room    project | trip | date | memo
     kind    check | idea | memo
     category  체크 항목 키(p1..t6) · 아이디어 카테고리 · 메모는 ''
     ═══════════════════════════════════════════ */

  var state = {
    items: [],
    loaded: false,
    fetching: false,
    online: false,
    pending: 0   // optimistic writes in flight — polling skips while > 0
  };

  function api(query, opts) {
    opts = opts || {};
    var headers = {
      'apikey': SUPA.key,
      'Content-Type': 'application/json',
      'Prefer': opts.prefer || 'return=representation'
    };
    var init = { method: opts.method || 'GET', headers: headers };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
    return fetch(SUPA.url + SUPA.table + (query || ''), init).then(function (res) {
      return res.text().then(function (body) {
        if (!res.ok) {
          var err = new Error('HTTP ' + res.status);
          err.detail = body;
          throw err;
        }
        if (!body) return [];
        try { return JSON.parse(body); } catch (e) { return []; }
      });
    });
  }

  function norm(row) {
    return {
      id: row.id,
      room: row.room || '',
      kind: row.kind || '',
      category: row.category || '',
      title: row.title || '',
      done: !!row.done,
      author: String(row.author || '').toUpperCase(),
      at: row.created_at ? Date.parse(row.created_at) : (typeof row.at === 'number' ? row.at : Date.now())
    };
  }

  function setOnline(flag) {
    state.online = flag;
    var badge = document.getElementById('syncBadge');
    if (!badge) return;
    badge.classList.toggle('is-off', !flag);
    var label = badge.querySelector('.sync__label');
    if (label) label.textContent = flag ? '실시간 공유 중 · DK × JE' : '연결 끊김 · 마지막 상태';
  }

  function refresh(silent) {
    if (state.fetching || state.pending > 0) return Promise.resolve();
    state.fetching = true;
    return api('?select=*&order=created_at.desc')
      .then(function (rows) {
        state.items = rows.map(norm);
        state.loaded = true;
        setOnline(true);
        save(KEY.cache, state.items);
        renderAll(true);
        seedMoods();
      })
      .catch(function () {
        setOnline(false);
        if (!state.loaded) {
          var cached = load(KEY.cache, null);
          if (Array.isArray(cached) && cached.length) {
            state.items = cached.map(norm);
            state.loaded = true;
            renderAll(true);
          }
        }
        if (!silent) toast('연결이 잠시 흔들렸어요 — 마지막으로 받은 상태를 보여드려요');
      })
      .then(function () { state.fetching = false; });
  }

  var pollTimer = null;
  function startPolling() {
    stopPolling();
    pollTimer = window.setInterval(function () {
      if (document.hidden) return;
      if (state.pending > 0) return;
      refresh(true);
    }, SUPA.pollMs);
  }
  function stopPolling() {
    if (pollTimer) { window.clearInterval(pollTimer); pollTimer = null; }
  }

  document.addEventListener('visibilitychange', function () {
    if (!html.classList.contains('is-unlocked')) return;
    if (!document.hidden && state.pending === 0) refresh(true);
  });

  /* ── author (DK / JE) ────────────────────── */
  var AUTHORS = ['DK', 'JE'];
  var currentAuthor = (function () {
    var saved = load(KEY.author, null);
    return AUTHORS.indexOf(saved) >= 0 ? saved : 'DK';
  })();

  function paintAuthor() {
    Array.prototype.forEach.call(document.querySelectorAll('#authorToggle .author__btn'), function (btn) {
      var on = btn.getAttribute('data-author') === currentAuthor;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderMoods();
  }

  function setAuthor(name) {
    if (AUTHORS.indexOf(name) < 0) return;
    currentAuthor = name;
    save(KEY.author, currentAuthor);
    paintAuthor();
  }

  Array.prototype.forEach.call(document.querySelectorAll('#authorToggle .author__btn'), function (btn) {
    btn.addEventListener('click', function () { setAuthor(btn.getAttribute('data-author')); });
  });

  /* ════════════════════════════════════════
     TODAY'S MOOD — DK × JE
     stored as lab_items rows:
     room='status' · kind='mood' · category='DK'|'JE' · title=<mood>
     ════════════════════════════════════════ */

  var MOODS = [
    '열일 중 💻', '보고 싶음 💛', '배고픔 🍜', '여행 설렘 ✈️', '산책 중 🌿', '휴식 중 ☕',
    '누워있는중 🛌', '배부름 🐷', '운동중 🏃🏻'
  ];
  var MOOD_SEED = { DK: '열일 중 💻', JE: '여행 설렘 ✈️' };
  var moodSeeded = {};
  var moodBusy = {};   // author → first seed write in flight
  var moodWish = {};   // author → value picked while that write was in flight

  function moodRow(author) {
    var found = null;
    for (var i = 0; i < state.items.length; i++) {
      var r = state.items[i];
      if (r.room === 'status' && r.kind === 'mood' && r.category === author) {
        if (!found || (r.at || 0) > (found.at || 0)) found = r;
      }
    }
    return found;
  }

  function moodValue(author) {
    if (moodWish[author]) return moodWish[author];
    var row = moodRow(author);
    return row ? row.title : MOOD_SEED[author];
  }

  function moodSplit(value) {
    var s = String(value || '');
    var m = s.match(/^(.*\S)\s+(\S+)$/);
    return m ? { label: m[1], emoji: m[2] } : { label: s, emoji: '' };
  }

  function renderMoods() {
    AUTHORS.forEach(function (author) {
      var btn = document.querySelector('[data-mood-author="' + author + '"]');
      if (!btn) return;
      var bits = moodSplit(moodValue(author));
      var emoji = btn.querySelector('.moodperson__emoji');
      var label = btn.querySelector('.moodperson__label');
      if (emoji) emoji.textContent = bits.emoji;
      if (label) label.textContent = bits.label;
      var on = author === currentAuthor;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var who = document.getElementById('moodWho');
    if (who) who.textContent = currentAuthor;
    var mine = moodValue(currentAuthor);
    Array.prototype.forEach.call(document.querySelectorAll('#moodChips .moodchip'), function (chip) {
      chip.classList.toggle('is-on', chip.getAttribute('data-mood') === mine);
    });
    renderCharaMoods();
  }

  function bumpMood(author) {
    var el = document.querySelector('[data-mood-author="' + author + '"]');
    if (!el) return;
    el.classList.remove('is-bumped');
    void el.offsetWidth;
    el.classList.add('is-bumped');
  }

  function setMood(author, value) {
    if (AUTHORS.indexOf(author) < 0 || !value) return;
    if (moodValue(author) === value) { renderMoods(); return; }
    bumpMood(author);

    if (moodBusy[author]) {
      moodWish[author] = value;
      renderMoods();
      return;
    }

    var row = moodRow(author);
    if (row && String(row.id).indexOf('tmp-') === 0) {
      moodWish[author] = value;
      renderMoods();
      return;
    }

    var prev = row ? row.title : null;
    var temp = null;

    if (row) row.title = value;
    else {
      temp = {
        id: 'tmp-' + Date.now(), room: 'status', kind: 'mood', category: author,
        title: value, done: false, author: author, at: Date.now()
      };
      state.items.push(temp);
    }
    renderMoods();

    moodBusy[author] = true;
    state.pending += 1;
    var request;
    if (row) {
      request = api('?id=eq.' + encodeURIComponent(row.id), { method: 'PATCH', body: { title: value } })
        .then(function (rows) {
          if (rows && rows[0]) {
            var idx = state.items.indexOf(row);
            if (idx >= 0) state.items[idx] = norm(rows[0]);
          }
        })
        .catch(function () {
          row.title = prev;
          renderMoods();
          toast('기분을 저장하지 못했어요 — 잠시 뒤 다시 시도해 주세요');
        });
    } else {
      request = api('', {
        method: 'POST',
        body: { room: 'status', kind: 'mood', category: author, title: value, done: false, author: author }
      })
        .then(function (rows) {
          var idx = temp ? state.items.indexOf(temp) : -1;
          if (rows && rows[0]) {
            if (idx >= 0) state.items[idx] = norm(rows[0]);
            else state.items.push(norm(rows[0]));
          }
        })
        .catch(function () {
          if (temp) state.items = state.items.filter(function (r) { return r !== temp; });
          renderMoods();
          toast('기분을 저장하지 못했어요 — 잠시 뒤 다시 시도해 주세요');
        });
    }

    request.then(function () {
      moodBusy[author] = false;
      state.pending -= 1;
      save(KEY.cache, state.items);
      if (moodWish[author]) {
        var wish = moodWish[author];
        delete moodWish[author];
        setMood(author, wish);
      } else {
        renderMoods();
      }
    });
  }

  function seedMoods() {
    if (!state.loaded) return;
    AUTHORS.forEach(function (author) {
      if (moodSeeded[author]) return;
      if (moodRow(author)) { moodSeeded[author] = true; return; }
      moodSeeded[author] = true;
      moodBusy[author] = true;
      var value = MOOD_SEED[author];
      state.pending += 1;
      api('', {
        method: 'POST',
        body: { room: 'status', kind: 'mood', category: author, title: value, done: false, author: author }
      })
        .then(function (rows) {
          if (rows && rows[0]) state.items.push(norm(rows[0]));
        })
        .catch(function () {
          moodSeeded[author] = false;
          delete moodWish[author];
        })
        .then(function () {
          moodBusy[author] = false;
          state.pending -= 1;
          save(KEY.cache, state.items);
          if (moodWish[author]) {
            var wish = moodWish[author];
            delete moodWish[author];
            setMood(author, wish);
          } else {
            renderMoods();
          }
        });
    });
  }

  function buildMoodChips() {
    var box = document.getElementById('moodChips');
    if (!box) return;
    box.textContent = '';
    MOODS.forEach(function (mood) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'moodchip';
      chip.setAttribute('data-mood', mood);
      chip.textContent = mood;
      chip.addEventListener('click', function () { setMood(currentAuthor, mood); });
      box.appendChild(chip);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-mood-author]'), function (btn) {
    btn.addEventListener('click', function () {
      setAuthor(btn.getAttribute('data-mood-author'));
    });
  });

  /* ── checklists ──────────────────────────── */
  var CHECK_ROOMS = {
    project: ['p1', 'p2', 'p3'],
    trip: ['t1', 't2', 't3', 't4', 't5', 't6']
  };
  var CHECK_DEFAULTS = {
    project: { p1: true, p2: false, p3: false },
    trip: { t1: true, t2: false, t3: false, t4: false, t5: false, t6: false }
  };

  function checkRow(room, key) {
    for (var i = 0; i < state.items.length; i++) {
      var r = state.items[i];
      if (r.room === room && r.kind === 'check' && r.category === key) return r;
    }
    return null;
  }
  function checkDone(room, key) {
    var r = checkRow(room, key);
    return r ? r.done : !!CHECK_DEFAULTS[room][key];
  }
  function checkCount(room) {
    var keys = CHECK_ROOMS[room], done = 0, missing = false;
    keys.forEach(function (k) {
      if (!checkRow(room, k)) missing = true;
      if (checkDone(room, k)) done += 1;
    });
    return { done: done, total: keys.length, missing: missing };
  }

  function renderChecklists() {
    Object.keys(CHECK_ROOMS).forEach(function (room) {
      var list = document.querySelector('.check[data-check="' + room + '"]');
      if (!list) return;
      var items = list.querySelectorAll('.check__item');
      var done = 0;
      Array.prototype.forEach.call(items, function (li) {
        var id = li.getAttribute('data-id');
        var on = checkDone(room, id);
        li.classList.toggle('is-done', on);
        li.querySelector('.check__box').setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) done += 1;
      });
      var label = done + ' / ' + items.length;
      if (room === 'project') {
        text('projProgress', label);
        text('statProject', label);
      } else {
        text('tripProgress', label);
        text('statTrip', label);
      }
    });
  }

  function checkTitle(li) {
    var el = li.querySelector('.check__label') || li.querySelector('.check__text');
    return el ? el.textContent.trim() : '';
  }

  function toggleCheck(room, key, li) {
    var row = checkRow(room, key);
    var next = !checkDone(room, key);
    var prev = row ? row.done : null;
    var wasLoaded = state.loaded;

    if (row) {
      row.done = next;
    } else {
      state.items.push({
        id: 'tmp-' + Date.now(), room: room, kind: 'check', category: key,
        title: checkTitle(li), done: next, author: currentAuthor, at: Date.now()
      });
    }
    renderChecklists();
    renderPins();
    if (next) cheer(li.querySelector('.check__box'));

    state.pending += 1;
    var request;
    if (row) {
      request = api('?id=eq.' + encodeURIComponent(row.id), { method: 'PATCH', body: { done: next } })
        .then(function (rows) {
          if (rows && rows[0]) {
            var fresh = norm(rows[0]);
            var idx = state.items.indexOf(row);
            if (idx >= 0) state.items[idx] = fresh;
          }
        });
    } else {
      request = api('', {
        method: 'POST',
        body: { room: room, kind: 'check', category: key, title: checkTitle(li), done: next, author: currentAuthor }
      }).then(function (rows) {
        var tmp = null;
        for (var i = 0; i < state.items.length; i++) {
          if (state.items[i].room === room && state.items[i].kind === 'check' && state.items[i].category === key) {
            tmp = state.items[i];
            break;
          }
        }
        if (tmp && rows && rows[0]) state.items[state.items.indexOf(tmp)] = norm(rows[0]);
      });
    }

    request.catch(function () {
      if (row) row.done = prev;
      else {
        state.items = state.items.filter(function (r) {
          return !(r.room === room && r.kind === 'check' && r.category === key && String(r.id).indexOf('tmp-') === 0);
        });
      }
      renderAll();
      toast('체크를 저장하지 못했어요 — 잠시 뒤 다시 시도해 주세요');
    }).then(function () {
      state.pending -= 1;
      save(KEY.cache, state.items);
      if (!wasLoaded) refresh(true);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.check'), function (list) {
    var room = list.getAttribute('data-check');
    list.addEventListener('click', function (e) {
      var box = e.target.closest('.check__box');
      if (!box) return;
      var li = box.closest('.check__item');
      toggleCheck(room, li.getAttribute('data-id'), li);
    });
  });

  /* ── date ideas ──────────────────────────── */
  var activeCat = 'all';
  var ideaList = document.getElementById('dateList');
  var ideaEmpty = document.getElementById('dateEmpty');
  var lastIdeaSig = null;

  function ideaRows() {
    return state.items.filter(function (r) { return r.room === 'date' && r.kind === 'idea'; });
  }
  function noteRows() {
    return state.items.filter(function (r) { return r.room === 'memo' && r.kind === 'memo'; });
  }
  function signature(list) {
    return list.map(function (r) {
      return [r.id, r.done ? 1 : 0, r.category, r.author, r.title].join('~');
    }).join('|');
  }

  function authorChip(author) {
    var who = document.createElement('span');
    var a = (author || 'DK').toUpperCase();
    who.className = 'who ' + (a === 'JE' ? 'who--je' : 'who--dk');
    who.textContent = a;
    who.title = a === 'JE' ? '지은 님이 남김' : '도경 님이 남김';
    return who;
  }

  function renderIdeas(force) {
    var all = ideaRows();
    var shown = all.filter(function (d) { return activeCat === 'all' || d.category === activeCat; });
    var sig = signature(shown) + '#' + activeCat + (state.loaded ? '#1' : '#0');
    if (!force && sig === lastIdeaSig) {
      text('dateCount', state.loaded ? all.length + '개' : '—');
      text('statDate', state.loaded ? String(all.length) : '—');
      return;
    }
    lastIdeaSig = sig;

    ideaList.textContent = '';
    shown.forEach(function (idea) {
      var li = document.createElement('li');
      li.className = 'idea' + (idea.done ? ' is-done' : '');
      li.setAttribute('data-id', idea.id);

      var box = document.createElement('button');
      box.type = 'button';
      box.className = 'idea__box';
      box.setAttribute('aria-pressed', idea.done ? 'true' : 'false');
      box.setAttribute('aria-label', idea.done ? '완료 취소' : '완료 표시');
      box.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.4l3.2 3.2L15 6.6"/></svg>';
      box.addEventListener('click', function () { toggleIdea(idea); });

      var body = document.createElement('span');
      body.className = 'idea__body';

      var line = document.createElement('span');
      line.className = 'idea__line';

      var txt = document.createElement('span');
      txt.className = 'idea__text';
      txt.textContent = idea.title;

      var tag = document.createElement('span');
      tag.className = 'idea__tag';
      tag.textContent = idea.category || '기타';

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'idea__del';
      del.setAttribute('aria-label', '삭제');
      del.textContent = '×';
      del.addEventListener('click', function () { removeItem(idea, '아이디어'); });

      line.appendChild(txt);
      body.appendChild(line);
      if (idea.author) body.appendChild(authorChip(idea.author));

      li.appendChild(box);
      li.appendChild(body);
      li.appendChild(tag);
      li.appendChild(del);
      ideaList.appendChild(li);
    });

    ideaEmpty.hidden = !state.loaded || shown.length !== 0;
    text('dateCount', state.loaded ? all.length + '개' : '—');
    text('statDate', state.loaded ? String(all.length) : '—');
  }

  function findIndexById(id) {
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].id === id) return i;
    }
    return -1;
  }

  function toggleIdea(idea) {
    var idx = findIndexById(idea.id);
    if (idx < 0) return;
    var row = state.items[idx];
    var prev = row.done;
    row.done = !prev;
    renderIdeas(true);
    renderPins();

    state.pending += 1;
    api('?id=eq.' + encodeURIComponent(row.id), { method: 'PATCH', body: { done: row.done } })
      .catch(function () {
        row.done = prev;
        renderIdeas(true);
        renderPins();
        toast('완료 표시를 저장하지 못했어요');
      })
      .then(function () {
        state.pending -= 1;
        save(KEY.cache, state.items);
      });
  }

  function removeItem(item, label) {
    var idx = findIndexById(item.id);
    if (idx < 0) return;
    var removed = state.items[idx];
    state.items.splice(idx, 1);
    renderIdeas(true);
    renderNotes(true);
    renderPins();

    state.pending += 1;
    api('?id=eq.' + encodeURIComponent(removed.id), { method: 'DELETE', prefer: 'return=minimal' })
      .catch(function () {
        state.items.splice(Math.min(idx, state.items.length), 0, removed);
        renderIdeas(true);
        renderNotes(true);
        renderPins();
        toast(label + '를 지우지 못했어요 — 잠시 뒤 다시 시도해 주세요');
      })
      .then(function () {
        state.pending -= 1;
        save(KEY.cache, state.items);
      });
  }

  document.getElementById('dateChips').addEventListener('click', function (e) {
    var chip = e.target.closest('.chip');
    if (!chip) return;
    activeCat = chip.getAttribute('data-cat');
    Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (c) {
      c.classList.toggle('is-active', c === chip);
    });
    renderIdeas(true);
  });

  document.getElementById('dateForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var input = document.getElementById('dateTitle');
    var title = input.value.trim();
    if (!title) { input.focus(); return; }
    var cat = document.getElementById('dateCat').value;
    var temp = {
      id: 'tmp-' + Date.now(), room: 'date', kind: 'idea', category: cat,
      title: title, done: false, author: currentAuthor, at: Date.now()
    };
    state.items.unshift(temp);
    input.value = '';
    renderIdeas(true);
    renderPins();
    cheer(form.querySelector('.primary-btn'));
    input.focus();

    state.pending += 1;
    api('', {
      method: 'POST',
      body: { room: 'date', kind: 'idea', category: cat, title: title, done: false, author: currentAuthor }
    }).then(function (rows) {
      var idx = findIndexById(temp.id);
      if (idx < 0) return;
      if (rows && rows[0]) state.items[idx] = norm(rows[0]);
      else state.items.splice(idx, 1);
      renderIdeas(true);
      renderPins();
    }).catch(function () {
      var idx = findIndexById(temp.id);
      if (idx >= 0) state.items.splice(idx, 1);
      renderIdeas(true);
      renderPins();
      if (!input.value) input.value = title;
      toast('아이디어를 저장하지 못했어요 — 다시 추가해 주세요');
    }).then(function () {
      state.pending -= 1;
      save(KEY.cache, state.items);
    });
  });

  /* ── memos ───────────────────────────────── */
  var noteList = document.getElementById('noteList');
  var memoEmpty = document.getElementById('memoEmpty');
  var lastNoteSig = null;

  var MEMO_CATS = {
    note: {
      label: '💬 일상 메모',
      ph: '예) 목업 도착하면 사진 남기기',
      empty: '이 카테고리엔 아직 일상 메모가 없어요. 첫 메모를 남겨보세요.'
    },
    feature: {
      label: '🛠️ 기능 요청',
      ph: '예) 오피스 맵에 BGM 버튼 추가해 줘',
      empty: '아직 기능 요청이 없어요. 피클에게 시킬 일을 적어보세요.'
    }
  };
  var activeMemoCat = 'note';   // 메모 탭은 항상 일상 메모에서 시작

  function noteCat(row) {
    return row && String(row.category || '').toLowerCase() === 'feature' ? 'feature' : 'note';
  }

  function paintMemoCats(all) {
    var rows = all || noteRows();
    var counts = { note: 0, feature: 0 };
    rows.forEach(function (n) { counts[noteCat(n)] += 1; });
    Array.prototype.forEach.call(document.querySelectorAll('#memoCats .memocat'), function (btn) {
      var key = btn.getAttribute('data-memocat');
      var on = key === activeMemoCat;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      var c = btn.querySelector('.memocat__count');
      if (c) c.textContent = String(counts[key] || 0);
    });
    if (memoText) memoText.placeholder = MEMO_CATS[activeMemoCat].ph;
    var submitBtn = document.getElementById('memoSubmit');
    if (submitBtn) submitBtn.textContent = activeMemoCat === 'feature' ? '요청 추가' : '메모 추가';
  }

  function renderNotes(force) {
    var all = noteRows();
    var shown = all.filter(function (n) { return noteCat(n) === activeMemoCat; });
    var sig = signature(all) + '#' + activeMemoCat + (state.loaded ? '#1' : '#0');
    if (!force && sig === lastNoteSig) return;
    lastNoteSig = sig;

    noteList.textContent = '';
    shown.forEach(function (note) {
      var card = document.createElement('article');
      card.className = 'note';
      card.setAttribute('data-id', note.id);

      var body = document.createElement('p');
      body.className = 'note__text';
      body.textContent = note.title;

      var foot = document.createElement('div');
      foot.className = 'note__foot';

      var meta = document.createElement('span');
      meta.className = 'note__meta';
      if (note.author) meta.appendChild(authorChip(note.author));

      var time = document.createElement('span');
      time.className = 'note__time';
      time.textContent = note.at ? stamp(note.at) : '방금';
      meta.appendChild(time);

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'note__del';
      del.textContent = '삭제';
      del.addEventListener('click', function () { removeItem(note, '메모'); });

      foot.appendChild(meta);
      foot.appendChild(del);
      card.appendChild(body);
      card.appendChild(foot);
      noteList.appendChild(card);
    });
    memoEmpty.textContent = MEMO_CATS[activeMemoCat].empty;
    memoEmpty.hidden = !state.loaded || shown.length !== 0;
    paintMemoCats(all);
  }

  var memoText = document.getElementById('memoText');
  var memoCount = document.getElementById('memoCount');
  memoText.addEventListener('input', function () {
    memoCount.textContent = memoText.value.length + ' / 500';
  });

  Array.prototype.forEach.call(document.querySelectorAll('#memoCats .memocat'), function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-memocat');
      if (!MEMO_CATS[key] || key === activeMemoCat) return;
      activeMemoCat = key;
      renderNotes(true);
    });
  });

  document.getElementById('memoForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var v = memoText.value.trim();
    if (!v) { memoText.focus(); return; }
    var temp = {
      id: 'tmp-' + Date.now(), room: 'memo', kind: 'memo', category: activeMemoCat,
      title: v, done: false, author: currentAuthor, at: Date.now()
    };
    state.items.unshift(temp);
    memoText.value = '';
    memoCount.textContent = '0 / 500';
    renderNotes(true);
    renderPins();
    cheer(form.querySelector('.primary-btn'));
    memoText.focus();

    state.pending += 1;
    api('', {
      method: 'POST',
      body: { room: 'memo', kind: 'memo', category: activeMemoCat, title: v, done: false, author: currentAuthor }
    }).then(function (rows) {
      var idx = findIndexById(temp.id);
      if (idx < 0) return;
      if (rows && rows[0]) state.items[idx] = norm(rows[0]);
      else state.items.splice(idx, 1);
      renderNotes(true);
      renderPins();
    }).catch(function () {
      var idx = findIndexById(temp.id);
      if (idx >= 0) state.items.splice(idx, 1);
      renderNotes(true);
      renderPins();
      if (!memoText.value) memoText.value = v;
      memoCount.textContent = memoText.value.length + ' / 500';
      toast('메모를 저장하지 못했어요 — 다시 남겨 주세요');
    }).then(function () {
      state.pending -= 1;
      save(KEY.cache, state.items);
    });
  });

  /* ── office map pins ─────────────────────── */
  var PIN_INFO = {
    project: { tag: '호섭이 프로젝트실' },
    trip: { tag: '오사카 여행실' },
    date: { tag: '데이트 라운지' },
    memo: { tag: '메모 보드' }
  };
  var activePin = 'project';

  function pinCopy(key) {
    if (key === 'project') {
      var p = checkCount('project');
      var body;
      if (!checkDone('project', 'p2') && !checkDone('project', 'p3')) {
        body = '출력용 시안은 전달됐고, 인쇄처 실물 목업 확인과 원물 표기 확정이 남아 있어요.';
      } else if (p.done === p.total) {
        body = '시안·목업·원물 표기까지 모두 확인 완료. 이제 양산 일정만 남았어요.';
      } else {
        body = '한 걸음씩 정리 중이에요. 남은 항목은 아래 체크리스트에서 볼 수 있어요.';
      }
      return { meta: '체크 ' + p.done + ' / ' + p.total + ' 완료', body: body };
    }
    if (key === 'trip') {
      var t = checkCount('trip');
      var when = ddayLabel();
      var head = when === 'D-DAY' ? 'D-DAY · ' : when + ' · ';
      return {
        meta: '준비 ' + t.done + ' / ' + t.total + ' 완료',
        body: head + '12.18 15:05 인천 출발 · 호텔 니코 3박 · 마지막 날 교토 데이트립.'
      };
    }
    if (key === 'date') {
      var list = ideaRows();
      var left = list.filter(function (d) { return !d.done; }).length;
      return {
        meta: '아이디어 ' + list.length + '개',
        body: left === list.length
          ? '등산·러닝, 카페·맛집, 전시·야경. 아직 하나도 지우지 않았어요 — 이번 주에 하나 골라볼까요?'
          : '아직 ' + left + '개 남았어요. 지워간 만큼 우리 기록이 쌓입니다.'
      };
    }
    var notes = noteRows();
    var last = notes[0];
    return {
      meta: '메모 ' + notes.length + '개',
      body: last
        ? '마지막 기록 ' + stamp(last.at) + ' · ' + last.title.slice(0, 60) + (last.title.length > 60 ? '…' : '')
        : '아직 메모가 없어요. 떠오르는 걸 바로 적어두는 자리입니다.'
    };
  }

  function renderPins() {
    Array.prototype.forEach.call(document.querySelectorAll('.pin'), function (pin) {
      pin.classList.toggle('is-active', pin.getAttribute('data-pin') === activePin);
    });
    var info = pinCopy(activePin);
    text('pinTag', PIN_INFO[activePin].tag);
    text('pinMeta', info.meta);
    text('pinBody', info.body);
  }

  Array.prototype.forEach.call(document.querySelectorAll('.pin'), function (pin) {
    pin.addEventListener('click', function () {
      activePin = pin.getAttribute('data-pin');
      renderPins();
    });
  });

  document.getElementById('pinGo').addEventListener('click', function () { goTo(activePin); });

  /* ════════════════════════════════════════
     OFFICE MAP — roaming characters (DK · JE)
     Walk the floor between the 4 rooms with their live mood in a bubble
     ════════════════════════════════════════ */

  var FLOOR = {
    desk:    { x: 34.5, y: 42.5 },  // 프로젝트실 · 책상 앞
    project: { x: 46.5, y: 33 },
    hub:     { x: 47.8, y: 46 },    // DK가 머무는 중간 통로
    triprug: { x: 52.5, y: 44 },    // 여행실 · 회의 테이블 왼쪽
    trip:    { x: 62,   y: 53 },
    trip2:   { x: 77.5, y: 53 },
    lounge:  { x: 40,   y: 53 },    // 데이트 라운지 앞
    board:   { x: 26.5, y: 50 },
    hub2:    { x: 44.5, y: 57 },    // JE가 머무는 중간 통로
    sofa:    { x: 52.5, y: 61 },    // 메모 보드 · 소파 앞
    sofa2:   { x: 53.5, y: 70 },
    door:    { x: 48,   y: 84 },
    door2:   { x: 42,   y: 80 }
  };

  var ROAM = {
    DK: {
      start: 'hub', delay: 600, speed: 92, wait: [1900, 3300],
      route: ['project', 'hub', 'triprug', 'trip', 'trip2', 'trip', 'hub', 'door', 'hub', 'desk']
    },
    JE: {
      start: 'sofa', delay: 1700, speed: 88, wait: [2200, 3800],
      route: ['hub2', 'lounge', 'board', 'lounge', 'hub2', 'door2', 'hub2', 'sofa2', 'sofa']
    }
  };

  var CHARA_LINES = {
    DK: ['호섭이 화이팅!', '0919 최고 💛', '목업 오면 알려줘 📦'],
    JE: ['0919 최고 💛', '스티커 시안 한번 봐줘 🎨', '커피 한 잔 하자 ☕']
  };

  var roam = {};
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function setBubble(who, value, pop) {
    var st = roam[who];
    if (!st || !st.bubble || st.bubble.textContent === value) return;
    st.bubble.textContent = value;
    if (pop) {
      st.bubble.classList.remove('is-pop');
      void st.bubble.offsetWidth;
      st.bubble.classList.add('is-pop');
    }
  }

  function renderCharaMoods() {
    AUTHORS.forEach(function (author) {
      var st = roam[author];
      if (!st || !st.el) return;
      if (st.sayUntil && Date.now() < st.sayUntil) return;
      setBubble(author, moodValue(author), true);
    });
  }

  function startChara(who) {
    var el = document.querySelector('.chara[data-chara="' + who + '"]');
    var cfg = ROAM[who];
    if (!el || !cfg) return;
    var spot = FLOOR[cfg.start] || FLOOR.hub;
    var st = roam[who] = {
      el: el,
      bubble: el.querySelector('[data-role="bubble"]'),
      x: spot.x, y: spot.y, step: 0, paused: false,
      timer: null, sayTimer: null, sayUntil: 0, line: 0
    };
    el.style.left = st.x + '%';
    el.style.top = st.y + '%';
    el.classList.remove('is-walking');
    var layer = document.getElementById('mapBubbles');
    if (layer && st.bubble && st.bubble.parentNode !== layer) layer.appendChild(st.bubble);
    positionBubble(who, 0);
    setBubble(who, moodValue(who), false);
    if (reduceMotion) return;
    st.timer = window.setTimeout(function () { walkStep(who); }, cfg.delay);
  }

  function bubbleHeightPct(who) {
    var st = roam[who];
    if (!st || !st.el || !mapEl) return 19;
    var mr = mapEl.getBoundingClientRect();
    if (!mr.height) return 19;
    return (st.el.offsetHeight / mr.height) * 100;
  }

  function positionBubble(who, dur) {
    var st = roam[who];
    if (!st || !st.bubble) return;
    if (dur !== undefined) st.bubble.style.transitionDuration = dur + 'ms';
    st.bubble.style.left = st.x + '%';
    st.bubble.style.top = (st.y - bubbleHeightPct(who)) + '%';
  }

  function walkStep(who) {
    var st = roam[who];
    var cfg = ROAM[who];
    if (!st || !st.el || st.paused) return;
    var spot = FLOOR[cfg.route[st.step % cfg.route.length]];
    st.step += 1;
    if (!spot) return;
    var tx = +(spot.x + (Math.random() - 0.5) * 2.2).toFixed(2);
    var ty = +(spot.y + (Math.random() - 0.5) * 1.4).toFixed(2);
    var dx = tx - st.x;
    var dy = ty - st.y;
    var dur = Math.max(850, Math.round(Math.sqrt(dx * dx + dy * dy) * cfg.speed));
    st.x = tx; st.y = ty;
    st.el.style.transitionDuration = dur + 'ms';
    st.el.classList.toggle('is-left', dx < -0.3);
    st.el.classList.add('is-walking');
    st.el.style.left = tx + '%';
    st.el.style.top = ty + '%';
    positionBubble(who, dur);
    window.clearTimeout(st.timer);
    st.timer = window.setTimeout(function () {
      st.el.classList.remove('is-walking');
      if (st.paused) return;
      var w = cfg.wait;
      var pause = Math.round(w[0] + Math.random() * (w[1] - w[0]));
      st.timer = window.setTimeout(function () { walkStep(who); }, pause);
    }, dur + 140);
  }

  /* ── ask popover: tap Pickle (the fixed assistant) to hand it a job ── */
  var askPop = document.getElementById('askPop');
  var askForm = document.getElementById('askForm');
  var askInput = document.getElementById('askInput');
  var mapEl = document.getElementById('map');
  var askWho = null;

  /* ── 2.5D depth sorter ─────────────────────────────────────────
     Every furniture cutout sits at z = its floor-contact y% × 10.
     Each frame the characters take the z of their own feet, so walking
     up (behind a desk, sofa, table, front wall) puts them under it and
     walking down puts them back in front. */
  var pickleEl = document.querySelector('.chara--pickle');
  var depthStamp = 0;

  function depthTick(ts) {
    window.requestAnimationFrame(depthTick);
    if (ts - depthStamp < 28) return;
    depthStamp = ts;
    if (!mapEl) return;
    var mr = mapEl.getBoundingClientRect();
    if (!mr.height) return;
    Object.keys(roam).forEach(function (w) {
      var st = roam[w];
      if (!st || !st.el) return;
      var r = st.el.getBoundingClientRect();
      var z = Math.round((r.bottom - mr.top) / mr.height * 1000);
      if (st.z !== z) { st.z = z; st.el.style.zIndex = z; }
    });
    if (pickleEl) {
      var pr = pickleEl.getBoundingClientRect();
      var pz = Math.round((pr.bottom - mr.top) / mr.height * 1000);
      if (pickleEl.style.zIndex !== String(pz)) pickleEl.style.zIndex = pz;
    }
  }
  window.requestAnimationFrame(depthTick);

  function charaNode(who) {
    return (roam[who] && roam[who].el) || document.querySelector('.chara[data-chara="' + who + '"]');
  }

  function scheduleWalk(who, delay) {
    var st = roam[who];
    if (!st || reduceMotion) return;
    window.clearTimeout(st.timer);
    st.timer = window.setTimeout(function () { walkStep(who); }, delay);
  }

  function placeAsk() {
    if (!askPop || askPop.hidden || !askWho || !mapEl) return;
    var el = charaNode(askWho);
    if (!el) return;
    var mr = mapEl.getBoundingClientRect();
    var er = el.getBoundingClientRect();
    var pw = askPop.offsetWidth;
    var ph = askPop.offsetHeight;
    var cx = er.left + er.width / 2 - mr.left;
    var x = Math.min(Math.max(cx - pw / 2, 8), Math.max(8, mr.width - pw - 8));
    var top = er.top - mr.top - 10 - ph;
    var below = top < 8;
    var y = below ? (er.bottom - mr.top + 10) : top;
    if (y + ph > mr.height - 8) y = Math.max(8, mr.height - ph - 8);
    askPop.style.left = Math.round(x) + 'px';
    askPop.style.top = Math.round(y) + 'px';
    askPop.classList.toggle('askpop--below', below);
    askPop.style.setProperty('--tail-x', Math.round(cx - x) + 'px');
  }

  function openAsk(who) {
    if (askWho && askWho !== who) {
      var prev = roam[askWho];
      if (prev) {
        prev.paused = false;
        scheduleWalk(askWho, 900);
      }
    }
    askWho = who;
    askPop.hidden = false;
    askInput.value = '';
    if (mapEl) mapEl.classList.add('is-asking');
    var st = roam[who];
    if (st) st.paused = true;
    placeAsk();
    try { askInput.focus({ preventScroll: true }); } catch (e) {}
  }

  function closeAsk(resume) {
    if (!askPop || askPop.hidden) return;
    askPop.hidden = true;
    if (mapEl) mapEl.classList.remove('is-asking');
    var who = askWho;
    askWho = null;
    var st = who ? roam[who] : null;
    if (st) {
      st.paused = false;
      if (resume !== false) {
        var hold = st.holdUntil && st.holdUntil > Date.now() ? st.holdUntil - Date.now() : 900;
        scheduleWalk(who, hold);
      }
    }
  }

  /* ── tap the floor: place the active author's character there ── */
  function rippleAt(x, y) {
    if (!mapEl) return;
    var dot = document.createElement('span');
    dot.className = 'map__ripple';
    dot.style.left = x + '%';
    dot.style.top = y + '%';
    mapEl.appendChild(dot);
    window.setTimeout(function () {
      if (dot.parentNode) dot.parentNode.removeChild(dot);
    }, 1400);
  }

  function moveCharaTo(who, tx, ty) {
    var st = roam[who];
    if (!st || !st.el) return;
    var cfg = ROAM[who] || { speed: 90 };
    var dx = tx - st.x;
    var dy = ty - st.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    window.clearTimeout(st.timer);
    st.paused = false;
    st.holdUntil = 0;
    st.x = tx;
    st.y = ty;
    if (reduceMotion) {
      st.el.style.left = tx + '%';
      st.el.style.top = ty + '%';
      positionBubble(who, 0);
      return;
    }
    var dur = Math.max(420, Math.round(dist * cfg.speed));
    st.el.style.transitionDuration = dur + 'ms';
    st.el.classList.toggle('is-left', dx < -0.3);
    st.el.classList.add('is-walking');
    st.el.style.left = tx + '%';
    st.el.style.top = ty + '%';
    positionBubble(who, dur);
    st.timer = window.setTimeout(function () {
      st.el.classList.remove('is-walking');
      st.holdUntil = Date.now() + 20000;
      st.timer = window.setTimeout(function () { walkStep(who); }, 20000);
    }, dur + 140);
  }

  if (mapEl) {
    mapEl.addEventListener('click', function (e) {      var t = e.target;
      if (t.closest && (t.closest('.pin') || t.closest('.chara') || t.closest('.askpop'))) return;
      if (!askPop.hidden) { closeAsk(); return; }
      var r = mapEl.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width * 100;
      var py = (e.clientY - r.top) / r.height * 100;
      var tx = Math.round(Math.min(88, Math.max(12, px)) * 10) / 10;
      var ty = Math.round(Math.min(88, Math.max(22, py)) * 10) / 10;
      rippleAt(tx, ty);
      moveCharaTo(currentAuthor, tx, ty);
    });
  }

  window.addEventListener('resize', function () {
    Object.keys(roam).forEach(function (w) { positionBubble(w, 0); });
  });

  function sendAsk(title) {
    var temp = {
      id: 'tmp-' + Date.now(), room: 'memo', kind: 'memo', category: 'feature',
      title: title, done: false, author: currentAuthor, at: Date.now()
    };
    state.items.unshift(temp);
    renderNotes(true);
    renderPins();
    state.pending += 1;
    api('', {
      method: 'POST',
      body: { room: 'memo', kind: 'memo', category: 'feature', title: title, done: false, author: currentAuthor }
    }).then(function (rows) {
      var i = findIndexById(temp.id);
      if (i >= 0 && rows && rows[0]) state.items[i] = norm(rows[0]);
      renderNotes(true);
      renderPins();
    }).catch(function () {
      var i = findIndexById(temp.id);
      if (i >= 0) state.items.splice(i, 1);
      renderNotes(true);
      renderPins();
      toast('전달하지 못했어요 — 잠시 뒤 다시 시도해 주세요');
    }).then(function () {
      state.pending -= 1;
      save(KEY.cache, state.items);
    });
  }

  askForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = askInput.value.trim();
    if (!v) { askInput.focus(); toast('하고 싶은 일을 한 줄로 적어주세요'); return; }
    var el = askWho ? charaNode(askWho) : null;
    sendAsk(v);
    if (el) {
      var pt = centerOf(el) || { x: window.innerWidth / 2, y: window.innerHeight * 0.6 };
      confetti.burst(pt.x, pt.y);
    }
    toast('피클에게 전달할게요! 🫡');
    closeAsk();
  });

  document.getElementById('askClose').addEventListener('click', function () { closeAsk(); });

  document.getElementById('askCopy').addEventListener('click', function () {
    var v = askInput.value.trim();
    if (!v) { askInput.focus(); toast('복사할 내용을 먼저 적어주세요'); return; }
    var done = function () { toast('복사했어요 — 붙여넣기 해보세요'); };
    var fallback = function () {
      try { askInput.select(); document.execCommand('copy'); done(); }
      catch (err) { toast('복사가 안 됐어요 — 직접 선택해 주세요'); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(v).then(done, fallback);
    } else { fallback(); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && askPop && !askPop.hidden) closeAsk();
  });

  document.addEventListener('click', function (e) {
    if (!askPop || askPop.hidden) return;
    if (askPop.contains(e.target)) return;
    if (e.target.closest && e.target.closest('.chara')) return;
    closeAsk();
  });

  Array.prototype.forEach.call(document.querySelectorAll('.chara'), function (el) {
    el.addEventListener('click', function () {
      var who = el.getAttribute('data-chara');
      el.classList.remove('is-hop');
      void el.offsetWidth;
      el.classList.add('is-hop');
      window.setTimeout(function () { el.classList.remove('is-hop'); }, 820);

      /* Pickle — the fixed assistant: hand it a job */
      if (who === 'PICKLE') {
        if (!askPop.hidden && askWho === who) { closeAsk(); return; }
        if (!askPop.hidden) closeAsk(false);
        var pt = centerOf(el) || { x: window.innerWidth / 2, y: window.innerHeight * 0.62 };
        confetti.burst(pt.x, pt.y);
        toast('콜리가 도와드릴게요 🫧');
        openAsk(who);
        return;
      }

      /* DK · JE — just a hop and a playful line, no task popover */
      if (!askPop.hidden) closeAsk(false);
      var st = roam[who];
      if (st && !reduceMotion) {
        var lines = ['오사카 ' + ddayLabel() + ' ✈️'].concat(CHARA_LINES[who] || []);
        var line = lines[st.line % lines.length];
        st.line += 1;
        st.sayUntil = Date.now() + 3800;
        setBubble(who, line, true);
        window.clearTimeout(st.sayTimer);
        st.sayTimer = window.setTimeout(function () {
          st.sayUntil = 0;
          setBubble(who, moodValue(who), true);
        }, 3800);
      }
    });
  });

  /* ── boot ────────────────────────────────── */
  function renderAll(soft) {
    renderChecklists();
    renderIdeas(!soft);
    renderNotes(!soft);
    renderMoods();
    renderPins();
  }

  function paintChrome() {
    text('todayLabel', todayText());
    text('officeDate', '오늘의 스튜디오 · ' + todayText());
    text('ddayNum', ddayLabel());
    text('tripDday', ddayLabel());
  }

  function startApp() {
    paintChrome();
    paintAuthor();
    renderAll();
    refresh(false);
    startPolling();
    startChara('DK');
    startChara('JE');
  }

  setupFaces();
  buildMoodChips();
  paintChrome();
  paintAuthor();
  renderAll();

  if (html.classList.contains('is-unlocked')) {
    paintDots();
    startApp();
  }
})();
