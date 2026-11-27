/* ═══════════════════════════════════════════
   스튜디오 공구일구 — app
   static, zero build, localStorage persistence
   ═══════════════════════════════════════════ */
(function () {
  'use strict';

  var PASSCODE = '0919';
  var KEY = {
    unlocked: 'co.unlocked',
    project: 'co.prep.project.v1',
    trip: 'co.prep.trip.v1',
    dates: 'co.dates.v1',
    notes: 'co.notes.v1'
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
  function stamp(ts) {
    var d = new Date(ts);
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
  }

  tabs.forEach(function (t) {
    t.addEventListener('click', function () { goTo(t.getAttribute('data-view')); });
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-goto]'), function (el) {
    el.addEventListener('click', function () { goTo(el.getAttribute('data-goto')); });
  });

  /* ── checklists ──────────────────────────── */
  var CHECK_DEFAULTS = {
    project: { p1: true, p2: false, p3: false },
    trip: { t1: true, t2: false, t3: false, t4: false, t5: false, t6: false }
  };

  var checkState = {
    project: Object.assign({}, CHECK_DEFAULTS.project, load(KEY.project, {})),
    trip: Object.assign({}, CHECK_DEFAULTS.trip, load(KEY.trip, {}))
  };

  function applyChecklist(name) {
    var list = document.querySelector('.check[data-check="' + name + '"]');
    if (!list) return;
    var items = list.querySelectorAll('.check__item');
    var done = 0;
    Array.prototype.forEach.call(items, function (li) {
      var id = li.getAttribute('data-id');
      var on = !!checkState[name][id];
      li.classList.toggle('is-done', on);
      li.querySelector('.check__box').setAttribute('aria-pressed', on ? 'true' : 'false');
      if (on) done += 1;
    });
    var label = done + ' / ' + items.length;
    if (name === 'project') {
      document.getElementById('projProgress').textContent = label;
      document.getElementById('statProject').textContent = label;
    } else {
      document.getElementById('tripProgress').textContent = label;
      document.getElementById('statTrip').textContent = label;
    }
    return { done: done, total: items.length };
  }

  Array.prototype.forEach.call(document.querySelectorAll('.check'), function (list) {
    var name = list.getAttribute('data-check');
    list.addEventListener('click', function (e) {
      var box = e.target.closest('.check__box');
      if (!box) return;
      var li = box.closest('.check__item');
      var id = li.getAttribute('data-id');
      checkState[name][id] = !checkState[name][id];
      save(KEY[name], checkState[name]);
      applyChecklist(name);
      renderPins();
    });
  });

  /* ── date ideas ──────────────────────────── */
  var SEED_DATES = [
    { id: 'd1', cat: '등산·러닝', title: '수락산 석림사 원점회귀 코스' },
    { id: 'd2', cat: '등산·러닝', title: '관악산 낙성대 코스 · 능선 일몰' },
    { id: 'd3', cat: '등산·러닝', title: '북한산 둘레길 짧게 걷기' },
    { id: 'd4', cat: '등산·러닝', title: '한강 여의도 러닝 · 노을 시간' },
    { id: 'd5', cat: '등산·러닝', title: '오사카성 해자 러닝 (여행 Day 2)' },
    { id: 'd6', cat: '카페·맛집', title: '합정 로스터리 카페 투어' },
    { id: 'd7', cat: '카페·맛집', title: '성수동 브런치 & 편집숍' },
    { id: 'd8', cat: '카페·맛집', title: '연남동 노을 카페에서 사진 남기기' },
    { id: 'd9', cat: '전시·야경', title: '국립현대미술관 서울 전시 보기' },
    { id: 'd10', cat: '전시·야경', title: '남산 케이블카 · N서울타워 야경' },
    { id: 'd11', cat: '전시·야경', title: '한강 노을 피크닉' },
    { id: 'd12', cat: '전시·야경', title: '나카노시마 빛의 르네상스 (여행 중)' }
  ].map(function (d) { return Object.assign({ done: false }, d); });

  var ideas = load(KEY.dates, null);
  if (!Array.isArray(ideas) || !ideas.length) ideas = SEED_DATES.slice();
  var activeCat = 'all';

  var ideaList = document.getElementById('dateList');
  var ideaEmpty = document.getElementById('dateEmpty');

  function renderIdeas() {
    var shown = ideas.filter(function (d) { return activeCat === 'all' || d.cat === activeCat; });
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
      box.addEventListener('click', function () {
        idea.done = !idea.done;
        save(KEY.dates, ideas);
        renderIdeas();
        renderPins();
      });

      var text = document.createElement('span');
      text.className = 'idea__text';
      text.textContent = idea.title;

      var tag = document.createElement('span');
      tag.className = 'idea__tag';
      tag.textContent = idea.cat;

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'idea__del';
      del.setAttribute('aria-label', '삭제');
      del.textContent = '×';
      del.addEventListener('click', function () {
        ideas = ideas.filter(function (d) { return d.id !== idea.id; });
        save(KEY.dates, ideas);
        renderIdeas();
        renderPins();
      });

      li.appendChild(box);
      li.appendChild(text);
      li.appendChild(tag);
      li.appendChild(del);
      ideaList.appendChild(li);
    });

    ideaEmpty.hidden = shown.length !== 0;
    document.getElementById('dateCount').textContent = ideas.length + '개';
    document.getElementById('statDate').textContent = String(ideas.length);
  }

  document.getElementById('dateChips').addEventListener('click', function (e) {
    var chip = e.target.closest('.chip');
    if (!chip) return;
    activeCat = chip.getAttribute('data-cat');
    Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (c) {
      c.classList.toggle('is-active', c === chip);
    });
    renderIdeas();
  });

  document.getElementById('dateForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var input = document.getElementById('dateTitle');
    var title = input.value.trim();
    if (!title) { input.focus(); return; }
    ideas.unshift({
      id: 'd' + Date.now(),
      cat: document.getElementById('dateCat').value,
      title: title,
      done: false
    });
    save(KEY.dates, ideas);
    input.value = '';
    renderIdeas();
    renderPins();
    input.focus();
  });

  /* ── memos ───────────────────────────────── */
  var notes = load(KEY.notes, []);
  if (!Array.isArray(notes)) notes = [];
  var noteList = document.getElementById('noteList');
  var memoEmpty = document.getElementById('memoEmpty');

  function renderNotes() {
    noteList.textContent = '';
    notes.forEach(function (note) {
      var card = document.createElement('article');
      card.className = 'note';

      var text = document.createElement('p');
      text.className = 'note__text';
      text.textContent = note.text;

      var foot = document.createElement('div');
      foot.className = 'note__foot';

      var time = document.createElement('span');
      time.className = 'note__time';
      time.textContent = stamp(note.at);

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'note__del';
      del.textContent = '삭제';
      del.addEventListener('click', function () {
        notes = notes.filter(function (n) { return n.id !== note.id; });
        save(KEY.notes, notes);
        renderNotes();
        renderPins();
      });

      foot.appendChild(time);
      foot.appendChild(del);
      card.appendChild(text);
      card.appendChild(foot);
      noteList.appendChild(card);
    });
    memoEmpty.hidden = notes.length !== 0;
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
    notes.unshift({ id: 'n' + Date.now(), text: v, at: Date.now() });
    save(KEY.notes, notes);
    memoText.value = '';
    memoCount.textContent = '0 / 500';
    renderNotes();
    renderPins();
    memoText.focus();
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
      var p = checkState.project;
      var total = 3;
      var done = [p.p1, p.p2, p.p3].filter(Boolean).length;
      var body = (!p.p2 && !p.p3)
        ? '출력용 시안은 전달됐고, 인쇄처 실물 목업 확인과 원물 표기 확정이 남아 있어요.'
        : (done === total ? '시안·목업·원물 표기까지 모두 확인 완료. 이제 양산 일정만 남았어요.'
          : '한 걸음씩 정리 중이에요. 남은 항목은 아래 체크리스트에서 볼 수 있어요.');
      return { meta: '체크 ' + done + ' / ' + total + ' 완료', body: body };
    }
    if (key === 'trip') {
      var t = checkState.trip;
      var total2 = 6;
      var done2 = [t.t1, t.t2, t.t3, t.t4, t.t5, t.t6].filter(Boolean).length;
      var when = ddayLabel();
      var head = when.indexOf('D-') === 0 ? when + ' · ' : (when === 'D-DAY' ? 'D-DAY · ' : when + ' · ');
      return {
        meta: '준비 ' + done2 + ' / ' + total2 + ' 완료',
        body: head + '12.18 15:05 인천 출발 · 호텔 니코 3박 · 마지막 날 교토 데이트립.'
      };
    }
    if (key === 'date') {
      var left = ideas.filter(function (d) { return !d.done; }).length;
      return {
        meta: '아이디어 ' + ideas.length + '개',
        body: left === ideas.length
          ? '등산·러닝, 카페·맛집, 전시·야경. 아직 하나도 지우지 않았어요 — 이번 주에 하나 골라볼까요?'
          : '아직 ' + left + '개 남았어요. 지워간 만큼 우리 기록이 쌓입니다.'
      };
    }
    var last = notes[0];
    return {
      meta: '메모 ' + notes.length + '개',
      body: last
        ? '마지막 기록 ' + stamp(last.at) + ' · ' + last.text.slice(0, 60) + (last.text.length > 60 ? '…' : '')
        : '아직 메모가 없어요. 떠오르는 걸 바로 적어두는 자리입니다.'
    };
  }

  function renderPins() {
    Array.prototype.forEach.call(document.querySelectorAll('.pin'), function (pin) {
      pin.classList.toggle('is-active', pin.getAttribute('data-pin') === activePin);
    });
    var info = pinCopy(activePin);
    document.getElementById('pinTag').textContent = PIN_INFO[activePin].tag;
    document.getElementById('pinMeta').textContent = info.meta;
    document.getElementById('pinBody').textContent = info.body;
  }

  Array.prototype.forEach.call(document.querySelectorAll('.pin'), function (pin) {
    pin.addEventListener('click', function () {
      activePin = pin.getAttribute('data-pin');
      renderPins();
    });
  });

  document.getElementById('pinGo').addEventListener('click', function () { goTo(activePin); });

  /* ── boot ────────────────────────────────── */
  function startApp() {
    document.getElementById('todayLabel').textContent = todayText();
    document.getElementById('officeDate').textContent = '오늘의 스튜디오 · ' + todayText();
    document.getElementById('ddayNum').textContent = ddayLabel();
    document.getElementById('tripDday').textContent = ddayLabel();
    applyChecklist('project');
    applyChecklist('trip');
    renderIdeas();
    renderNotes();
    renderPins();
  }

  startApp();

  if (html.classList.contains('is-unlocked')) {
    paintDots();
  }
})();
