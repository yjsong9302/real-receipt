/*!
 * 팩폭계산기 — 이거 사려면 몇 시간 버텨야 해? (메인 페이지 로직)
 * - 물건 · 가격 · 월급/시급 입력 → 근무 시간 환산 + 가격대별 멘트 + 3가지 지표
 * - 빠른 아이템 칩 · 카드 테마 3종(화이트/블랙/핑크) · 멘트 바꾸기
 * - 1080×1350 PNG 저장 · 공유 링크(쿼리 파라미터) · 텍스트 복사
 */
(function () {
  'use strict';

  var FR = window.FR;
  var STORE_KEY = 'worktime';

  var GUKBAP = 10000;
  var COFFEE = 4500;

  /* 빠른 아이템 칩 — 물건 이름 + 현실적인 가격(원) */
  var ITEMS = [
    { label: '치킨', name: '치킨', price: 25000 },
    { label: '에어팟', name: '에어팟', price: 300000 },
    { label: '아이패드', name: '아이패드', price: 649000 },
    { label: '일본여행', name: '일본여행', price: 1200000 },
    { label: '명품백', name: '명품백', price: 3500000 },
    { label: '야근수당', name: '야근수당', price: 150000 }
  ];

  var CHIPS = {
    salary: [
      { label: '최저', value: 2156880 },
      { label: '250만', value: 2500000 },
      { label: '350만', value: 3500000 },
      { label: '500만', value: 5000000 }
    ],
    hourly: [
      { label: '최저', value: 10320 },
      { label: '1.2만', value: 12000 },
      { label: '1.5만', value: 15000 },
      { label: '2만', value: 20000 }
    ]
  };

  var THEMES = ['white', 'black', 'pink'];

  /* 가격대(근무 시간)별 멘트 4종 — ↻ 멘트 바꾸기로 순환 */
  var VERDICTS = [
    {
      max: 1,
      lines: [
        '그냥 사. 고민하는 시간이 더 아까움',
        '커피 한 잔 값도 안 되는 고민',
        '이 정도면 신중한 척도 사치',
        '지갑도 깜빡 못 느낄 금액'
      ]
    },
    {
      max: 3,
      lines: [
        '눈 감고 결제해도 됨',
        '하루도 안 되는 품값, 고민은 3초만',
        '치킨 한 마리보다 가벼운 결정',
        '사고 나서 후회해도 그 정도 값은 아님'
      ]
    },
    {
      max: 8,
      lines: [
        '하루 품값. 그래도 하루는 묵혀 봐',
        '퇴근하고 나면 사라지는 하루, 잘 생각해',
        '하루치 삶을 물건과 바꿀 셈이야?',
        '하루 버텨서 산다면 일단 장바구니에만'
      ]
    },
    {
      max: 16,
      lines: [
        '이틀치 노동. 장바구니부터 비워',
        '이틀 버텨야 산다. 감정 말고 영수증 보자',
        '월요일과 화요일이 이 물건 값이다',
        '지금 결제하면 주말이 먼저 떠난다'
      ]
    },
    {
      max: 32,
      lines: [
        '이거 사면 이번 주 삼각김밥',
        '사흘치 노동, 저녁은 편의점이 맡는다',
        '이번 주 저녁 메뉴는 삼각김밥으로 확정',
        '주 5일 중 사흘은 이 물건을 위해 일한다'
      ]
    },
    {
      max: 60,
      lines: [
        '퇴근하고 당근 먼저 켜 봐',
        '일주일 내내 이 물건 생각하며 출근할 셈?',
        '중고 매물부터 훑어보는 게 정신 건강에 좋다',
        '월요일부터 금요일이 물건 값이란다'
      ]
    },
    {
      max: 120,
      lines: [
        '월급날 지나고 다시 와',
        '월급 통장 스쳐 가는 소리 들린다',
        '두 주 넘게 일해야 사는 거, 한숨 쉬고 넘겨',
        '이건 결제가 아니라 2주짜리 계약서'
      ]
    },
    {
      max: 240,
      lines: [
        '잠깐, 내 뼈를 갈아서 살 물건인가?',
        '한 달의 절반을 이 물건과 교환한다고?',
        '이거 사면 이번 달 내 삶은 반납',
        '월급의 태반이 사라지는 소리, 안 들려?'
      ]
    },
    {
      max: 480,
      lines: [
        '한 달 넘게 일해야 산다. 진심으로 다시 생각해',
        '이건 소비가 아니라 인생 한 달짜리 도박',
        '두 달 가까이 버텨야 손에 들어오는 물건',
        '그냥 그 돈으로 한 달 쉬는 게 낫지 않나?'
      ]
    },
    {
      max: Infinity,
      lines: [
        '이건 사는 게 아니라 인생을 담보로 잡히는 것',
        '반년 넘게 일해야 산다. 그냥 버킷리스트로 남겨',
        '이건 물건이 아니라 족쇄를 사는 거다',
        '숨 고르고, 계산기 닫고, 일주일만 더 생각해'
      ]
    }
  ];

  function $(sel) {
    return document.querySelector(sel);
  }

  function $$(sel) {
    return Array.prototype.slice.call(document.querySelectorAll(sel));
  }

  var state = { name: '에어팟', price: 300000, income: 2500000, mode: 'salary', theme: 'white' };
  var verdictIndex = 0;
  var last = null;

  /* ------------------------------ 멘트 ------------------------------ */

  function verdictLinesFor(hours) {
    for (var i = 0; i < VERDICTS.length; i++) {
      if (hours < VERDICTS[i].max) return VERDICTS[i].lines;
    }
    return VERDICTS[VERDICTS.length - 1].lines;
  }

  function currentVerdict(c) {
    var lines = (c && c.verdictLines) || [];
    if (!lines.length) return '';
    var idx = ((verdictIndex % lines.length) + lines.length) % lines.length;
    return lines[idx];
  }

  /* ------------------------------ 계산 ------------------------------ */

  function fmtCount(n) {
    if (n >= 10) return FR.num(Math.round(n));
    if (n >= 1) return String(Math.round(n));
    return String(Math.round(n * 10) / 10);
  }

  function fmtPctOrMult(v) {
    if (v >= 10) return FR.num(Math.round(v));
    return String(Math.round(v * 10) / 10);
  }

  function compute() {
    var price = Math.max(0, Number(state.price) || 0);
    var income = Math.max(0, Number(state.income) || 0);

    if (!price || !income) {
      return {
        empty: true,
        hoursText: '—',
        daysText: '가격과 월급을 넣으면 바로 계산돼요',
        verdictLines: ['숫자만 넣으면 끝.'],
        stat1: '—',
        stat2: '—',
        stat3: '—',
        stat3Label: state.mode === 'salary' ? '월급의' : '시급의'
      };
    }

    var hourly = state.mode === 'salary' ? income / FR.MONTHLY_HOURS : income;
    var totalMin = Math.round((price / hourly) * 60);
    var hours = totalMin / 60;

    var days = Math.floor(totalMin / 480);
    var remH = Math.floor((totalMin % 480) / 60);
    var remM = totalMin % 60;

    var hoursText;
    if (totalMin < 60) {
      hoursText = totalMin + '분';
    } else if (hours < 10) {
      hoursText = String(Math.round(hours * 10) / 10) + '시간';
    } else {
      hoursText = FR.num(Math.round(hours)) + '시간';
    }

    var dayParts = [];
    if (days > 0) dayParts.push(days + '일');
    if (remH > 0 || days === 0) dayParts.push(remH + '시간');
    if (days === 0 && remM > 0) dayParts.push(remM + '분');
    var daysText =
      totalMin < 60 ? '하루 8시간 기준' : '하루 8시간 기준 · ' + dayParts.join(' ');

    var stat1 = fmtCount(price / GUKBAP) + '그릇';
    var stat2 = fmtCount(price / COFFEE) + '잔';
    var stat3;
    var stat3Label;
    if (state.mode === 'salary') {
      stat3 = fmtPctOrMult((price / income) * 100) + '%';
      stat3Label = '월급의';
    } else {
      stat3 = fmtPctOrMult(price / income) + '배';
      stat3Label = '시급의';
    }

    return {
      empty: false,
      price: price,
      income: income,
      hourly: hourly,
      totalMin: totalMin,
      hours: hours,
      hoursText: hoursText,
      daysText: daysText,
      verdictLines: verdictLinesFor(hours),
      stat1: stat1,
      stat2: stat2,
      stat3: stat3,
      stat3Label: stat3Label
    };
  }

  /* ------------------------------ 화면 갱신 ------------------------------ */

  function renderResult() {
    var c = last || compute();
    var name = String(state.name || '').trim() || '이것';
    $('#wtPvName').textContent = name;
    $('#wtPvPrice').textContent = c.empty
      ? state.price
        ? FR.won(Number(state.price) || 0)
        : '가격을 넣으면 계산 시작'
      : FR.won(c.price);
    $('#wtHours').textContent = c.hoursText;
    $('#wtDays').textContent = c.daysText;

    var vEl = $('#wtVerdict');
    vEl.textContent = '“' + currentVerdict(c) + '”';
    vEl.classList.toggle('is-empty', !!c.empty);
    $('#wtShuffle').disabled = !!c.empty;

    $('#wtStat1').textContent = c.stat1;
    $('#wtStat2').textContent = c.stat2;
    $('#wtStat3').textContent = c.stat3;
    $('#wtStat3Label').textContent = c.stat3Label;
  }

  function update(resetVerdict) {
    last = compute();
    if (resetVerdict) verdictIndex = 0;
    if (!last.empty) verdictIndex = verdictIndex % last.verdictLines.length;
    renderResult();
  }

  function renderItemChips() {
    var wrap = $('#itemChips');
    if (!wrap) return;
    var curName = String(state.name || '').trim();
    wrap.innerHTML = ITEMS.map(function (it) {
      var on = curName === it.name && Number(state.price) === it.price;
      return (
        '<button type="button" class="qchip' +
        (on ? ' is-active' : '') +
        '" data-name="' +
        FR.escapeHtml(it.name) +
        '" data-price="' +
        it.price +
        '"' +
        (on ? ' aria-pressed="true"' : ' aria-pressed="false"') +
        '>' +
        FR.escapeHtml(it.label) +
        '</button>'
      );
    }).join('');
  }

  function renderSalaryChips() {
    var list = CHIPS[state.mode] || CHIPS.salary;
    $('#wtChips').innerHTML = list
      .map(function (c) {
        var on = Number(state.income) === c.value;
        return (
          '<button type="button" data-value="' +
          c.value +
          '"' +
          (on ? ' class="is-active" aria-pressed="true"' : ' aria-pressed="false"') +
          '>' +
          c.label +
          '</button>'
        );
      })
      .join('');
  }

  function syncModeUI() {
    var isSalary = state.mode === 'salary';
    $('#wtIncomeLabel').textContent = isSalary ? '내 월급' : '내 시급';
    $('#wtModeToggle').textContent = isSalary ? '시급 전환' : '월급 전환';
    $('#wtIncome').setAttribute('aria-label', isSalary ? '내 월급' : '내 시급');
    $('#wtIncome').placeholder = isSalary ? '2,500,000' : '10,320';
  }

  function applyTheme() {
    var theme = THEMES.indexOf(state.theme) >= 0 ? state.theme : 'white';
    state.theme = theme;
    document.body.setAttribute('data-theme', theme);
    var preview = $('#wtPreview');
    if (preview) preview.setAttribute('data-theme', theme);
    $$('.theme-dot').forEach(function (btn) {
      var on = btn.getAttribute('data-theme') === theme;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function save() {
    FR.storage.set(STORE_KEY, state);
  }

  /* ------------------------------ 공유 링크 · 복사 · 저장 ------------------------------ */

  function shareLink() {
    var base =
      (window.location.origin && window.location.origin !== 'null'
        ? window.location.origin
        : 'https://yjsong9302.github.io') + window.location.pathname;
    var item = String(state.name || '').trim().slice(0, 20);
    var price = Math.max(0, Math.round(Number(state.price) || 0));
    var mode = state.mode === 'hourly' ? 'hourly' : 'salary';
    var pay = Math.max(0, Math.round(Number(state.income) || 0));
    var theme = THEMES.indexOf(state.theme) >= 0 ? state.theme : 'white';
    return (
      base +
      '?item=' +
      encodeURIComponent(item) +
      '&price=' +
      encodeURIComponent(String(price)) +
      '&mode=' +
      encodeURIComponent(mode) +
      '&pay=' +
      encodeURIComponent(String(pay)) +
      '&theme=' +
      encodeURIComponent(theme)
    );
  }

  function copyLink() {
    var url = shareLink();
    var canShare = false;
    try {
      canShare =
        !!navigator.share &&
        (typeof navigator.canShare !== 'function' || !!navigator.canShare({ url: url })) &&
        !!window.matchMedia &&
        window.matchMedia('(pointer: coarse)').matches;
    } catch (e) {
      canShare = false;
    }

    if (canShare) {
      var c = last || compute();
      navigator
        .share({
          title: '이거 사려면 몇 시간 버텨야 해?',
          text:
            (String(state.name || '').trim() || '이것') +
            ' ' +
            FR.won(state.price) +
            ' = ' +
            c.hoursText,
          url: url
        })
        .then(
          function () {},
          function (err) {
            if (err && err.name === 'AbortError') return;
            FR.copyText(url).then(function (ok) {
              FR.toast(ok ? '공유 링크를 복사했어요' : '링크를 길게 눌러 복사해 주세요');
            });
          }
        );
      return;
    }

    FR.copyText(url).then(function (ok) {
      FR.toast(ok ? '공유 링크를 복사했어요' : '링크를 길게 눌러 복사해 주세요');
    });
  }

  function copyText() {
    var c = last || compute();
    if (c.empty) {
      FR.toast('가격과 월급을 먼저 입력해 주세요');
      return;
    }
    var name = String(state.name || '').trim() || '이것';
    var lines = [];
    lines.push(name + ' ' + FR.won(state.price) + ' = ' + c.hoursText);
    lines.push(c.daysText);
    lines.push('“' + currentVerdict(c) + '”');
    lines.push(
      '국밥 ' +
        c.stat1 +
        ' · 커피 ' +
        c.stat2 +
        ' · ' +
        c.stat3Label +
        ' ' +
        c.stat3
    );
    lines.push('');
    lines.push('나도 계산해보기 → ' + shareLink());
    FR.copyText(lines.join('\n')).then(function (ok) {
      FR.toast(ok ? '텍스트를 복사했어요' : '복사가 안 되면 길게 눌러 복사해 주세요');
    });
  }

  function saveCard() {
    var c = last || compute();
    if (c.empty) {
      FR.toast('가격과 월급을 먼저 입력해 주세요');
      return;
    }
    try {
      var canvas = FR.renderWorktimeCanvas({
        name: state.name,
        price: state.price,
        hoursText: c.hoursText,
        daysText: c.daysText,
        verdict: '“' + currentVerdict(c) + '”',
        stats: [
          { value: c.stat1, label: '국밥' },
          { value: c.stat2, label: '커피' },
          { value: c.stat3, label: c.stat3Label }
        ],
        theme: state.theme
      });
      var safe = String(state.name || '팩폭')
        .trim()
        .replace(/[\\/:*?"<>|\s]+/g, '_')
        .slice(0, 18);
      FR.downloadCanvas(canvas, '팩폭계산기_' + (safe || '팩폭') + '.png');
      FR.toast('이미지로 저장했어요');
    } catch (e) {
      FR.toast('이미지를 만들지 못했어요. 다시 시도해 주세요');
    }
  }

  /* ------------------------------ 상태 불러오기 · 쿼리 파라미터 ------------------------------ */

  function loadState() {
    var raw = FR.storage.get(STORE_KEY, null);
    if (!raw || typeof raw !== 'object') return;

    var mode = raw.mode === 'hourly' ? 'hourly' : 'salary';
    var name = raw.name != null ? raw.name : raw.itemName;
    var income = raw.income != null ? raw.income : mode === 'hourly' ? raw.hourly : raw.salary;

    if (name != null) state.name = String(name).slice(0, 20);
    if (raw.price != null) state.price = Math.max(0, Math.min(999999999, Number(raw.price) || 0));
    if (income != null) state.income = Math.max(0, Math.min(999999999, Number(income) || 0));
    state.mode = mode;
    if (raw.theme != null && THEMES.indexOf(raw.theme) >= 0) state.theme = raw.theme;
  }

  /* ?item=...&price=...&mode=salary|hourly&pay=...&theme=white|black|pink */
  function applyQuery() {
    var search = window.location.search || '';
    if (!search || typeof window.URLSearchParams === 'undefined') return false;
    var q;
    try {
      q = new URLSearchParams(search);
    } catch (e) {
      return false;
    }
    var touched = false;

    var item = q.get('item');
    if (item != null && String(item).trim() !== '') {
      state.name = String(item).trim().slice(0, 20);
      touched = true;
    }

    var price = q.get('price');
    if (price != null) {
      var pd = FR.parseDigits(price).slice(0, 10);
      if (pd !== '') {
        state.price = Math.min(999999999, Number(pd));
        touched = true;
      }
    }

    var mode = q.get('mode');
    if (mode === 'salary' || mode === 'hourly') {
      state.mode = mode;
      touched = true;
    }

    var pay = q.get('pay');
    if (pay != null) {
      var yd = FR.parseDigits(pay).slice(0, 10);
      if (yd !== '') {
        state.income = Math.min(999999999, Number(yd));
        touched = true;
      }
    }

    var theme = q.get('theme');
    if (theme && THEMES.indexOf(theme) >= 0) {
      state.theme = theme;
      touched = true;
    }

    return touched;
  }

  /* ------------------------------ 초기화 & 이벤트 ------------------------------ */

  function init() {
    loadState();
    if (applyQuery()) save();

    var nameEl = $('#wtName');
    var priceEl = $('#wtPrice');
    var incomeEl = $('#wtIncome');

    nameEl.value = state.name;
    priceEl.value = state.price ? FR.num(state.price) : '';
    incomeEl.value = state.income ? FR.num(state.income) : '';

    syncModeUI();
    renderItemChips();
    renderSalaryChips();
    applyTheme();
    update(true);

    nameEl.addEventListener('input', function () {
      state.name = this.value.slice(0, 20);
      save();
      renderItemChips();
      update(false);
    });

    priceEl.addEventListener('input', function () {
      var digits = FR.parseDigits(this.value).slice(0, 10);
      state.price = Number(digits) || 0;
      this.value = digits ? FR.num(digits) : '';
      save();
      renderItemChips();
      update(true);
    });

    incomeEl.addEventListener('input', function () {
      var digits = FR.parseDigits(this.value).slice(0, 10);
      state.income = Number(digits) || 0;
      this.value = digits ? FR.num(digits) : '';
      save();
      renderSalaryChips();
      update(true);
    });

    $('#itemChips').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-name]');
      if (!btn) return;
      state.name = btn.getAttribute('data-name') || '';
      state.price = Number(btn.getAttribute('data-price')) || 0;
      nameEl.value = state.name;
      priceEl.value = state.price ? FR.num(state.price) : '';
      save();
      renderItemChips();
      update(true);
    });

    $('#wtChips').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-value]');
      if (!btn) return;
      state.income = Number(btn.getAttribute('data-value')) || 0;
      incomeEl.value = FR.num(state.income);
      save();
      renderSalaryChips();
      update(true);
    });

    $('#wtModeToggle').addEventListener('click', function () {
      if (state.mode === 'salary') {
        state.mode = 'hourly';
        if (state.income) state.income = Math.max(1, Math.round(state.income / FR.MONTHLY_HOURS));
      } else {
        state.mode = 'salary';
        if (state.income) state.income = state.income * FR.MONTHLY_HOURS;
      }
      incomeEl.value = state.income ? FR.num(state.income) : '';
      syncModeUI();
      renderSalaryChips();
      save();
      update(true);
    });

    $('#wtShuffle').addEventListener('click', function () {
      if (!last || last.empty) return;
      verdictIndex = (verdictIndex + 1) % last.verdictLines.length;
      renderResult();
    });

    $('#wtThemes').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-theme]');
      if (!btn) return;
      var theme = btn.getAttribute('data-theme');
      if (THEMES.indexOf(theme) < 0) return;
      state.theme = theme;
      applyTheme();
      save();
    });

    $('#wtSave').addEventListener('click', saveCard);
    $('#wtLink').addEventListener('click', copyLink);
    $('#wtCopy').addEventListener('click', copyText);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
