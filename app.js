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
    cache: 'co.cache.v2',
    board: 'co.board.v1',
    attach: 'co.attach.v1'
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
  function toast(msg, action) {
    var el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = '';
    var span = document.createElement('span');
    span.textContent = msg;
    el.appendChild(span);
    if (action && action.label) {
      var act = document.createElement('button');
      act.type = 'button';
      act.className = 'toast__act';
      act.tabIndex = -1;
      act.textContent = action.label;
      act.addEventListener('click', function () {
        el.classList.remove('is-on');
        window.clearTimeout(toast._t);
        if (typeof action.run === 'function') action.run();
      });
      el.appendChild(act);
    }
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
    if (html.classList.contains('is-unlocked')) {
      refresh(true);
      if (name === 'zipcut') loadAttachments();
    }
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
    pending: 0,   // optimistic writes in flight — polling skips while > 0
    mark: 0       // bumps on every write, so a fetch that started before it is dropped
  };

  function api(query, opts) {
    opts = opts || {};
    var method = opts.method || 'GET';
    if (method !== 'GET') state.mark += 1;   // 이 시점 이후에 돌아온 예전 조회는 버린다
    var headers = {
      'apikey': SUPA.key,
      'Content-Type': 'application/json',
      'Prefer': opts.prefer || 'return=representation'
    };
    var init = { method: method, headers: headers };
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
    var mark = state.mark;
    /* 첨부 이미지(room=attach)는 무겁기 때문에 10초 폴링에서는 빼고 따로 받는다 */
    return api('?select=*&order=created_at.desc&room=neq.attach')
      .then(function (rows) {
        setOnline(true);
        state.loaded = true;
        if (mark !== state.mark) return;   // 사이에 쓰기가 있었다 → 이 응답으로 덮어쓰지 않는다
        state.items = rows.map(norm);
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
      /* 집컷 탭을 보고 있을 때만 첨부도 확인 (45초 간격으로 제한) */
      var zip = document.getElementById('view-zipcut');
      if (zip && zip.classList.contains('is-active')) loadAttachments();
    }, SUPA.pollMs);
  }
  function stopPolling() {
    if (pollTimer) { window.clearInterval(pollTimer); pollTimer = null; }
  }

  document.addEventListener('visibilitychange', function () {
    if (!html.classList.contains('is-unlocked')) return;
    if (!document.hidden && state.pending === 0) refresh(true);
  });

  /* ════════════════════════════════════════
     ROOMS & MEMBERS — the whole world in two lists
     Add a room or a person here; nothing else in the DOM,
     the roaming loop or the events needs to be duplicated.
     ════════════════════════════════════════ */

  /* 호실(hall) 단위. 지금은 1호실 하나, 다음 호실은 확장 대기. */
  var ROOMS = [
    {
      id: 'studio', name: '0919 스튜디오', hall: '1호실', hint: '4 rooms',
      ready: true, pins: ['project', 'trip', 'date', 'memo']
    },
    { id: 'annex', name: '2호실', hall: '', hint: '준비 중', ready: false, pins: [] }
  ];
  var activeRoom = ROOMS[0];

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

  /* kind: 'person' → 6-part rig + moods + author chip
     kind: 'assistant' → one flat sprite, opens the Pickle ask popover
     width is % of the map width; every rig part shares canvas [w,h] so the
     six layers register pixel-perfectly when stacked. */
  var MEMBERS = [
    {
      id: 'DK', kind: 'person', tone: 'dk', width: 5.6,
      rig: 'assets/parts/dk', canvas: [104, 300],
      pivots: {
        head: [0.5141, 0.4106], arm_l: [0.3521, 0.4407], arm_r: [0.6995, 0.4407],
        leg_l: [0.3474, 0.7358], leg_r: [0.7019, 0.7358]
      },
      seed: '열일 중 💻',
      start: 'hub', delay: 600, speed: 92, wait: [1900, 3300],
      route: ['project', 'hub', 'triprug', 'trip', 'trip2', 'trip', 'hub', 'door', 'hub', 'desk'],
      lines: ['호섭이 화이팅!', '0919 최고 💛', '목업 오면 알려줘 📦']
    },
    {
      id: 'JE', kind: 'person', tone: 'je', width: 7,
      rig: 'assets/parts/je', canvas: [130, 300],
      pivots: {
        head: [0.5, 0.3950], arm_l: [0.424, 0.4410], arm_r: [0.808, 0.4410],
        leg_l: [0.486, 0.6641], leg_r: [0.754, 0.6641]
      },
      seed: '여행 설렘 ✈️',
      start: 'sofa', delay: 1700, speed: 88, wait: [2200, 3800],
      route: ['hub2', 'lounge', 'board', 'lounge', 'hub2', 'door2', 'hub2', 'sofa2', 'sofa'],
      lines: ['0919 최고 💛', '스티커 시안 한번 봐줘 🎨', '커피 한 잔 하자 ☕']
    },
    {
      id: 'PICKLE', kind: 'assistant', tone: 'pickle', width: 14.2, name: '콜리',
      img: 'assets/char-pickle.png', canvas: [315, 260], start: 'pickle'
    }
  ];

  var PEOPLE = MEMBERS.filter(function (m) { return m.kind === 'person'; });
  FLOOR.pickle = { x: 38, y: 55 };

  /* live per-character state, filled by startChara(); declared here because
     renderMoods() → renderCharaMoods() runs before the map section is defined */
  var roam = {};
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ── author (DK / JE) ────────────────────── */
  var AUTHORS = PEOPLE.map(function (m) { return m.id; });
  var currentAuthor = (function () {
    var saved = load(KEY.author, null);
    return AUTHORS.indexOf(saved) >= 0 ? saved : AUTHORS[0];
  })();

  function buildMemberChrome() {
    var toggle = document.getElementById('authorToggle');
    if (toggle) {
      Array.prototype.forEach.call(toggle.querySelectorAll('.author__btn'), function (b) { b.remove(); });
      PEOPLE.forEach(function (m) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'author__btn';
        btn.setAttribute('data-author', m.id);
        btn.textContent = m.id;
        btn.addEventListener('click', function () { setAuthor(m.id); });
        toggle.appendChild(btn);
      });
    }
    var pair = document.querySelector('.moodpair');
    if (pair) {
      pair.textContent = '';
      PEOPLE.forEach(function (m) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'moodperson';
        btn.setAttribute('data-mood-author', m.id);
        var who = document.createElement('span');
        who.className = 'who who--' + m.tone;
        who.textContent = m.id;
        var val = document.createElement('span');
        val.className = 'moodperson__val';
        val.innerHTML = '<span class="moodperson__emoji">·</span><span class="moodperson__label">—</span>';
        btn.appendChild(who); btn.appendChild(val);
        btn.addEventListener('click', function () { setAuthor(m.id); });
        pair.appendChild(btn);
      });
    }
    var x = document.querySelector('.moodcard__x');
    if (x) x.textContent = '· ' + AUTHORS.join(' × ');
  }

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

  /* ════════════════════════════════════════
     TODAY'S MOOD — DK × JE
     stored as lab_items rows:
     room='status' · kind='mood' · category='DK'|'JE' · title=<mood>
     ════════════════════════════════════════ */

  var MOODS = [
    '열일 중 💻', '보고 싶음 💛', '배고픔 🍜', '여행 설렘 ✈️', '산책 중 🌿', '휴식 중 ☕',
    '누워있는중 🛌', '배부름 🐷', '운동중 🏃🏻'
  ];
  var MOOD_SEED = {};
  PEOPLE.forEach(function (m) { MOOD_SEED[m.id] = m.seed; });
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

  /* ── checklists ──────────────────────────── */
  /* 프로젝트·여행 두 방이 같은 엔진 하나를 쓴다.
     원래 항목은 index.html에 두고, DB에는 '달라진 것'만 남긴다:
       kind 'check'      category=<항목 키>   → 완료 여부 (둘 다)
       kind 'check-edit' category=<원래 키>   → 이름을 고친 원래 항목
       kind 'check-del'  category=<원래 키>   → 지운 원래 항목
     앱에서 새로 넣은 항목은 만들어진 키를 가진 'check' 행 하나다.
     그래서 편집 기능이 생기기 전에 쌓인 행도 예전과 똑같이 읽힌다. */
  var CHECK_ROOMS = ['project', 'trip', 'zipcut'];
  var CHECK_DEFAULTS = { project: { p1: true }, trip: { t1: true }, zipcut: {} };
  /* 목록마다 진행률을 보여 줄 자리 (탭 안 배지 · 오피스 통계 카드) */
  var CHECK_LABELS = {
    project: ['projProgress', 'statProject'],
    trip: ['tripProgress', 'statTrip'],
    zipcut: ['zipcutProgress']
  };
  var CHECK_SEED = {};
  var CHECK_SIG = {};        // 목록별 마지막 렌더 지문
  var CHECK_EDITING = null;   // 'room:key' — 이름을 고치는 중이면 그 목록은 다시 그리지 않는다
  var tmpSeq = 0;

  function tmpId() {
    tmpSeq += 1;
    return 'tmp-' + tmpSeq + '-' + Date.now();
  }

  /* index.html에 적힌 원래 항목을 한 번만 읽어 둔다 */
  function readCheckSeeds() {
    CHECK_ROOMS.forEach(function (room) {
      var list = document.querySelector('.check[data-check="' + room + '"]');
      var items = [];
      if (list) {
        Array.prototype.forEach.call(list.querySelectorAll('.check__item'), function (li) {
          var body = li.querySelector('.check__text');
          var label = li.querySelector('.check__label');
          items.push({
            key: li.getAttribute('data-id') || ('s' + items.length),
            title: (label || body) ? (label || body).textContent.trim() : '',
            html: body ? body.innerHTML : ''
          });
        });
      }
      CHECK_SEED[room] = items;
    });
  }

  function checkListOf(room) {
    return document.querySelector('.check[data-check="' + room + '"]');
  }

  function rowsOf(room, key) {
    return state.items.filter(function (r) {
      return r.room === room && r.category === key;
    });
  }

  function newestOf(rows, kind) {
    var best = null;
    rows.forEach(function (r) {
      if (r.kind !== kind) return;
      if (!best || (r.at || 0) >= (best.at || 0)) best = r;
    });
    return best;
  }

  /* 화면에 그릴 순서 그대로의 목록: 원래 항목 → 새로 넣은 항목(오래된 것부터)
     카드의 상태는 '할 일 · 진행 중 · 완료' 세 가지.
     완료는 kind='check' 행의 done 이, '진행 중'은 kind='check-status' 행이 기억한다.
     그래서 지금까지 done 만 쌓인 행도 그대로 읽히고, 완료를 풀면 하던 칸으로 돌아온다. */
  function attachKey(room, key) { return room + ':' + key; }

  function statusOf(rows, done) {
    if (done) return 'done';
    var st = newestOf(rows, 'check-status');
    return (st && String(st.title || '').toLowerCase() === 'doing') ? 'doing' : 'todo';
  }

  function checkModel(room) {
    var model = [];
    var seedKeys = {};

    (CHECK_SEED[room] || []).forEach(function (seed) {
      seedKeys[seed.key] = true;
      var rows = rowsOf(room, seed.key);
      if (newestOf(rows, 'check-del')) return;
      var edit = newestOf(rows, 'check-edit');
      var doneRow = newestOf(rows, 'check');
      var renamed = !!(edit && edit.title);
      var done = doneRow ? doneRow.done : !!CHECK_DEFAULTS[room][seed.key];
      model.push({
        key: seed.key,
        room: room,
        seeded: true,
        title: renamed ? edit.title : seed.title,
        html: renamed ? '' : seed.html,
        done: done,
        status: statusOf(rows, done),
        attach: ATTACH.rows[attachKey(room, seed.key)] || null,
        author: renamed ? (edit.author || '') : ''
      });
    });

    var extra = state.items.filter(function (r) {
      return r.room === room && r.kind === 'check' && r.category &&
        !seedKeys[r.category] && r.title;
    }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); });

    var seen = {};
    var added = [];
    extra.forEach(function (r) {
      if (seen[r.category]) return;
      seen[r.category] = true;
      added.push({
        key: r.category, room: room, seeded: false, title: r.title, html: '',
        done: r.done,
        status: statusOf(rowsOf(room, r.category), r.done),
        attach: ATTACH.rows[attachKey(room, r.category)] || null,
        author: r.author, row: r
      });
    });
    added.reverse();

    return model.concat(added);
  }

  function findCheck(room, key) {
    var model = checkModel(room);
    for (var i = 0; i < model.length; i++) {
      if (model[i].key === key) return model[i];
    }
    return null;
  }

  function checkCount(room) {
    var model = checkModel(room), done = 0;
    model.forEach(function (i) { if (i.done) done += 1; });
    return { done: done, total: model.length };
  }

  var CHECK_TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 6.6"/></svg>';
  var CHECK_PENCIL = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13.2 3.6l3.2 3.2M3.2 16.8l.9-3.7 8.2-8.2a1.4 1.4 0 0 1 2 0l.8.8a1.4 1.4 0 0 1 0 2l-8.2 8.2-3.7.9z"/></svg>';
  var URL_RE = /(https?:\/\/[^\s<>"']+)/g;

  /* 제목 안의 링크는 눌러서 열 수 있게, 나머지는 그대로 텍스트로 */
  function fillCheckTitle(el, item) {
    if (item.html) { el.innerHTML = item.html; return; }
    var s = String(item.title || '');
    if (s.indexOf('http') < 0) { el.textContent = s; return; }
    var parts = s.split(URL_RE);
    el.textContent = '';
    parts.forEach(function (part, i) {
      if (!part) return;
      if (i % 2 === 1) {
        var a = document.createElement('a');
        a.href = part;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = part;
        el.appendChild(a);
      } else {
        el.appendChild(document.createTextNode(part));
      }
    });
  }

  function checkItemEl(item) {
    var li = document.createElement('li');
    li.className = 'check__item' + (item.done ? ' is-done' : '');
    li.setAttribute('data-id', item.key);

    var box = document.createElement('button');
    box.type = 'button';
    box.className = 'check__box';
    box.setAttribute('aria-pressed', item.done ? 'true' : 'false');
    box.setAttribute('aria-label', item.done ? '완료 취소' : '완료 표시');
    box.innerHTML = CHECK_TICK;

    var body = document.createElement('span');
    body.className = 'check__text';
    fillCheckTitle(body, item);
    if (!item.seeded && item.author) body.appendChild(authorChip(item.author));
    if (item.attach) body.appendChild(thumbBtn(item.attach.url, 'check__thumb'));

    var tools = document.createElement('span');
    tools.className = 'check__tools';

    var edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'check__tool check__tool--edit';
    edit.setAttribute('aria-label', '수정');
    edit.title = '수정';
    edit.innerHTML = CHECK_PENCIL;

    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'check__tool check__tool--del';
    del.setAttribute('aria-label', '삭제');
    del.title = '삭제';
    del.textContent = '×';

    tools.appendChild(edit);
    tools.appendChild(del);

    li.appendChild(box);
    li.appendChild(body);
    li.appendChild(tools);
    return li;
  }

  function renderChecklists() {
    CHECK_ROOMS.forEach(function (room) {
      var list = checkListOf(room);
      if (!list) return;
      if (CHECK_EDITING && CHECK_EDITING.indexOf(room + ':') === 0) return;

      var model = checkModel(room);
      var done = 0;
      model.forEach(function (item) { if (item.done) done += 1; });

      var label = done + ' / ' + model.length;
      (CHECK_LABELS[room] || []).forEach(function (id) { text(id, label); });

      /* 달라진 게 없으면 DOM을 다시 만들지 않는다 — 폴링이 탭 도중에 목록을
         갈아치우면 그 탭이 먹히지 않기 때문. */
      var sig = model.map(function (item) {
        return [item.key, item.done ? 1 : 0, item.status, item.title, item.author,
          item.attach ? item.attach.id : ''].join('~');
      }).join('|');
      if (sig === CHECK_SIG[room] && list.children.length) return;
      CHECK_SIG[room] = sig;

      list.textContent = '';
      model.forEach(function (item) { list.appendChild(checkItemEl(item)); });
    });

    /* 칸반 뷰도 같은 모델에서 다시 그린다 (바뀐 게 없으면 renderKanban이 알아서 건너뜀) */
    CHECK_ROOMS.forEach(function (room) {
      if (viewModeOf(room) === 'board') renderKanban(room);
    });
  }

  function toggleCheck(room, key, li) {
    var item = findCheck(room, key);
    if (!item) return;

    var next = !item.done;
    var row = item.seeded ? newestOf(rowsOf(room, key), 'check') : item.row;
    var prev = row ? row.done : null;
    var temp = null;

    if (row) {
      row.done = next;
    } else {
      temp = {
        id: tmpId(), room: room, kind: 'check', category: key,
        title: item.title, done: next, author: currentAuthor, at: Date.now()
      };
      state.items.push(temp);
    }
    renderChecklists();
    renderPins();
    if (next && li) cheer(li.querySelector('.check__box') || li);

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
        body: { room: room, kind: 'check', category: key, title: item.title, done: next, author: currentAuthor }
      }).then(function (rows) {
        var idx = temp ? state.items.indexOf(temp) : -1;
        if (idx < 0) return;
        if (rows && rows[0]) state.items[idx] = norm(rows[0]);
        else state.items.splice(idx, 1);
      });
    }

    request.catch(function () {
      if (row) row.done = prev;
      else if (temp) {
        var idx = state.items.indexOf(temp);
        if (idx >= 0) state.items.splice(idx, 1);
      }
      toast('체크를 저장하지 못했어요 — 잠시 뒤 다시 시도해 주세요');
    }).then(function () {
      state.pending -= 1;
      save(KEY.cache, state.items);
      renderChecklists();
      renderPins();
    });
  }

  function addCheckItem(room, title, attachUrl) {
    var key = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var temp = {
      id: tmpId(), room: room, kind: 'check', category: key,
      title: title, done: false, author: currentAuthor, at: Date.now()
    };
    state.items.push(temp);
    renderChecklists();
    renderPins();
    if (attachUrl) attachToItem(room, key, attachUrl);

    state.pending += 1;
    api('', {
      method: 'POST',
      body: { room: room, kind: 'check', category: key, title: title, done: false, author: currentAuthor }
    }).then(function (rows) {
      var idx = state.items.indexOf(temp);
      if (idx < 0) return;
      if (rows && rows[0]) state.items[idx] = norm(rows[0]);
      else state.items.splice(idx, 1);
    }).catch(function () {
      var idx = state.items.indexOf(temp);
      if (idx >= 0) state.items.splice(idx, 1);
      toast('항목을 추가하지 못했어요 — 잠시 뒤 다시 시도해 주세요');
    }).then(function () {
      state.pending -= 1;
      save(KEY.cache, state.items);
      renderChecklists();
      renderPins();
    });
  }

  function renameCheck(room, key, title) {
    var item = findCheck(room, key);
    if (!item || title === item.title) { renderChecklists(); renderPins(); return; }

    var rows = rowsOf(room, key);
    var editRow = null;
    var temp = null;
    var prev = null;

    if (item.seeded) {
      editRow = newestOf(rows, 'check-edit');
      if (editRow) {
        prev = editRow.title;
        editRow.title = title;
      } else {
        temp = {
          id: tmpId(), room: room, kind: 'check-edit', category: key,
          title: title, done: false, author: currentAuthor, at: Date.now()
        };
        state.items.push(temp);
      }
    } else {
      editRow = item.row;
      prev = editRow.title;
      editRow.title = title;
    }
    renderChecklists();
    renderPins();

    state.pending += 1;
    var request;
    if (editRow) {
      request = api('?id=eq.' + encodeURIComponent(editRow.id), { method: 'PATCH', body: { title: title } })
        .then(function (out) {
          if (out && out[0]) {
            var idx = state.items.indexOf(editRow);
            if (idx >= 0) state.items[idx] = norm(out[0]);
          }
        });
    } else {
      request = api('', {
        method: 'POST',
        body: { room: room, kind: 'check-edit', category: key, title: title, done: false, author: currentAuthor }
      }).then(function (out) {
        var idx = temp ? state.items.indexOf(temp) : -1;
        if (idx < 0) return;
        if (out && out[0]) state.items[idx] = norm(out[0]);
        else state.items.splice(idx, 1);
      });
    }

    request.catch(function () {
      if (editRow) editRow.title = prev;
      else if (temp) {
        var idx = state.items.indexOf(temp);
        if (idx >= 0) state.items.splice(idx, 1);
      }
      toast('수정을 저장하지 못했어요 — 잠시 뒤 다시 시도해 주세요');
    }).then(function () {
      state.pending -= 1;
      save(KEY.cache, state.items);
      renderChecklists();
      renderPins();
    });
  }

  /* 새로 넣은 항목은 그 행을 지우고, 원래 있던 항목은 '지움' 표시를 남긴다 */
  function deleteCheck(room, key) {
    var item = findCheck(room, key);
    if (!item) return;

    if (!item.seeded) {
      var row = item.row;
      var idx = state.items.indexOf(row);
      if (idx < 0) return;
      state.items.splice(idx, 1);
      renderChecklists();
      renderPins();

      state.pending += 1;
      api('?id=eq.' + encodeURIComponent(row.id), { method: 'DELETE', prefer: 'return=minimal' })
        .then(function () {
          dropAttachment(room, key);
          toast('항목을 지웠어요', { label: '되돌리기', run: function () { restoreCheck(row); } });
        })
        .catch(function () {
          state.items.splice(Math.min(idx, state.items.length), 0, row);
          toast('삭제하지 못했어요 — 잠시 뒤 다시 시도해 주세요');
        })
        .then(function () {
          state.pending -= 1;
          save(KEY.cache, state.items);
          renderChecklists();
          renderPins();
        });
      return;
    }

    if (newestOf(rowsOf(room, key), 'check-del')) return;

    var temp = {
      id: tmpId(), room: room, kind: 'check-del', category: key,
      title: '', done: false, author: currentAuthor, at: Date.now()
    };
    state.items.push(temp);
    renderChecklists();
    renderPins();

    state.pending += 1;
    api('', {
      method: 'POST',
      body: { room: room, kind: 'check-del', category: key, title: '', done: false, author: currentAuthor }
    }).then(function (out) {
      var idx = state.items.indexOf(temp);
      var saved = null;
      if (idx >= 0) {
        if (out && out[0]) { saved = norm(out[0]); state.items[idx] = saved; }
        else state.items.splice(idx, 1);
      }
      dropAttachment(room, key);
      toast('항목을 지웠어요', { label: '되돌리기', run: function () { undoDeleteCheck(saved); } });
    }).catch(function () {
      var idx = state.items.indexOf(temp);
      if (idx >= 0) state.items.splice(idx, 1);
      toast('삭제하지 못했어요 — 잠시 뒤 다시 시도해 주세요');
    }).then(function () {
      state.pending -= 1;
      save(KEY.cache, state.items);
      renderChecklists();
      renderPins();
    });
  }

  /* 되돌리기 ① 지운 항목을 다시 넣는다 (새로 넣었던 항목) */
  function restoreCheck(row) {
    if (!row || !row.title) return;
    state.pending += 1;
    api('', {
      method: 'POST',
      body: {
        room: row.room, kind: 'check', category: row.category,
        title: row.title, done: !!row.done, author: row.author || currentAuthor
      }
    }).then(function (out) {
      if (out && out[0]) state.items.push(norm(out[0]));
    }).catch(function () {
      toast('되살리지 못했어요 — 다시 추가해 주세요');
    }).then(function () {
      state.pending -= 1;
      save(KEY.cache, state.items);
      renderChecklists();
      renderPins();
    });
  }

  /* 되돌리기 ② '지움' 표시를 걷어낸다 (원래 있던 항목) */
  function undoDeleteCheck(rows) {
    var list = (rows && rows.id) ? [rows] : rows;
    if (!list || !list.length) return;
    state.pending += 1;
    api('?id=eq.' + encodeURIComponent(list[0].id), { method: 'DELETE', prefer: 'return=minimal' })
      .then(function () {
        var idx = findIndexById(list[0].id);
        if (idx >= 0) state.items.splice(idx, 1);
      })
      .catch(function () {
        toast('되돌리지 못했어요 — 잠시 뒤 다시 시도해 주세요');
      })
      .then(function () {
        state.pending -= 1;
        save(KEY.cache, state.items);
        renderChecklists();
        renderPins();
      });
  }

  function startCheckEdit(room, key, li) {
    if (!li || li.classList.contains('is-editing')) return;
    var item = findCheck(room, key);
    if (!item) return;
    var body = li.querySelector('.check__text');
    if (!body) return;

    var before = body.innerHTML;
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'check__edit';
    input.maxLength = 80;
    input.value = item.title;
    input.setAttribute('aria-label', '항목 이름 수정');

    body.textContent = '';
    body.appendChild(input);
    li.classList.add('is-editing');
    CHECK_EDITING = room + ':' + key;
    input.focus();
    input.select();

    var done = false;
    function finish(saveIt) {
      if (done) return;
      done = true;
      CHECK_EDITING = null;
      li.classList.remove('is-editing');
      var value = input.value.trim();
      if (saveIt && value && value !== item.title) {
        renameCheck(room, key, value);
      } else {
        body.innerHTML = before;
        renderChecklists();
        renderPins();
      }
    }

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', function () { finish(true); });
  }

  Array.prototype.forEach.call(document.querySelectorAll('.check'), function (list) {
    var room = list.getAttribute('data-check');
    list.addEventListener('click', function (e) {
      var li = e.target.closest('.check__item');
      if (!li) return;
      var key = li.getAttribute('data-id');
      if (e.target.closest('.check__tool--edit')) { startCheckEdit(room, key, li); return; }
      if (e.target.closest('.check__tool--del')) { deleteCheck(room, key); return; }
      if (e.target.closest('.check__box')) toggleCheck(room, key, li);
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-addcheck]'), function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = form.querySelector('input[type="text"]');
      var title = input ? input.value.trim() : '';
      if (!title) { if (input) input.focus(); return; }
      addCheckItem(form.getAttribute('data-addcheck'), title);
      if (input) { input.value = ''; input.focus(); }
      cheer(form.querySelector('.checkadd__btn'));
    });
  });

  readCheckSeeds();

  /* ═══════════════════════════════════════════
     KANBAN BOARD — 할 일 · 진행 중 · 완료
     같은 lab_items 행을 세 칸으로 나눠 보는 뷰.
     카드를 끌어서(마우스·터치 모두 Pointer Events) 다른 칸에 놓으면
     상태가 즉시 옮겨지고 칸마다 개수가 바뀌며 그대로 저장된다.
     ═══════════════════════════════════════════ */

  var KANBAN = [
    { id: 'todo',  label: '할 일',   empty: '비어 있어오 · 여기로 끌어다 놓기' },
    { id: 'doing', label: '진행 중', empty: '하고 있는 일을 여기로 끌어다 놓기' },
    { id: 'done',  label: '완료',   empty: '일군 일이 여기 쌓여오 · 끌어다 놓기' }
  ];
  var KANBAN_SIG = {};
  var kanbanFocus = '';
  var VIEW_MODE = (function () {
    var saved = load(KEY.board, null);
    return (saved && typeof saved === 'object') ? saved : {};
  })();

  var GRIP_SVG = '<svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" aria-hidden="true">' +
    '<circle cx="6" cy="4" r="1.15"/><circle cx="10" cy="4" r="1.15"/>' +
    '<circle cx="6" cy="8" r="1.15"/><circle cx="10" cy="8" r="1.15"/>' +
    '<circle cx="6" cy="12" r="1.15"/><circle cx="10" cy="12" r="1.15"/></svg>';

  function viewModeOf(room) { return VIEW_MODE[room] === 'board' ? 'board' : 'list'; }

  function kanbanHost(room) {
    return document.querySelector('.kanban[data-kanban="' + room + '"]');
  }

  function statusIndex(status) {
    for (var i = 0; i < KANBAN.length; i++) { if (KANBAN[i].id === status) return i; }
    return 0;
  }

  function kanbanCardEl(item) {
    var card = document.createElement('article');
    card.className = 'kcard' + (item.done ? ' is-done' : '');
    card.setAttribute('data-key', item.key);
    card.setAttribute('role', 'listitem');

    var box = document.createElement('button');
    box.type = 'button';
    box.className = 'kcard__box';
    box.setAttribute('aria-pressed', item.done ? 'true' : 'false');
    box.setAttribute('aria-label', (item.done ? '완료 취소' : '완료 표시') + ' — ' + item.title);
    box.innerHTML = CHECK_TICK;
    box.addEventListener('click', function () { toggleCheck(item.room, item.key, card); });

    var body = document.createElement('div');
    body.className = 'kcard__body';

    var title = document.createElement('span');
    title.className = 'kcard__title';
    fillCheckTitle(title, item);
    body.appendChild(title);

    if (item.attach) body.appendChild(thumbBtn(item.attach.url, 'kcard__thumb'));

    var meta = document.createElement('div');
    meta.className = 'kcard__meta';
    if (!item.seeded && item.author) meta.appendChild(authorChip(item.author));
    if (meta.children.length) body.appendChild(meta);

    var grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'kcard__grip';
    grip.setAttribute('aria-label', '‘' + item.title + '’ 옮기기 — 화살표로 칸 이동');
    grip.title = '끌어서 옮기기 · ← → 키로도 이동';
    grip.innerHTML = GRIP_SVG;
    grip.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var i = statusIndex(item.status) + (e.key === 'ArrowRight' ? 1 : -1);
      if (i < 0 || i >= KANBAN.length) return;
      moveCheck(item.room, item.key, KANBAN[i].id);
    });

    card.appendChild(box);
    card.appendChild(body);
    card.appendChild(grip);
    return card;
  }

  function renderKanban(room, force) {
    var host = kanbanHost(room);
    if (!host) return;
    var model = checkModel(room);
    var sig = model.map(function (i) {
      return [i.key, i.status, i.done ? 1 : 0, i.title, i.author, i.attach ? i.attach.id : ''].join('~');
    }).join('|');
    if (!force && sig === KANBAN_SIG[room]) return;
    KANBAN_SIG[room] = sig;

    host.textContent = '';
    KANBAN.forEach(function (col) {
      var lane = document.createElement('section');
      lane.className = 'kcol kcol--' + col.id;
      lane.setAttribute('data-status', col.id);

      var cards = model.filter(function (i) { return i.status === col.id; });

      var head = document.createElement('header');
      head.className = 'kcol__head';
      var dot = document.createElement('span');
      dot.className = 'kcol__dot';
      dot.setAttribute('aria-hidden', 'true');
      var name = document.createElement('span');
      name.className = 'kcol__name';
      name.textContent = col.label;
      var count = document.createElement('span');
      count.className = 'kcol__count';
      count.textContent = String(cards.length);
      head.appendChild(dot); head.appendChild(name); head.appendChild(count);

      var list = document.createElement('div');
      list.className = 'kcol__list';
      list.setAttribute('role', 'list');
      list.setAttribute('aria-label', col.label + ' ' + cards.length + '개');
      cards.forEach(function (item) { list.appendChild(kanbanCardEl(item)); });

      var empty = document.createElement('p');
      empty.className = 'kcol__empty';
      empty.textContent = col.empty;

      lane.classList.toggle('has-cards', cards.length > 0);
      lane.appendChild(head);
      lane.appendChild(list);
      lane.appendChild(empty);
      host.appendChild(lane);
    });

    restoreKanbanFocus();
  }

  function restoreKanbanFocus() {
    if (!kanbanFocus) return;
    var key = kanbanFocus.split(':')[1];
    kanbanFocus = '';
    var grip = document.querySelector('.kcard[data-key="' + key + '"] .kcard__grip');
    if (grip) { try { grip.focus({ preventScroll: true }); } catch (e) {} }
  }

  function paintKanban(room) {
    var host = kanbanHost(room);
    var mode = viewModeOf(room);
    if (host) host.hidden = mode !== 'board';
    var list = checkListOf(room);
    if (list) list.hidden = mode === 'board';
    Array.prototype.forEach.call(document.querySelectorAll('[data-checkswitch="' + room + '"] .viewswitch__btn'), function (btn) {
      var on = btn.getAttribute('data-mode') === mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (mode === 'board') renderKanban(room, true);
  }

  function paintCheckModes() {
    CHECK_ROOMS.forEach(paintKanban);
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-checkswitch]'), function (sw) {
    sw.addEventListener('click', function (e) {
      var btn = e.target.closest('.viewswitch__btn');
      if (!btn) return;
      var room = sw.getAttribute('data-checkswitch');
      var mode = btn.getAttribute('data-mode');
      if (viewModeOf(room) === mode) return;
      VIEW_MODE[room] = mode;
      save(KEY.board, VIEW_MODE);
      paintKanban(room);
      if (mode === 'board') toast('칸반 보드 — 카드를 끌어서 칸을 옮겨 보세요');
    });
  });

  /* ── 카드 상태 옮기기: 진행 중은 check-status 행, 완료는 done ── */
  function moveCheck(room, key, status, quiet) {
    var item = findCheck(room, key);
    if (!item || item.status === status) return;
    if (!quiet) kanbanFocus = room + ':' + key;

    var rows = rowsOf(room, key);
    var stRow = newestOf(rows, 'check-status');
    var doneRow = item.seeded ? newestOf(rows, 'check') : item.row;
    var nextDone = status === 'done';

    var prevSt = stRow ? stRow.title : null;
    var prevDone = doneRow ? doneRow.done : null;
    var tempSt = null;
    var tempDone = null;
    var touchSt = status !== 'done';
    var touchDone = item.done !== nextDone;

    if (touchSt) {
      if (stRow) stRow.title = status;
      else {
        tempSt = {
          id: tmpId(), room: room, kind: 'check-status', category: key,
          title: status, done: false, author: currentAuthor, at: Date.now()
        };
        state.items.push(tempSt);
      }
    }
    if (touchDone) {
      if (doneRow) doneRow.done = nextDone;
      else {
        tempDone = {
          id: tmpId(), room: room, kind: 'check', category: key,
          title: item.title, done: nextDone, author: currentAuthor, at: Date.now()
        };
        state.items.push(tempDone);
      }
    }

    renderChecklists();
    renderPins();

    if (nextDone) {
      var landed = document.querySelector('.kcard[data-key="' + key + '"]');
      if (landed) { landed.classList.add('is-dropped'); window.setTimeout(function () { landed.classList.remove('is-dropped'); }, 400); }
      cheer(landed ? landed.querySelector('.kcard__box') : null);
    }

    state.pending += 1;
    var jobs = [];
    var temps = [];
    if (touchSt) {
      jobs.push(stRow
        ? api('?id=eq.' + encodeURIComponent(stRow.id), { method: 'PATCH', body: { title: status } })
        : api('', {
            method: 'POST',
            body: { room: room, kind: 'check-status', category: key, title: status, done: false, author: currentAuthor }
          }));
      temps.push(tempSt);
    }
    if (touchDone) {
      jobs.push(doneRow
        ? api('?id=eq.' + encodeURIComponent(doneRow.id), { method: 'PATCH', body: { done: nextDone } })
        : api('', {
            method: 'POST',
            body: { room: room, kind: 'check', category: key, title: item.title, done: nextDone, author: currentAuthor }
          }));
      temps.push(tempDone);
    }

    Promise.all(jobs).then(function (out) {
      (out || []).forEach(function (rows, i) {
        var temp = temps[i];
        if (!temp || !rows || !rows[0]) return;
        var idx = state.items.indexOf(temp);
        if (idx >= 0) state.items[idx] = norm(rows[0]);
      });
    }).catch(function () {
      if (touchSt && stRow) stRow.title = prevSt;
      if (touchDone && doneRow) doneRow.done = prevDone;
      [tempSt, tempDone].forEach(function (temp) {
        if (!temp) return;
        var idx = state.items.indexOf(temp);
        if (idx >= 0) state.items.splice(idx, 1);
      });
      toast('옮기지 못했어요 — 잠시 뒤 다시 시도해 주세요');
    }).then(function () {
      state.pending -= 1;
      save(KEY.cache, state.items);
      renderChecklists();
      renderPins();
    });
  }

  /* ── Pointer Events 드래그 (마우스 + 터치) ──
     마우스는 카드 어디를 잡아도, 터치는 손잡이(⠿)를 잡아야 시작한다.
     손잡이만 touch-action:none 이라서 손가락으로 페이지를 스크롤하는 건 그대로 된다. */
  var drag = null;

  function laneAt(x, y) {
    var el = document.elementFromPoint(x, y);
    if (!el || !el.closest) return null;
    var lane = el.closest('.kcol');
    return (lane && lane.getAttribute('data-status')) ? lane : null;
  }

  function paintLane(lane) {
    if (!drag) return;
    if (drag.lane === lane) return;
    if (drag.lane) drag.lane.classList.remove('is-over');
    drag.lane = lane;
    if (lane) lane.classList.add('is-over');
  }

  function beginDrag() {
    var d = drag;
    if (!d || !d.card || !d.card.parentNode) return false;
    var r = d.card.getBoundingClientRect();
    d.ox = d.x0 - r.left;
    d.oy = d.y0 - r.top;

    var ghost = d.card.cloneNode(true);
    ghost.classList.add('kcard--drag');
    ghost.removeAttribute('data-key');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.width = r.width + 'px';
    ghost.style.left = r.left + 'px';
    ghost.style.top = r.top + 'px';
    document.body.appendChild(ghost);

    d.ghost = ghost;
    d.card.classList.add('is-origin', 'is-lifted');
    document.body.classList.add('kdrag');
    d.active = true;
    paintLane(laneAt(d.x0, d.y0));
    return true;
  }

  function moveGhost(x, y) {
    var g = drag && drag.ghost;
    if (!g) return;
    g.style.left = (x - drag.ox) + 'px';
    g.style.top = (y - drag.oy) + 'px';
  }

  function autoScroll(y) {
    var edge = 84;
    if (y < edge) window.scrollBy(0, -Math.round((edge - y) / 5));
    else if (y > window.innerHeight - edge) window.scrollBy(0, Math.round((y - (window.innerHeight - edge)) / 5));
  }

  function endDrag() {
    var d = drag;
    if (!d) return null;
    drag = null;
    if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
    if (d.lane) d.lane.classList.remove('is-over');
    if (d.card) d.card.classList.remove('is-origin', 'is-lifted');
    document.body.classList.remove('kdrag');
    if (d.active) {
      /* 드래그 끝에 따라오는 click 이 체크박스·썸네일을 건드리지 않게 한 번만 삼킨다 */
      var swallow = function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        document.removeEventListener('click', swallow, true);
      };
      document.addEventListener('click', swallow, true);
      window.setTimeout(function () { document.removeEventListener('click', swallow, true); }, 80);
    }
    return d;
  }

  Array.prototype.forEach.call(document.querySelectorAll('.kanban'), function (host) {
    host.addEventListener('pointerdown', function (e) {
      if (typeof e.button === 'number' && e.button !== 0) return;
      var card = e.target.closest('.kcard');
      if (!card || !card.getAttribute('data-key')) return;
      var onGrip = !!e.target.closest('.kcard__grip');
      if (e.pointerType && e.pointerType !== 'mouse' && !onGrip) return;
      drag = {
        room: host.getAttribute('data-kanban'),
        key: card.getAttribute('data-key'),
        card: card,
        x0: e.clientX, y0: e.clientY,
        ox: 0, oy: 0,
        active: false, ghost: null, lane: null,
        pointerId: e.pointerId
      };
    });
  });

  window.addEventListener('pointermove', function (e) {
    if (!drag || drag.pointerId !== e.pointerId) return;
    var dx = e.clientX - drag.x0;
    var dy = e.clientY - drag.y0;
    if (!drag.active) {
      if (Math.sqrt(dx * dx + dy * dy) < 6) return;
      if (!beginDrag()) { drag = null; return; }
    }
    e.preventDefault();
    moveGhost(e.clientX, e.clientY);
    paintLane(laneAt(e.clientX, e.clientY));
    autoScroll(e.clientY);
  }, { passive: false });

  window.addEventListener('pointerup', function (e) {
    if (!drag || drag.pointerId !== e.pointerId) return;
    var d = drag;
    var status = null;
    if (d.active) {
      var lane = laneAt(e.clientX, e.clientY) || d.lane;
      status = lane ? lane.getAttribute('data-status') : null;
    }
    endDrag();
    if (status) moveCheck(d.room, d.key, status);
  });

  window.addEventListener('pointercancel', function (e) {
    if (!drag || drag.pointerId !== e.pointerId) return;
    endDrag();
  });

  /* ═══════════════════════════════════════════
     ATTACHMENTS — 집컷 피드백에 이미지 붙이기
     파일은 room='attach' 행으로만 저장해서 10초 폴링에는 실리지 않는다.
     ═══════════════════════════════════════════ */

  var ATTACH = {
    rows: (function () {
      var cached = load(KEY.attach, null);
      return (cached && typeof cached === 'object') ? cached : {};
    })(),
    busy: false,
    at: 0
  };

  function saveAttachCache() {
    try { save(KEY.attach, ATTACH.rows); } catch (e) {}
  }

  function loadAttachments(force) {
    var now = Date.now();
    if (!force && ATTACH.at && now - ATTACH.at < 45000) return Promise.resolve();
    ATTACH.at = now;
    /* ① id 목록만 가볍게 확인하고 ② 실제로 바뀌었을 때만 이미지를 받아온다 */
    return api('?select=id&room=eq.attach')
      .then(function (ids) {
        var fresh = (ids || []).map(function (r) { return r.id; }).sort().join(',');
        var known = Object.keys(ATTACH.rows).map(function (k) { return ATTACH.rows[k].id; }).sort().join(',');
        if (fresh === known) return null;
        return api('?select=*&room=eq.attach&order=created_at.asc')
          .then(function (rows) {
            var map = {};
            (rows || []).forEach(function (row) {
              var k = row.category || '';
              if (!k) return;
              map[k] = { id: row.id, url: row.title || '', at: row.created_at ? Date.parse(row.created_at) : 0 };
            });
            ATTACH.rows = map;
            saveAttachCache();
            renderChecklists();
            renderPins();
          });
      })
      .catch(function () { /* 첨부가 없어도 목록은 그대로 보여준다 */ });
  }

  function attachToItem(room, key, url) {
    var k = attachKey(room, key);
    var prev = ATTACH.rows[k] || null;
    ATTACH.rows[k] = { id: 'tmp-' + Date.now(), url: url, at: Date.now() };
    saveAttachCache();
    renderChecklists();

    state.pending += 1;
    api('', {
      method: 'POST',
      body: { room: 'attach', kind: 'check-attach', category: k, title: url, done: false, author: currentAuthor }
    }).then(function (rows) {
      if (rows && rows[0]) ATTACH.rows[k] = { id: rows[0].id, url: url, at: Date.now() };
    }).catch(function () {
      if (prev) ATTACH.rows[k] = prev;
      else delete ATTACH.rows[k];
      toast('이미지를 붙이지 못했어요 — 잠시 뒤 다시 시도해 주세요');
    }).then(function () {
      state.pending -= 1;
      saveAttachCache();
      renderChecklists();
    });
  }

  function dropAttachment(room, key) {
    var k = attachKey(room, key);
    var rec = ATTACH.rows[k];
    if (!rec) return;
    delete ATTACH.rows[k];
    saveAttachCache();
    if (String(rec.id).indexOf('tmp-') === 0) return;
    state.pending += 1;
    api('?id=eq.' + encodeURIComponent(rec.id), { method: 'DELETE', prefer: 'return=minimal' })
      .catch(function () { ATTACH.rows[k] = rec; })
      .then(function () {
        state.pending -= 1;
        saveAttachCache();
      });
  }

  /* 긴 변 1100px부터 단계적으로 줄여 240KB 아래로 — 폴링이 아니라 한 번만 받는다 */
  function shrinkImage(file, cb) {
    if (!/^image\//.test(file.type)) { cb(null, '이미지 파일만 붙일 수 있어요'); return; }
    if (file.size > 12 * 1024 * 1024) { cb(null, '12MB보다 큰 파일은 붙이기 어려워요'); return; }
    var reader = new FileReader();
    reader.onerror = function () { cb(null, '이미지를 읽지 못했어요'); };
    reader.onload = function () {
      var raw = String(reader.result || '');
      var img = new Image();
      img.onerror = function () { cb(null, '이 브라우저에서 열 수 없는 이미지예요'); };
      img.onload = function () {
        var steps = [[1100, .74], [900, .66], [720, .58], [560, .5]];
        var out = raw;
        var w0 = img.width || 0;
        var h0 = img.height || 0;
        if (!w0 || !h0) { cb(null, '이미지 크기를 읽지 못했어요'); return; }
        for (var i = 0; i < steps.length; i++) {
          var w = Math.min(steps[i][0], w0);
          var h = Math.max(1, Math.round(h0 * (w / w0)));
          var cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          var cx = cv.getContext('2d');
          cx.fillStyle = '#FFFFFF';
          cx.fillRect(0, 0, w, h);
          cx.drawImage(img, 0, 0, w, h);
          out = cv.toDataURL('image/jpeg', steps[i][1]);
          if (out.length < 240000) break;
        }
        if (out.length > 700000) { cb(null, '이미지가 너무 커요 — 조금 작게 잘라 주세요'); return; }
        cb(out, null);
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  }

  function takeImages(list) {
    var files = Array.prototype.slice.call(list || []).filter(function (f) {
      return /^image\//.test(f.type || '');
    }).slice(0, 3);
    var zone = document.getElementById('zipDrop');
    if (!files.length) {
      toast('이미지 파일만 붙일 수 있어요');
      return;
    }
    if (zone) zone.classList.add('is-busy');
    var left = files.length;
    files.forEach(function (file) {
      shrinkImage(file, function (url, err) {
        left -= 1;
        if (!left && zone) zone.classList.remove('is-busy');
        if (!url) { toast(err || '이미지를 읽지 못했어요'); return; }
        var name = String(file.name || '').replace(/\.[a-z0-9]+$/i, '').trim().slice(0, 80) || '레퍼런스 이미지';
        addCheckItem('zipcut', name, url);
        toast('레퍼런스를 피드백에 붙였어요 🖼️');
      });
    });
  }

  (function bindDropzone() {
    var zone = document.getElementById('zipDrop');
    var input = document.getElementById('zipDropInput');
    if (!zone || !input) return;
    var card = zone.closest('.card') || zone;

    function hasFiles(dt) {
      var types = dt && dt.types;
      if (!types) return false;
      for (var i = 0; i < types.length; i++) { if (types[i] === 'Files') return true; }
      return false;
    }
    function isLinkDrag(dt) {
      var types = dt && dt.types;
      if (!types) return false;
      for (var i = 0; i < types.length; i++) {
        if (types[i] === 'text/uri-list' || types[i] === 'text/plain') return true;
      }
      return false;
    }
    function over(on) { zone.classList.toggle('is-over', !!on); }

    var depth = 0;
    card.addEventListener('dragenter', function (e) {
      if (!hasFiles(e.dataTransfer) && !isLinkDrag(e.dataTransfer)) return;
      e.preventDefault();
      depth += 1;
      over(true);
    });
    card.addEventListener('dragover', function (e) {
      if (!hasFiles(e.dataTransfer) && !isLinkDrag(e.dataTransfer)) return;
      e.preventDefault();
      try { e.dataTransfer.dropEffect = 'copy'; } catch (err) {}
      over(true);
    });
    card.addEventListener('dragleave', function () {
      depth = Math.max(0, depth - 1);
      if (!depth) over(false);
    });
    card.addEventListener('drop', function (e) {
      var dt = e.dataTransfer;
      if (!dt) return;
      if (hasFiles(dt)) {
        e.preventDefault();
        depth = 0;
        over(false);
        takeImages(dt.files);
        return;
      }
      var text = '';
      try { text = dt.getData('text/uri-list') || dt.getData('text/plain') || ''; } catch (err) { text = ''; }
      text = String(text || '').split('\n')[0].trim();
      if (!text) return;
      e.preventDefault();
      depth = 0;
      over(false);
      addCheckItem('zipcut', text.slice(0, 80));
      toast('링크를 피드백에 담았어요 🔗');
    });

    zone.addEventListener('click', function (e) {
      if (e.target === input) return;
      input.click();
    });
    zone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        input.click();
      }
    });
    input.addEventListener('change', function () {
      if (!input.files || !input.files.length) return;
      takeImages(input.files);
      input.value = '';
    });
  })();

  /* ── 첨부 썸네일 + 라이트박스 ── */
  function thumbBtn(url, cls) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('aria-label', '첨부 이미지 크게 보기');
    var img = document.createElement('img');
    img.src = url;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    b.appendChild(img);
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      openLightbox(url);
    });
    return b;
  }

  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightboxImg');

  function openLightbox(url) {
    if (!lightbox || !lightboxImg || !url) return;
    lightboxImg.src = url;
    lightbox.hidden = false;
  }
  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    lightboxImg.removeAttribute('src');
  }
  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox || e.target.id === 'lightboxClose') closeLightbox();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeLightbox();
  });

  /* ── date ideas ──────────────────────────── */
  var activeCat = 'all';
  var ideaList = document.getElementById('dateList');
  var ideaEmpty = document.getElementById('dateEmpty');
  var lastIdeaSig = null;
  var IDEA_EDITING = false;   // 문구를 고치는 중이면 목록을 다시 그리지 않는다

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
    if (IDEA_EDITING && !force) return;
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
      txt.title = '눌러서 고치기';
      txt.addEventListener('click', function () { startIdeaEdit(idea, li); });

      var tag = document.createElement('span');
      tag.className = 'idea__tag';
      tag.textContent = idea.category || '기타';

      var edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'idea__edit';
      edit.setAttribute('aria-label', '수정');
      edit.title = '수정';
      edit.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13.2 3.6l3.2 3.2M3.2 16.8l.9-3.7 8.2-8.2a1.4 1.4 0 0 1 2 0l.8.8a1.4 1.4 0 0 1 0 2l-8.2 8.2-3.7.9z"/></svg>';
      edit.addEventListener('click', function () { startIdeaEdit(idea, li); });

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
      li.appendChild(edit);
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

  function startIdeaEdit(idea, li) {
    if (IDEA_EDITING || !li) return;
    var txt = li.querySelector('.idea__text');
    if (!txt) return;

    IDEA_EDITING = true;
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'idea__edit-field';
    input.maxLength = 60;
    input.value = idea.title;
    input.setAttribute('aria-label', '아이디어 수정');

    txt.textContent = '';
    txt.appendChild(input);
    input.focus();
    input.select();

    var done = false;
    function finish(saveIt) {
      if (done) return;
      done = true;
      IDEA_EDITING = false;
      var value = input.value.trim();
      if (saveIt && value && value !== idea.title) renameIdea(idea, value);
      else renderIdeas(true);
    }

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', function () { finish(true); });
  }

  function renameIdea(idea, title) {
    var idx = findIndexById(idea.id);
    if (idx < 0) return;
    var row = state.items[idx];
    var prev = row.title;
    row.title = title;
    renderIdeas(true);
    renderPins();

    state.pending += 1;
    api('?id=eq.' + encodeURIComponent(row.id), { method: 'PATCH', body: { title: title } })
      .catch(function () {
        row.title = prev;
        toast('수정을 저장하지 못했어요 — 잠시 뒤 다시 시도해 주세요');
      })
      .then(function () {
        state.pending -= 1;
        save(KEY.cache, state.items);
        renderIdeas(true);
        renderPins();
      });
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

  function shortTitle(s) {
    s = String(s || '');
    return s.length > 22 ? s.slice(0, 21) + '…' : s;
  }

  function pinCopy(key) {
    if (key === 'project') {
      var p = checkCount('project');
      var open = checkModel('project').filter(function (i) { return !i.done; });
      var body;
      if (!p.total) {
        body = '체크리스트가 비어 있어요. 아래에서 첫 할 일을 적어보세요.';
      } else if (!open.length) {
        body = '시안·목업·원물 표기까지 모두 확인 완료. 이제 양산 일정만 남았어요.';
      } else if (open.length <= 2) {
        body = '남은 건 ' + open.map(function (i) { return shortTitle(i.title); }).join(' · ') + ' — 아래에서 마무리해요.';
      } else {
        body = '한 걸음씩 정리 중이에요. 남은 ' + open.length + '개는 아래 체크리스트에서 볼 수 있어요.';
      }
      return { meta: '체크 ' + p.done + ' / ' + p.total + ' 완료', body: body };
    }
    if (key === 'trip') {
      var t = checkCount('trip');
      var when = ddayLabel();
      var head = when === 'D-DAY' ? 'D-DAY · ' : when + ' · ';
      return {
        meta: '준비 ' + t.done + ' / ' + t.total + ' 완료',
        body: head + '12.18 11:00 출발 · T2 라운지 · 호텔 니코 3박 · 마지막 날 교토 데이트립.'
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
     OFFICE MAP — rooms, members, articulated rigs
     Everything here is driven by ROOMS / FLOOR / MEMBERS above: a new
     person or hall is a config entry, never a copy of this code.
     ════════════════════════════════════════ */

  var mapEl = document.getElementById('map');
  var askPop = document.getElementById('askPop');
  var askForm = document.getElementById('askForm');
  var askInput = document.getElementById('askInput');
  var askWho = null;

  /* six layers, back to front: the far arm/leg tuck behind the body,
     the near ones in front, the head always on top of the collar */
  var RIG_ORDER = ['arm-l', 'leg-l', 'torso', 'leg-r', 'head', 'arm-r'];
  var RIG_PIVOT = { 'arm-l': 'arm_l', 'arm-r': 'arm_r', 'leg-l': 'leg_l', 'leg-r': 'leg_r', head: 'head' };
  var STRIDE = 1.04;      // body-heights of travel per full gait cycle
  var LEG_SWING = 22, ARM_SWING = 18, HEAD_TILT = 2.5;

  /* ── motion tuning (Disney 12 principles, in numbers) ──────────────
     ARM_OUT: arms hang a hair away from the body instead of clipping it.
     ARM_FLARE: extra outward swing at the passing pose, so the hand travels
       an arc instead of a straight pendulum line over the hip.
     STEP_CONTACT: footfall squash. Paired with a 0.42× lift at the pass and
       volume-preserved (sx = 1/sy), it reads as weight, not as scaling.
     SPRING_*: secondary motion for head + arms. ζ ≈ 0.26 puts 2–3 visible
       oscillations after a stop or a landing, then rests. */
  var ARM_OUT = 1.7, ARM_FLARE = 3.6, STEP_CONTACT = 0.055;
  var SPRING_OMEGA = 2 * Math.PI * 2.6, SPRING_ZETA = 0.26;
  var WALK_EASE = 'cubic-bezier(.36, .02, .22, 1)';   // slow-in, then a clean slow-out
  var ROAM_EASE = 'cubic-bezier(.30, .05, .30, 1)';
  var ANTICIPATE_MS = 112;                            // crouch before a tapped walk
  var HOP_MS = 960;

  function newSpring() { return { x: 0, v: 0 }; }

  /* semi-implicit Euler, sub-stepped so a 35 fps pose rate doesn't bleed the
     oscillation away; a dropped frame must not launch the spring */
  function stepSpring(sp, dt, omega, zeta) {
    if (!sp || (!sp.x && !sp.v)) return 0;
    var n = Math.min(4, Math.max(1, Math.ceil(dt / 0.012)));
    var h = dt / n;
    for (var i = 0; i < n; i++) {
      var acc = -omega * omega * sp.x - 2 * zeta * omega * sp.v;
      sp.v += acc * h;
      sp.x += sp.v * h;
    }
    /* sub-degree stability: park the spring the moment it stops mattering,
       so a standing rig never shimmers at 0.01° */
    if (Math.abs(sp.x) < 0.02 && Math.abs(sp.v) < 0.4) { sp.x = 0; sp.v = 0; }
    return sp.x;
  }

  /* an impulse on the head and arms, in the direction the body lags toward */
  function kickLag(st, dir, scale) {
    if (!st || !st.lag) return;
    var k = (scale === undefined ? 1 : scale) * (dir || 0);
    st.lag.v += 46 * k;
    if (st.armLag) st.armLag.v += 76 * k;
  }

  /* ── build the six-part rig ─────────────── */
  function buildPart(m, part) {
    var pic = document.createElement('picture');
    pic.className = 'rig__part rig__part--' + part;
    pic.setAttribute('data-part', part);
    var pv = RIG_PIVOT[part] ? m.pivots[RIG_PIVOT[part]] : null;
    if (pv) pic.style.transformOrigin = (pv[0] * 100).toFixed(2) + '% ' + (pv[1] * 100).toFixed(2) + '%';
    var src = document.createElement('source');
    src.type = 'image/webp';
    src.srcset = m.rig + '/' + part + '.webp';
    var img = document.createElement('img');
    img.src = m.rig + '/' + part + '.png';
    img.alt = '';
    img.width = m.canvas[0];
    img.height = m.canvas[1];
    img.decoding = 'async';
    img.draggable = false;
    pic.appendChild(src);
    pic.appendChild(img);
    return pic;
  }

  function buildRig(m) {
    var rig = document.createElement('span');
    rig.className = 'rig';
    rig.setAttribute('aria-hidden', 'true');
    rig.style.setProperty('--rig-w', m.canvas[0]);
    rig.style.setProperty('--rig-h', m.canvas[1]);
    var frame = document.createElement('span');
    frame.className = 'rig__frame';
    RIG_ORDER.forEach(function (part) { frame.appendChild(buildPart(m, part)); });
    rig.appendChild(frame);
    return rig;
  }

  /* ── build one character button from a member entry ── */
  function buildCharaEl(m) {
    var el = document.createElement('button');
    el.type = 'button';
    el.className = 'chara chara--' + m.tone + (m.kind === 'person' ? ' chara--rig' : ' chara--solo');
    el.setAttribute('data-chara', m.id);
    el.setAttribute('data-kind', m.kind);
    el.style.setProperty('--chara-w', m.width + '%');
    el.setAttribute('aria-label', m.kind === 'person'
      ? m.id + ' 캐릭터 — 인사 걸기'
      : (m.name || m.id) + ' — 피클 비서에게 무엇이든 부탁하기');

    var spot = FLOOR[m.start] || FLOOR.hub;
    el.style.left = spot.x + '%';
    el.style.top = spot.y + '%';

    if (m.kind === 'person') {
      var pill = document.createElement('span');
      pill.className = 'chara__pill';
      pill.setAttribute('aria-hidden', 'true');
      pill.innerHTML = '<span class="chara__dot"></span><span class="chara__name"></span><span class="chara__mood"></span>';
      pill.querySelector('.chara__name').textContent = m.id;

      var bubble = document.createElement('span');
      bubble.className = 'chara__bubble';
      bubble.setAttribute('data-role', 'bubble');
      bubble.setAttribute('aria-hidden', 'true');
      bubble.textContent = m.seed;

      var body = document.createElement('span');
      body.className = 'chara__body';
      body.appendChild(buildRig(m));

      var shadow = document.createElement('span');
      shadow.className = 'chara__shadow';
      shadow.setAttribute('aria-hidden', 'true');

      el.appendChild(pill);
      el.appendChild(bubble);
      el.appendChild(body);
      el.appendChild(shadow);
    } else {
      var tag = document.createElement('span');
      tag.className = 'pickle__tag';
      tag.setAttribute('aria-hidden', 'true');
      tag.textContent = m.name || m.id;

      var pbody = document.createElement('span');
      pbody.className = 'chara__body';
      var pimg = document.createElement('img');
      pimg.className = 'chara__img';
      pimg.src = m.img;
      pimg.alt = '';
      pimg.width = m.canvas[0];
      pimg.height = m.canvas[1];
      pimg.decoding = 'async';
      pbody.appendChild(pimg);

      var pshadow = document.createElement('span');
      pshadow.className = 'chara__shadow';
      pshadow.setAttribute('aria-hidden', 'true');

      el.appendChild(tag);
      el.appendChild(pbody);
      el.appendChild(pshadow);
    }
    bindChara(el, m);
    return el;
  }

  /* one hop, driven from JS so the landing can kick the secondary springs
     at the same instant the body squashes */
  function jump(who, el) {
    if (!el) return;
    if (reduceMotion) return;
    el.classList.remove('is-hop', 'is-settling');
    void el.offsetWidth;
    el.classList.add('is-hop');
    window.clearTimeout(el.__hopTimer);
    el.__hopTimer = window.setTimeout(function () { el.classList.remove('is-hop'); }, HOP_MS + 40);
    var st = roam[who];
    if (!st) return;
    /* 9%: the crouch; 30%: the leap. Head and arms trail behind each beat. */
    window.setTimeout(function () { kickLag(st, 1, 0.62); }, 92);
    window.setTimeout(function () { kickLag(st, -1, 1.2); }, Math.round(HOP_MS * 0.63));
  }

  function bindChara(el, m) {
    el.addEventListener('click', function () {
      jump(m.id, el);

      /* the assistant: hand it a job */
      if (m.kind !== 'person') {
        if (!askPop.hidden && askWho === m.id) { closeAsk(); return; }
        if (!askPop.hidden) closeAsk(false);
        var pt = centerOf(el) || { x: window.innerWidth / 2, y: window.innerHeight * 0.62 };
        confetti.burst(pt.x, pt.y);
        toast('콜리가 도와드릴게요 🫧');
        openAsk(m.id);
        return;
      }

      /* people: a hop, a wave and a playful line — never the task popover */
      if (!askPop.hidden) closeAsk(false);
      var st = roam[m.id];
      if (!st) return;
      var lines = ['오사카 ' + ddayLabel() + ' ✈️'].concat(m.lines || []);
      var line = lines[st.line % lines.length];
      st.line += 1;
      st.sayUntil = Date.now() + 3800;
      setBubble(m.id, line, true);
      peekBubble(m.id, 4200);
      st.waveUntil = nowMs() + 1700;
      window.clearTimeout(st.sayTimer);
      st.sayTimer = window.setTimeout(function () {
        st.sayUntil = 0;
        setBubble(m.id, moodValue(m.id), true);
      }, 3800);
    });

    el.addEventListener('mouseenter', function () { var st = roam[m.id]; if (st) st.hover = true; });
    el.addEventListener('mouseleave', function () { var st = roam[m.id]; if (st) st.hover = false; });
    el.addEventListener('focus', function () { var st = roam[m.id]; if (st) st.hover = true; });
    el.addEventListener('blur', function () { var st = roam[m.id]; if (st) st.hover = false; });
  }

  function nowMs() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  function buildMapCharacters() {
    var host = document.getElementById('mapChars');
    if (!host) return;
    host.textContent = '';
    MEMBERS.forEach(function (m) { host.appendChild(buildCharaEl(m)); });
    applyRoom();
  }

  /* ── room bar: hall chip + a quiet hint that the world can grow ── */
  function applyRoom() {
    Array.prototype.forEach.call(document.querySelectorAll('.pin[data-pin]'), function (pin) {
      pin.hidden = activeRoom.pins.indexOf(pin.getAttribute('data-pin')) < 0;
    });
    var card = document.querySelector('.mapcard');
    if (card) card.setAttribute('data-room', activeRoom.id);
  }

  function buildRoomBar() {
    var host = document.getElementById('roomBar');
    if (!host) return;
    host.textContent = '';
    ROOMS.filter(function (r) { return r.ready; }).forEach(function (room) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'roombar__chip' + (room.id === activeRoom.id ? ' is-active' : '');
      chip.setAttribute('data-room', room.id);
      chip.setAttribute('aria-pressed', room.id === activeRoom.id ? 'true' : 'false');
      chip.title = room.name + ' · ' + room.hint;
      var dot = document.createElement('span');
      dot.className = 'roombar__dot';
      chip.appendChild(dot);
      chip.appendChild(document.createTextNode(room.name + (room.hall ? ' · ' + room.hall : '')));
      chip.addEventListener('click', function () {
        if (room.id === activeRoom.id) { toast(room.name + ' · ' + room.hint); return; }
        activeRoom = room;
        buildRoomBar();
        applyRoom();
      });
      host.appendChild(chip);
    });
    var add = document.createElement('button');
    add.type = 'button';
    add.className = 'roombar__add';
    add.textContent = '+ 방 확장';
    add.title = '새 호실은 준비 중이에요';
    add.addEventListener('click', function () {
      var next = ROOMS.filter(function (r) { return !r.ready; })[0];
      toast((next ? next.name + '은' : '새 호실은') + ' 아직 준비 중이에요 🌱');
    });
    host.appendChild(add);
  }

  /* ── mood bubbles on the map ───────────── */
  function setBubble(who, value, pop) {
    var st = roam[who];
    if (!st || !st.bubble) return;
    if (st.bubble.textContent === value) return;
    st.bubble.textContent = value;
    if (pop) {
      st.bubble.classList.remove('is-pop');
      void st.bubble.offsetWidth;
      st.bubble.classList.add('is-pop');
    }
  }

  function peekBubble(who, ms) {
    var st = roam[who];
    if (!st) return;
    st.openUntil = nowMs() + (ms || 6000);
  }

  function renderCharaMoods() {
    PEOPLE.forEach(function (m) {
      var st = roam[m.id];
      if (!st || !st.el) return;
      var value = moodValue(m.id);
      var bits = moodSplit(value);
      if (st.pillMood && st.pillMood.textContent !== (bits.emoji || '')) {
        st.pillMood.textContent = bits.emoji || '';
      }
      if (st.sayUntil && Date.now() < st.sayUntil) return;
      if (st.lastMood === value) return;
      var first = st.lastMood === undefined;
      st.lastMood = value;
      setBubble(m.id, value, !first);
      /* the first server value after boot just fills the pill; later changes
         announce themselves for 6s, then fold back into the pill */
      if (!first && nowMs() - (st.primedAt || 0) > 8000) peekBubble(m.id, 6000);
    });
  }

  function startChara(m) {
    var el = document.querySelector('.chara[data-chara="' + m.id + '"]');
    if (!el) return null;
    var spot = FLOOR[m.start] || FLOOR.hub;
    var parts = {};
    Array.prototype.forEach.call(el.querySelectorAll('[data-part]'), function (p) {
      parts[p.getAttribute('data-part')] = p;
    });
    var st = roam[m.id] = {
      m: m, el: el,
      bubble: el.querySelector('[data-role="bubble"]'),
      pill: el.querySelector('.chara__pill'),
      pillMood: el.querySelector('.chara__mood'),
      rig: el.querySelector('.rig'),
      frame: el.querySelector('.rig__frame'),
      parts: parts,
      x: spot.x, y: spot.y, step: 0, paused: false,
      timer: null, sayTimer: null, sayUntil: 0, line: 0,
      phase: 0, amp: 0, lastRect: null, waveUntil: 0, openUntil: 0,
      lag: newSpring(), armLag: newSpring(), lastNow: 0, wasMoving: false,
      contact: 0, dir: 1, anticTimer: null, settleTimer: null,
      hover: false, isOpen: false, lastMood: undefined, primedAt: nowMs(),
      seed: Math.random() * 6.28, z: 0
    };
    el.style.left = st.x + '%';
    el.style.top = st.y + '%';
    el.classList.remove('is-walking');
    var layer = document.getElementById('mapBubbles');
    if (layer && st.bubble && st.bubble.parentNode !== layer) layer.appendChild(st.bubble);
    positionBubble(m.id, 0);
    if (m.kind !== 'person') return st;
    setBubble(m.id, moodValue(m.id), false);
    renderCharaMoods();
    if (reduceMotion) return st;
    st.timer = window.setTimeout(function () { walkStep(m.id); }, m.delay || 800);
    return st;
  }

  function bubbleHeightPct(who) {
    var st = roam[who];
    if (!st || !st.el || !mapEl) return 19;
    var mr = mapEl.getBoundingClientRect();
    if (!mr.height) return 19;
    return (st.el.offsetHeight / mr.height) * 100;
  }

  function pillHeightPct(who) {
    var st = roam[who];
    if (!st || !st.pill || !mapEl) return 0;
    var mr = mapEl.getBoundingClientRect();
    if (!mr.height) return 0;
    return (st.pill.offsetHeight / mr.height) * 100;
  }

  function positionBubble(who, dur) {
    var st = roam[who];
    if (!st || !st.bubble) return;
    if (dur !== undefined) st.bubble.style.transitionDuration = dur + 'ms';
    st.bubble.style.left = st.x + '%';
    st.bubble.style.top = (st.y - bubbleHeightPct(who) - pillHeightPct(who)) + '%';
  }

  function walkStep(who) {
    var st = roam[who];
    if (!st || !st.el || st.paused || st.m.kind !== 'person') return;
    var m = st.m;
    var spot = FLOOR[m.route[st.step % m.route.length]];
    st.step += 1;
    if (!spot) return;
    var tx = +(spot.x + (Math.random() - 0.5) * 2.2).toFixed(2);
    var ty = +(spot.y + (Math.random() - 0.5) * 1.4).toFixed(2);
    var dx = tx - st.x;
    var dy = ty - st.y;
    var dur = Math.max(850, Math.round(Math.sqrt(dx * dx + dy * dy) * m.speed));
    st.x = tx; st.y = ty;
    st.el.style.transitionTimingFunction = ROAM_EASE;
    st.el.style.transitionDuration = dur + 'ms';
    st.el.classList.toggle('is-left', dx < -0.3);
    st.el.classList.add('is-walking');
    st.el.style.left = tx + '%';
    st.el.style.top = ty + '%';
    positionBubble(who, dur);
    window.clearTimeout(st.timer);
    st.timer = window.setTimeout(function () {
      st.el.classList.remove('is-walking', 'is-anticipating');
      if (st.paused) return;
      var w = m.wait;
      /* idle must stay long enough for the follow-through to die out:
         ~300ms is the floor, the config waits are longer */
      var pause = Math.max(340, Math.round(w[0] + Math.random() * (w[1] - w[0])));
      st.timer = window.setTimeout(function () { walkStep(who); }, pause);
    }, dur + 140);
  }

  /* ── the rig: joint angles every frame, from how far the feet travelled ── */
  function setAngle(st, name, deg) {
    var el = st.parts[name];
    if (!el) return;
    var q = Math.round(deg * 20) / 20;
    if (el.__deg === q) return;
    el.__deg = q;
    el.style.transform = 'rotate(' + q + 'deg)';
  }

  function poseRig(st, r, now) {
    var dt = st.lastNow ? (now - st.lastNow) / 1000 : 0.016;
    st.lastNow = now;
    if (dt > 0.05) dt = 0.05;   /* a stalled tab must not fling the springs */
    if (dt < 0) dt = 0;

    var dx = st.lastRect ? r.left - st.lastRect.left : 0;
    var dy = st.lastRect ? r.top - st.lastRect.top : 0;
    st.lastRect = { left: r.left, top: r.top };
    var dist = Math.sqrt(dx * dx + dy * dy);
    var h = r.height || 150;

    var moving = dist > (st.wasMoving ? 0.25 : 0.4);   // hysteresis: no flicker at rest
    if (dx < -0.15) st.dir = -1;
    else if (dx > 0.15) st.dir = 1;
    st.amp += ((moving ? 1 : 0) - st.amp) * (moving ? 0.26 : 0.13);
    if (st.amp < 0.004) st.amp = 0;
    if (st.amp > 0.996) st.amp = 1;

    /* the two jolts that need follow-through: pushing off (the head falls
       behind the body) and pulling up (the head carries on a beat longer) */
    if (moving && !st.wasMoving) kickLag(st, -st.dir, 0.9);
    if (!moving && st.wasMoving) kickLag(st, st.dir, 0.85);
    st.wasMoving = moving;

    /* head lags on a stiff spring, arms on a softer one — the offset between
       the two is the overlap that keeps a stop from looking pasted on */
    var lagD = stepSpring(st.lag, dt, SPRING_OMEGA, SPRING_ZETA);
    var armD = stepSpring(st.armLag, dt, SPRING_OMEGA * 0.78, SPRING_ZETA + 0.02);

    st.phase += (dist / (h * STRIDE)) * Math.PI * 2;
    if (st.phase > 6283) st.phase %= Math.PI * 2;   /* keep sin() precise on long walks */
    /* every footfall is a small collision: pass it on as a tiny impulse */
    var contact = Math.floor(st.phase / Math.PI);
    if (contact !== st.contact) {
      st.contact = contact;
      if (st.amp > 0.5) kickLag(st, st.dir, 0.15 * st.amp);
    }

    var a = st.amp, s = Math.sin(st.phase), c = Math.cos(st.phase);
    var idle = 1 - a;
    var t = now / 1000 + st.seed;
    var breath = Math.sin(t * 1.15) * idle;
    var slow = (1 - Math.cos(t * 0.62)) * 0.5 * idle;   /* 0..1 over ~10s */

    /* arms: swing, plus an outward bias and a flare at the passing pose so the
       hand follows an arc; nothing is ever allowed to swing across the face */
    var flare = ARM_FLARE * a * Math.abs(s);
    var legL = LEG_SWING * a * s + 0.6 * breath;
    var legR = -LEG_SWING * a * s - 0.6 * breath;
    var armL = -ARM_SWING * a * s - 1.3 * breath + ARM_OUT * a + flare + armD * 0.7;
    var armR = ARM_SWING * a * s + 1.3 * breath - ARM_OUT * a - flare + armD * 0.7;
    var headT = HEAD_TILT * a * Math.sin(st.phase * 2) + 1.1 * breath + lagD;
    /* alive idle: a slow lobe every ~19s, read as an occasional glance */
    var lobe = Math.max(0, Math.sin(t * 0.33));
    headT += lobe * lobe * 2.2 * idle;

    /* greeting wave: the near arm swings up beside the head and waggles */
    var wave = st.waveUntil > now
      ? Math.sin(Math.PI * Math.min(1, Math.max(0, (st.waveUntil - now) / 1700)))
      : 0;
    if (wave > 0.002) {
      var waggle = Math.sin(t * 15) * 9;
      armR = armR * (1 - wave) + (-96 + waggle) * wave;
      headT = headT * (1 - wave) - 2.6 * wave;
      legL *= (1 - wave);
      legR *= (1 - wave);
    }

    setAngle(st, 'leg-l', legL);
    setAngle(st, 'leg-r', legR);
    setAngle(st, 'arm-l', armL);
    setAngle(st, 'arm-r', armR);
    setAngle(st, 'head', headT);

    if (st.frame) {
      /* weight: squash on the plant, a little lift at the pass, and a breath
         at rest — always with sx = 1/sy so area (and therefore volume) holds */
      var plant = c * c, pass = s * s;
      var sy = 1 - STEP_CONTACT * a * plant + STEP_CONTACT * 0.42 * a * pass;
      sy -= 0.008 * idle * (1 - Math.cos(t * 1.15)) * 0.5;
      var sx = 1 / sy;
      var bounce = -3 * a * Math.abs(s) + (0.9 + 0.7 * slow) * idle * Math.sin(t * 1.15);
      var roll = 0.7 * a * c - lagD * 0.22;
      var tf = 'translate3d(0,' + bounce.toFixed(2) + 'px,0) rotate(' + roll.toFixed(2)
        + 'deg) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')';
      if (st.frame.__tf !== tf) { st.frame.__tf = tf; st.frame.style.transform = tf; }
    }
  }

  /* ── 2.5D depth sorter + rig tick (one rAF, ~35 fps) ─────────────
     Every furniture cutout sits at z = its floor-contact y% × 10.
     Each frame the characters take the z of their own feet, so walking
     up (behind a desk, sofa, table, front wall) puts them under it and
     walking down puts them back in front. */
  var depthStamp = 0;

  function depthTick(ts) {
    window.requestAnimationFrame(depthTick);
    if (ts - depthStamp < 28) return;
    depthStamp = ts;
    if (!mapEl) return;
    var mr = mapEl.getBoundingClientRect();
    if (!mr.height) return;
    var left = Object.keys(roam);
    for (var i = 0; i < left.length; i++) {
      var st = roam[left[i]];
      if (!st || !st.el) continue;
      var r = st.el.getBoundingClientRect();
      var z = Math.round((r.bottom - mr.top) / mr.height * 1000);
      if (st.z !== z) { st.z = z; st.el.style.zIndex = z; }
      if (st.rig && !reduceMotion) poseRig(st, r, ts);
      if (st.bubble) {
        /* a walking character can slide past a still cursor: don't leave the
           bubble stuck open because mouseleave never fired */
        if (st.hover && !st.el.matches(':hover')) st.hover = false;
        var open = st.hover || (st.openUntil > ts);
        if (open !== st.isOpen) { st.isOpen = open; st.bubble.classList.toggle('is-open', open); }
      }
    }
  }
  buildMapCharacters();
  buildRoomBar();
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
    if (st.m && st.m.kind !== 'person') return;
    var cfg = (st.m && st.m.speed) ? st.m : { speed: 90 };
    var dx = tx - st.x;
    var dy = ty - st.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    window.clearTimeout(st.timer);
    window.clearTimeout(st.anticTimer);
    st.paused = false;
    st.holdUntil = 0;
    st.el.classList.remove('is-settling');
    if (reduceMotion || dist < 0.6) {
      st.x = tx;
      st.y = ty;
      st.el.style.left = tx + '%';
      st.el.style.top = ty + '%';
      positionBubble(who, 0);
      return;
    }
    /* anticipation: the body crouches for ~100ms and faces the target before
       it commits; the step itself then eases in and settles into arrival */
    if (dx < -0.3) st.el.classList.add('is-left');
    else if (dx > 0.3) st.el.classList.remove('is-left');
    st.el.classList.remove('is-anticipating');
    void st.el.offsetWidth;
    st.el.classList.add('is-anticipating');
    st.anticTimer = window.setTimeout(function () {
      st.el.classList.remove('is-anticipating');
      startWalkTo(st, who, tx, ty, dist, cfg);
    }, ANTICIPATE_MS);
  }

  function startWalkTo(st, who, tx, ty, dist, cfg) {
    var dx = tx - st.x;
    var dur = Math.max(420, Math.round(dist * cfg.speed));
    st.x = tx;
    st.y = ty;
    st.el.style.transitionTimingFunction = WALK_EASE;
    st.el.style.transitionDuration = dur + 'ms';
    st.el.classList.add('is-walking');
    st.el.style.left = tx + '%';
    st.el.style.top = ty + '%';
    positionBubble(who, dur);
    window.clearTimeout(st.timer);
    st.timer = window.setTimeout(function () {
      st.el.classList.remove('is-walking');
      /* arrival settle: two damped bounces, plus a nudge to the springs so the
         head and arms come to rest a beat after the feet do */
      st.el.classList.remove('is-settling');
      void st.el.offsetWidth;
      st.el.classList.add('is-settling');
      window.clearTimeout(st.settleTimer);
      st.settleTimer = window.setTimeout(function () { st.el.classList.remove('is-settling'); }, 480);
      kickLag(st, st.dir, 0.9);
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
    paintCheckModes();
    renderAll();
    refresh(false);
    startPolling();
    loadAttachments();
    MEMBERS.forEach(function (m) { startChara(m); });
  }

  buildMemberChrome();
  setupFaces();
  buildMoodChips();
  paintChrome();
  paintAuthor();
  paintCheckModes();
  renderAll();

  if (html.classList.contains('is-unlocked')) {
    paintDots();
    startApp();
  }
})();
