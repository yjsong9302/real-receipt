/*!
 * 현실영수증 — 이거 사려면 몇 시간 버텨야 해? (팩폭 계산기) 페이지 로직
 * - 물건 · 가격 · 월급/시급 입력 → 근무 시간 환산 + 한 줄 평 + 3가지 지표
 * - 1080×1350 짤 카드 PNG 저장 · 텍스트 복사 · 2026 영수증에 넣기
 */
(function () {
  'use strict';

  var FR = window.FR;
  var STORE_KEY = 'worktime';
  var PENDING_KEY = 'pendingItem';

  var GUKBAP = 10000;
  var COFFEE = 4500;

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

  function $(sel) {
    return document.querySelector(sel);
  }

  var state = { name: '에어팟', price: 300000, income: 2500000, mode: 'salary' };

  /* ------------------------------ 한 줄 평 ------------------------------ */

  function verdictFor(hours) {
    if (hours < 1) return '그냥 사. 고민할 시간이 더 아까움';
    if (hours < 3) return '눈 감고 결제해도 됨';
    if (hours < 8) return '하루 품값. 그래도 하루는 묵혀 봐';
    if (hours < 16) return '이틀치 노동. 장바구니부터 비워';
    if (hours < 32) return '이거 사면 이번 주 삼각김밥';
    if (hours < 60) return '퇴근하고 당근 먼저 켜 봐';
    if (hours < 120) return '월급날 지나고 다시 와';
    if (hours < 240) return '잠깐, 내 뼈를 갈아서 살 물건인가?';
    if (hours < 480) return '한 달 넘게 일해야 산다. 진심으로 다시 생각해';
    return '이건 사는 게 아니라 인생을 담보로 잡히는 것';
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
        verdict: '숫자만 넣으면 끝.',
        stat1: '—',
        stat2: '—',
        stat3: '—',
        stat3Label: state.mode === 'salary' ? '월급 대비' : '시급 대비'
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
      stat3Label = '월급 대비';
    } else {
      stat3 = fmtPctOrMult(price / income) + '배';
      stat3Label = '시급 대비';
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
      verdict: verdictFor(hours),
      stat1: stat1,
      stat2: stat2,
      stat3: stat3,
      stat3Label: stat3Label
    };
  }

  /* ------------------------------ 화면 갱신 ------------------------------ */

  var last = null;

  function update() {
    last = compute();
    $('#wtHours').textContent = last.hoursText;
    $('#wtDays').textContent = last.daysText;
    var vEl = $('#wtVerdict');
    vEl.textContent = last.verdict;
    vEl.classList.toggle('is-empty', !!last.empty);
    $('#wtStat1').textContent = last.stat1;
    $('#wtStat2').textContent = last.stat2;
    $('#wtStat3').textContent = last.stat3;
    $('#wtStat3Label').textContent = last.stat3Label;
  }

  function renderChips() {
    var list = CHIPS[state.mode] || CHIPS.salary;
    $('#wtChips').innerHTML = list
      .map(function (c) {
        var on = Number(state.income) === c.value;
        return (
          '<button type="button" data-value="' + c.value + '"' + (on ? ' class="is-active" aria-pressed="true"' : '') + '>' + c.label + '</button>'
        );
      })
      .join('');
  }

  function syncModeUI() {
    var isSalary = state.mode === 'salary';
    $('#wtIncomeLabel').textContent = isSalary ? '내 월급' : '내 시급';
    $('#wtModeToggle').textContent = isSalary ? '시급으로 바꾸기' : '월급으로 바꾸기';
    $('#wtIncome').setAttribute('aria-label', isSalary ? '내 월급' : '내 시급');
  }

  function save() {
    FR.storage.set(STORE_KEY, state);
  }

  /* ------------------------------ 복사 · 저장 ------------------------------ */

  function copyText() {
    var c = last || compute();
    if (c.empty) {
      FR.toast('가격과 월급을 먼저 입력해 주세요');
      return;
    }
    var name = (state.name || '').trim() || '이것';
    var lines = [];
    lines.push(name + ' ' + FR.won(state.price));
    lines.push(
      (state.mode === 'salary' ? '내 월급 ' + FR.won(state.income) + ' 기준' : '내 시급 ' + FR.won(state.income) + ' 기준') +
        ' → ' +
        c.hoursText +
        ' (' +
        c.daysText +
        ')'
    );
    lines.push('"' + c.verdict + '"');
    lines.push(
      '국밥 ' +
        c.stat1 +
        ' · 커피 ' +
        c.stat2 +
        ' · ' +
        (state.mode === 'salary' ? '월급의 ' : '시급의 ') +
        c.stat3
    );
    lines.push('');
    lines.push('— 현실영수증');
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
        verdict: c.verdict,
        stats: [
          { value: c.stat1, label: '국밥' },
          { value: c.stat2, label: '커피' },
          { value: c.stat3, label: c.stat3Label }
        ]
      });
      var safe = String(state.name || '팩폭')
        .trim()
        .replace(/[\\/:*?"<>|\s]+/g, '_')
        .slice(0, 18);
      FR.downloadCanvas(canvas, '현실영수증_' + (safe || '팩폭') + '.png');
      FR.toast('짤 카드로 저장했어요');
    } catch (e) {
      FR.toast('이미지를 만들지 못했어요. 다시 시도해 주세요');
    }
  }

  function addToReceipt() {
    var price = Math.max(0, Number(state.price) || 0);
    if (!price) {
      FR.toast('가격을 먼저 입력해 주세요');
      return;
    }
    var label = String(state.name || '').trim().slice(0, 26) || '환산기에서 담은 지출';
    FR.storage.set(PENDING_KEY, { label: label, value: price, unit: '원' });
    window.location.href = './index.html?from=worktime';
  }

  /* ------------------------------ 초기화 & 이벤트 ------------------------------ */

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
  }

  function init() {
    loadState();

    var nameEl = $('#wtName');
    var priceEl = $('#wtPrice');
    var incomeEl = $('#wtIncome');

    nameEl.value = state.name;
    priceEl.value = state.price ? FR.num(state.price) : '';
    incomeEl.value = state.income ? FR.num(state.income) : '';

    syncModeUI();
    renderChips();
    update();

    nameEl.addEventListener('input', function () {
      state.name = this.value.slice(0, 20);
      save();
      update();
    });

    priceEl.addEventListener('input', function () {
      var digits = FR.parseDigits(this.value).slice(0, 10);
      state.price = Number(digits) || 0;
      this.value = digits ? FR.num(digits) : '';
      save();
      update();
    });

    incomeEl.addEventListener('input', function () {
      var digits = FR.parseDigits(this.value).slice(0, 10);
      state.income = Number(digits) || 0;
      this.value = digits ? FR.num(digits) : '';
      save();
      update();
      renderChips();
    });

    $('#wtChips').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-value]');
      if (!btn) return;
      state.income = Number(btn.getAttribute('data-value')) || 0;
      incomeEl.value = FR.num(state.income);
      save();
      update();
      renderChips();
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
      renderChips();
      save();
      update();
    });

    $('#wtSave').addEventListener('click', saveCard);
    $('#wtCopy').addEventListener('click', copyText);

    $('#wtToReceipt').addEventListener('click', function (ev) {
      ev.preventDefault();
      addToReceipt();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
