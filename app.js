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
  }

  Array.prototype.forEach.call(document.querySelectorAll('#authorToggle .author__btn'), function (btn) {
    btn.addEventListener('click', function () {
      currentAuthor = btn.getAttribute('data-author');
      save(KEY.author, currentAuthor);
      paintAuthor();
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

  function renderNotes(force) {
    var all = noteRows();
    var sig = signature(all) + (state.loaded ? '#1' : '#0');
    if (!force && sig === lastNoteSig) return;
    lastNoteSig = sig;

    noteList.textContent = '';
    all.forEach(function (note) {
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
    memoEmpty.hidden = !state.loaded || all.length !== 0;
  }

  var memoText = document.getElementById('memoText');
  var memoCount = document.getElementById('memoCount');
  memoText.addEventListener('input', function () {
    memoCount.textContent = memoText.value.length + ' / 500';
  });

  document.getElementById('memoForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = memoText.value.trim();
    if (!v) { memoText.focus(); return; }
    var temp = {
      id: 'tmp-' + Date.now(), room: 'memo', kind: 'memo', category: '',
      title: v, done: false, author: currentAuthor, at: Date.now()
    };
    state.items.unshift(temp);
    memoText.value = '';
    memoCount.textContent = '0 / 500';
    renderNotes(true);
    renderPins();
    memoText.focus();

    state.pending += 1;
    api('', {
      method: 'POST',
      body: { room: 'memo', kind: 'memo', category: '', title: v, done: false, author: currentAuthor }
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

  /* ── boot ────────────────────────────────── */
  function renderAll(soft) {
    renderChecklists();
    renderIdeas(!soft);
    renderNotes(!soft);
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
  }

  paintChrome();
  paintAuthor();
  renderAll();

  if (html.classList.contains('is-unlocked')) {
    paintDots();
    startApp();
  }
})();
