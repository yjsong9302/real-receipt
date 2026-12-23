/*!
 * 이거 사려면 몇 시간 일해야 해? 환산기 — 페이지 로직
 * - 시급 / 월 실수령액 모드 계산
 * - 실시간 짤 카드(Canvas, 540×960 논리 px → 1080×1920 PNG)
 * - 결과 텍스트 복사, "2026 영수증에 이 항목 추가하기" (localStorage 브리지)
 */
(function () {
  'use strict';

  var FR = window.FR;
  var STORE_KEY = 'worktime';
  var PENDING_KEY = 'pendingItem';

  var DEFAULTS = {
    name: '에어팟',
    price: 300000,
    mode: 'hourly',
    hourly: 10320,
    salary: 3000000,
    monthlyHours: 209
  };

  /* 카드 논리 크기 (9:16) — scale 2로 저장하면 1080 × 1920 */
  var CARD_W = 540;
  var CARD_H = 960;

  var state = null;
  var els = {};
  var frameId = null;
  var storageWarned = false;

  function el(id) {
    return document.getElementById(id);
  }

  function clampNum(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  /* ------------------------------ 계산 로직 ------------------------------ */

  function getVerdict(minutes) {
    if (minutes <= 120) {
      return { key: 'ok', emoji: '😎', text: '눈 감고 결제해도 OK', color: '#1F8A5B', bg: '#DCFCE7' };
    }
    if (minutes <= 480) {
      return { key: 'hmm', emoji: '🤔', text: '한 번만 더 고민해 봐요', color: '#B45309', bg: '#FEF3C7' };
    }
    if (minutes <= 1440) {
      return { key: 'day', emoji: '🧐', text: '하루만 고민해 보세요', color: '#C2410C', bg: '#FFEDD5' };
    }
    if (minutes <= 4800) {
      return { key: 'starve', emoji: '🍚', text: '잠깐! 이틀 굶고 생각하기', color: '#9A3412', bg: '#FFE4E6' };
    }
    if (minutes <= 12000) {
      return { key: 'cry', emoji: '😭', text: '통장이 울고 있어요', color: '#B91C1C', bg: '#FEE2E2' };
    }
    if (minutes <= 30000) {
      return { key: 'month', emoji: '💀', text: '한 달 치 삶이 사라집니다', color: '#7F1D1D', bg: '#FECACA' };
    }
    return { key: 'dream', emoji: '🌙', text: '이건 그냥 꿈으로 남기세요', color: '#4C1D95', bg: '#EDE9FE' };
  }

  function formatDuration(days, hours, minutes) {
    var parts = [];
    if (days > 0) parts.push(days + '일');
    if (hours > 0) parts.push(hours + '시간');
    if (minutes > 0 || parts.length === 0) parts.push(minutes + '분');
    return parts.join(' ');
  }

  function minWageTimeText(price) {
    var hours = price / FR.MIN_WAGE_2026;
    if (hours >= 1) return FR.score(hours) + '시간';
    return Math.max(1, Math.round(hours * 60)) + '분';
  }

  /**
   * @param {{price:number, mode:string, hourly:number, salary:number, monthlyHours:number, name?:string}} input
   * @returns {object|null} 유효하지 않은 입력이면 null
   */
  function calculate(input) {
    var price = Number(input.price);
    var monthlyHours = Number(input.monthlyHours);
    if (!isFinite(price) || price <= 0) return null;
    if (!isFinite(monthlyHours) || monthlyHours <= 0) return null;

    var hourly;
    var monthlyIncome;
    var salary = Number(input.salary);

    if (input.mode === 'salary') {
      if (!isFinite(salary) || salary <= 0) return null;
      monthlyIncome = salary;
      hourly = salary / monthlyHours;
    } else {
      var hourlyWage = Number(input.hourly);
      if (!isFinite(hourlyWage) || hourlyWage <= 0) return null;
      hourly = hourlyWage;
      monthlyIncome = hourlyWage * monthlyHours;
    }

    var totalMinutes = Math.round((price / hourly) * 60);
    if (totalMinutes < 1) totalMinutes = 1;
    var days = Math.floor(totalMinutes / 480); /* 하루 8시간 = 480분 */
    var rem = totalMinutes - days * 480;
    var hours = Math.floor(rem / 60);
    var minutes = rem - hours * 60;

    var totalHours = totalMinutes / 60;
    var pctValue = (price / monthlyIncome) * 100;

    var basisText;
    if (input.mode === 'salary') {
      basisText =
        '기준: 월 실수령 ' + FR.won(salary) + ' · 환산 시급 ' + FR.won(Math.round(hourly)) +
        ' · 하루 8시간 · 월 ' + FR.num(monthlyHours) + '시간';
    } else {
      basisText =
        '기준: 시급 ' + FR.won(hourly) + ' · 하루 8시간 · 월 ' + FR.num(monthlyHours) + '시간';
    }

    return {
      price: price,
      hourly: hourly,
      monthlyIncome: monthlyIncome,
      monthlyHours: monthlyHours,
      mode: input.mode === 'salary' ? 'salary' : 'hourly',
      totalMinutes: totalMinutes,
      totalHours: totalHours,
      totalHoursText: FR.score(totalHours) + '시간',
      days: days,
      hours: hours,
      minutes: minutes,
      durationText: formatDuration(days, hours, minutes),
      gukbap: FR.qty(price / 10000),
      americano: FR.qty(price / 4500),
      minWageText: minWageTimeText(price),
      salaryPct: FR.pct(pctValue),
      salaryPctValue: pctValue,
      verdict: getVerdict(totalMinutes),
      basisText: basisText
    };
  }

  function currentResult() {
    var r = calculate(state);
    if (!r) return null;
    var trimmed = state.name.trim();
    r.name = trimmed || '이 물건';
    r.receiptLabel = trimmed || '환산기에서 담은 소비';
    return r;
  }

  function buildText(r) {
    var lines = [];
    lines.push('💸 이거 사려면 몇 시간 일해야 해?');
    lines.push('🧾 ' + r.name + ' · ' + FR.won(r.price));
    lines.push('회사에서 ' + r.durationText + ' 버텨야 해요 (총 ' + r.totalHoursText + ')');
    lines.push(r.verdict.emoji + ' ' + r.verdict.text);
    lines.push('────────────────────');
    lines.push('🍚 국밥(1만 원): ' + r.gukbap + '그릇');
    lines.push('☕ 아메리카노(4,500원): ' + r.americano + '잔');
    lines.push('⏰ 최저시급 알바(10,320원): ' + r.minWageText);
    lines.push('💰 내 월급의 ' + r.salaryPct);
    lines.push('────────────────────');
    lines.push(r.basisText);
    lines.push('현실영수증 — 돈과 시간을 솔직하게 계산하는 초간단 도구');
    return lines.join('\n');
  }

  /* ------------------------------ 짤 카드 Canvas ------------------------------ */

  function truncateLine(ctx, text, maxWidth) {
    var t = String(text);
    while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) {
      t = t.slice(0, -1);
    }
    return t + '…';
  }

  function paintCard(ctx, r) {
    var W = CARD_W;
    var H = CARD_H;

    ctx.save();
    ctx.textBaseline = 'alphabetic';

    /* 배경 그라데이션 */
    var grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#FFE58F');
    grad.addColorStop(0.55, '#FFC072');
    grad.addColorStop(1, '#FF9E7A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    /* 장식 원 */
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(36, 82, 112, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(526, 900, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (var d = 0; d < 5; d++) {
      ctx.beginPath();
      ctx.arc(22 + d * 9, 690 + d * 24, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    /* 흰 카드 */
    ctx.save();
    ctx.shadowColor = 'rgba(110, 45, 10, 0.3)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    FR.roundRect(ctx, 22, 22, 496, 916, 36);
    ctx.fillStyle = '#FFFDF7';
    ctx.fill();
    ctx.restore();

    FR.roundRect(ctx, 22, 22, 496, 916, 36);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(31, 26, 21, 0.1)';
    ctx.stroke();

    var x0 = 54;
    var x1 = 486;
    var innerW = x1 - x0;

    /* 브랜드 알약 + 날짜 */
    var brand = '🧾 현실영수증';
    FR.setFont(ctx, '900', 17, FR.FONT_SANS);
    var bW = ctx.measureText(brand).width;
    FR.roundRect(ctx, x0, 56, bW + 30, 36, 18);
    ctx.fillStyle = '#1F1A15';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(brand, x0 + 15, 81);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#8B8072';
    FR.setFont(ctx, '700', 14, FR.FONT_MONO);
    ctx.fillText(FR.RECEIPT_DATE, x1, 80);

    /* 빈 상태 (입력 전) */
    if (!r) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '120px ' + FR.FONT_EMOJI;
      ctx.fillText('💸', W / 2, 350);
      ctx.textBaseline = 'alphabetic';

      ctx.fillStyle = '#1F1A15';
      FR.setFont(ctx, '900', 34, FR.FONT_SANS);
      ctx.fillText('사고 싶은 것의 가격을', W / 2, 496);
      ctx.fillText('입력하면 바로 계산해 드려요!', W / 2, 544);

      ctx.fillStyle = '#7A6E60';
      FR.setFont(ctx, '700', 20, FR.FONT_SANS);
      ctx.fillText('가격과 시급(또는 월 실수령액)만 넣으면 끝', W / 2, 604);

      FR.dashedLine(ctx, x0, x1, 842, 7, 6, '#D6C7AE', 1.5);
      ctx.fillStyle = '#8B8072';
      FR.fitFontSize(
        ctx,
        '현실영수증 · 돈과 시간을 솔직하게 계산하는 초간단 도구',
        innerW,
        14,
        10,
        '700',
        FR.FONT_SANS
      );
      ctx.fillText('현실영수증 · 돈과 시간을 솔직하게 계산하는 초간단 도구', W / 2, 873);
      ctx.restore();
      return;
    }

    /* 물건 이름 (한 줄, 길면 자동 축소/말줄임) */
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5B5146';
    FR.setFont(ctx, '800', 20, FR.FONT_SANS);
    ctx.fillText('이거 사려면 몇 시간 일해야 해?', x0, 132);

    ctx.fillStyle = '#1F1A15';
    FR.fitFontSize(ctx, r.name, innerW, 38, 22, '900', FR.FONT_SANS);
    var nameText = ctx.measureText(r.name).width > innerW ? truncateLine(ctx, r.name, innerW) : r.name;
    ctx.fillText(nameText, x0, 188);

    /* 가격 */
    ctx.fillStyle = '#1F1A15';
    var priceText = FR.num(r.price) + '원';
    FR.fitFontSize(ctx, priceText, innerW, 68, 34, '900', FR.FONT_SANS);
    ctx.fillText(priceText, x0, 282);

    /* 구분선 */
    FR.dashedLine(ctx, x0, x1, 308, 8, 6, '#D6C7AE', 1.5);

    /* 회사에서 N일 N시간 N분 버텨야 해요 */
    ctx.fillStyle = '#5B5146';
    FR.setFont(ctx, '800', 25, FR.FONT_SANS);
    ctx.fillText('회사에서', x0, 350);

    ctx.fillStyle = '#FF4D2E';
    FR.fitFontSize(ctx, r.durationText, innerW, 86, 44, '900', FR.FONT_SANS);
    ctx.fillText(r.durationText, x0, 440);

    ctx.fillStyle = '#1F1A15';
    FR.setFont(ctx, '900', 44, FR.FONT_SANS);
    ctx.fillText('버텨야 해요', x0, 498);

    /* 한 줄 평 배지 */
    var badgeText = r.verdict.emoji + ' ' + r.verdict.text;
    FR.fitFontSize(ctx, badgeText, innerW - 48, 28, 17, '900', FR.FONT_SANS);
    var badgeW = Math.min(innerW, ctx.measureText(badgeText).width + 56);
    var badgeX = (W - badgeW) / 2;
    var badgeTop = 524;
    FR.roundRect(ctx, badgeX, badgeTop, badgeW, 64, 32);
    ctx.fillStyle = r.verdict.bg;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = r.verdict.color;
    ctx.stroke();
    ctx.fillStyle = r.verdict.color;
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, W / 2, badgeTop + 42);

    /* 현실 비교 2×2 타일 */
    var tiles = [
      { bg: '#FFF3D6', label: '🍚 국밥 (1만 원)', value: r.gukbap + '그릇' },
      { bg: '#E7F6EC', label: '☕ 아메리카노 (4,500원)', value: r.americano + '잔' },
      { bg: '#E8F0FF', label: '⏰ 최저시급 알바', value: r.minWageText },
      { bg: '#FFE8F0', label: '💰 내 월급의', value: r.salaryPct }
    ];
    var tilesTop = 614;
    var gap = 12;
    var tileW = (innerW - gap) / 2;
    var tileH = 96;

    for (var t = 0; t < tiles.length; t++) {
      var col = t % 2;
      var row = Math.floor(t / 2);
      var tx = x0 + col * (tileW + gap);
      var ty = tilesTop + row * (tileH + gap);

      FR.roundRect(ctx, tx, ty, tileW, tileH, 20);
      ctx.fillStyle = tiles[t].bg;
      ctx.fill();
      FR.roundRect(ctx, tx, ty, tileW, tileH, 20);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(31, 26, 21, 0.08)';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#6B6156';
      FR.fitFontSize(ctx, tiles[t].label, tileW - 16, 15.5, 10.5, '800', FR.FONT_SANS);
      ctx.fillText(tiles[t].label, tx + tileW / 2, ty + 37);

      ctx.fillStyle = '#1F1A15';
      FR.fitFontSize(ctx, tiles[t].value, tileW - 16, 30, 18, '900', FR.FONT_SANS);
      ctx.fillText(tiles[t].value, tx + tileW / 2, ty + 78);
    }

    var tilesBottom = tilesTop + tileH * 2 + gap;

    /* 푸터 */
    var divY = tilesBottom + 24;
    FR.dashedLine(ctx, x0, x1, divY, 7, 6, '#D6C7AE', 1.5);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#7A6E60';
    var foot1 = '현실영수증 · 돈과 시간을 솔직하게 계산하는 초간단 도구';
    FR.fitFontSize(ctx, foot1, innerW, 14, 10, '700', FR.FONT_SANS);
    ctx.fillText(foot1, W / 2, divY + 31);

    ctx.fillStyle = '#8B8072';
    FR.fitFontSize(ctx, r.basisText, innerW, 13, 9, '600', FR.FONT_MONO);
    ctx.fillText(r.basisText, W / 2, divY + 56);

    ctx.restore();
  }

  function drawCard(canvas, data, scale) {
    var s = scale || 1.5;
    canvas.width = Math.round(CARD_W * s);
    canvas.height = Math.round(CARD_H * s);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    paintCard(ctx, data);
  }

  /* ------------------------------ 상태 / UI ------------------------------ */

  function loadState() {
    var saved = FR.load(STORE_KEY, null);
    var src = saved && typeof saved === 'object' ? saved : {};
    return {
      name: typeof src.name === 'string' ? src.name.slice(0, 20) : DEFAULTS.name,
      price: clampNum(src.price, 0, 999999999999, DEFAULTS.price),
      mode: src.mode === 'salary' ? 'salary' : 'hourly',
      hourly: clampNum(src.hourly, 0, 999999999, DEFAULTS.hourly),
      salary: clampNum(src.salary, 0, 999999999999, DEFAULTS.salary),
      monthlyHours: clampNum(src.monthlyHours, 0, 744, DEFAULTS.monthlyHours)
    };
  }

  function saveState() {
    var ok = FR.save(STORE_KEY, state);
    if (!ok && !storageWarned) {
      storageWarned = true;
      FR.toast('브라우저 저장이 막혀 있어요. 새로고침하면 입력 내용이 사라질 수 있어요.');
    }
  }

  function syncFormFromState() {
    els.itemName.value = state.name;
    els.price.value = state.price ? FR.num(state.price) : '';
    els.hourly.value = state.hourly ? FR.num(state.hourly) : '';
    els.salary.value = state.salary ? FR.num(state.salary) : '';
    els.monthlyHours.value = state.monthlyHours ? String(state.monthlyHours) : '';
    syncModeUi();
  }

  function syncModeUi() {
    FR.$$('.seg [data-mode]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-mode') === state.mode ? 'true' : 'false');
    });
    if (els.hourlyField) els.hourlyField.hidden = state.mode !== 'hourly';
    if (els.salaryField) els.salaryField.hidden = state.mode !== 'salary';
  }

  function syncChips() {
    FR.$$('.chip--price').forEach(function (chip) {
      var match =
        Number(chip.getAttribute('data-price')) === Number(state.price) &&
        (chip.getAttribute('data-name') || '') === state.name.trim();
      chip.classList.toggle('is-active', !!match);
      chip.setAttribute('aria-pressed', match ? 'true' : 'false');
    });
  }

  function updateRateHint() {
    if (!els.rateHint) return;
    var hh = state.monthlyHours;
    if (!isFinite(hh) || hh <= 0) {
      els.rateHint.innerHTML =
        '월 근무시간을 <strong>1시간 이상</strong> 입력해 주세요. 보통 주 40시간 근무는 <strong>209시간</strong>이에요.';
      return;
    }
    if (state.mode === 'salary') {
      if (state.salary > 0) {
        var eff = state.salary / hh;
        els.rateHint.innerHTML =
          '월 실수령액 <strong>' + FR.won(state.salary) + '</strong>을 월 <strong>' + FR.num(hh) +
          '시간</strong>으로 나누면 환산 시급은 <strong>' + FR.won(Math.round(eff)) + '</strong>이에요.';
      } else {
        els.rateHint.innerHTML = '월 실수령액을 입력하면 환산 시급이 계산돼요.';
      }
    } else if (state.hourly > 0) {
      els.rateHint.innerHTML =
        '시급 <strong>' + FR.won(state.hourly) + '</strong>이면 한 달(' + FR.num(hh) + '시간)에 <strong>' +
        FR.won(state.hourly * hh) + '</strong> 벌어요. 하루 8시간 급여는 <strong>' +
        FR.won(state.hourly * 8) + '</strong>이에요.';
    } else {
      els.rateHint.innerHTML = '시급을 입력하면 월 환산 급여가 계산돼요.';
    }
  }

  function scheduleRender() {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(function () {
      frameId = null;
      try {
        drawCard(els.canvas, currentResult(), 1.5);
      } catch (e) {
        /* 아주 오래된 브라우저는 조용히 무시 */
      }
    });
  }

  function onChange() {
    saveState();
    updateRateHint();
    syncChips();
    scheduleRender();
  }

  /* ------------------------------ 이벤트 ------------------------------ */

  function bind() {
    els.itemName.addEventListener('input', function () {
      state.name = els.itemName.value.slice(0, 20);
      onChange();
    });

    els.price.addEventListener('input', function () {
      var digits = FR.parseDigits(els.price.value).slice(0, 12);
      if (digits === '') {
        state.price = 0;
        els.price.value = '';
      } else {
        state.price = Math.min(999999999999, parseInt(digits, 10) || 0);
        els.price.value = FR.num(state.price);
      }
      onChange();
    });

    els.hourly.addEventListener('input', function () {
      var digits = FR.parseDigits(els.hourly.value).slice(0, 9);
      if (digits === '') {
        state.hourly = 0;
        els.hourly.value = '';
      } else {
        state.hourly = parseInt(digits, 10) || 0;
        els.hourly.value = FR.num(state.hourly);
      }
      onChange();
    });

    els.salary.addEventListener('input', function () {
      var digits = FR.parseDigits(els.salary.value).slice(0, 12);
      if (digits === '') {
        state.salary = 0;
        els.salary.value = '';
      } else {
        state.salary = Math.min(999999999999, parseInt(digits, 10) || 0);
        els.salary.value = FR.num(state.salary);
      }
      onChange();
    });

    els.monthlyHours.addEventListener('input', function () {
      var digits = FR.parseDigits(els.monthlyHours.value).slice(0, 3);
      if (digits === '') {
        state.monthlyHours = 0;
        els.monthlyHours.value = '';
      } else {
        var h = Math.min(744, parseInt(digits, 10) || 0);
        state.monthlyHours = h;
        els.monthlyHours.value = String(h);
      }
      onChange();
    });

    FR.$$('.seg [data-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.mode = btn.getAttribute('data-mode') === 'salary' ? 'salary' : 'hourly';
        syncModeUi();
        onChange();
      });
    });

    FR.$$('.chip--price').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var price = Number(chip.getAttribute('data-price')) || 0;
        var name = chip.getAttribute('data-name') || '';
        state.price = price;
        state.name = name;
        els.price.value = FR.num(price);
        els.itemName.value = name;
        onChange();
      });
    });

    if (els.minWageBtn) {
      els.minWageBtn.addEventListener('click', function () {
        state.hourly = FR.MIN_WAGE_2026;
        els.hourly.value = FR.num(state.hourly);
        if (state.mode !== 'hourly') {
          state.mode = 'hourly';
          syncModeUi();
        }
        onChange();
      });
    }

    FR.$$('[data-action="save-png"]').forEach(function (btn) {
      btn.addEventListener('click', savePng);
    });
    FR.$$('[data-action="copy-text"]').forEach(function (btn) {
      btn.addEventListener('click', copyResult);
    });
    FR.$$('[data-action="add-receipt"]').forEach(function (btn) {
      btn.addEventListener('click', addToReceipt);
    });
  }

  function savePng() {
    var r = currentResult();
    if (!r) {
      FR.toast('가격과 시급(또는 월 실수령액)을 먼저 입력해 주세요.');
      return;
    }
    var off = document.createElement('canvas');
    drawCard(off, r, 2); /* 540 × 2 = 1080, 960 × 2 = 1920 */
    var safe = String(state.name || '').replace(/[^0-9A-Za-z가-힣_-]/g, '').slice(0, 12) || '물건';
    FR.downloadCanvas(off, '현실영수증_환산기_' + safe + '.png', function (ok) {
      if (ok) {
        FR.toast('🖼️ 짤 이미지를 저장했어요! (1,080 × 1,920 PNG)');
      } else {
        FR.toast('저장에 실패했어요. 미리보기를 길게 눌러 저장해 보세요.');
      }
    });
  }

  function copyResult() {
    var r = currentResult();
    if (!r) {
      FR.toast('가격과 시급(또는 월 실수령액)을 먼저 입력해 주세요.');
      return;
    }
    FR.copy(buildText(r)).then(function (ok) {
      FR.toast(
        ok
          ? '📋 결과 텍스트를 복사했어요! 카톡에 붙여넣어 보세요.'
          : '복사하지 못했어요. 브라우저 메뉴의 복사를 이용해 주세요.'
      );
    });
  }

  function addToReceipt() {
    var r = currentResult();
    if (!r) {
      FR.toast('가격과 시급(또는 월 실수령액)을 먼저 입력해 주세요.');
      return;
    }
    var ok = FR.save(PENDING_KEY, {
      label: r.receiptLabel.slice(0, 28),
      value: Math.round(r.price),
      type: 'won',
      addedAt: Date.now()
    });
    if (!ok) {
      FR.toast('브라우저 저장이 막혀 영수증으로 담지 못했어요.');
      return;
    }
    window.location.href = './receipt.html?from=worktime';
  }

  /* ------------------------------ 초기화 ------------------------------ */

  function init() {
    els.canvas = el('worktimeCanvas');
    els.itemName = el('itemName');
    els.price = el('price');
    els.hourly = el('hourly');
    els.salary = el('salary');
    els.monthlyHours = el('monthlyHours');
    els.hourlyField = el('hourlyField');
    els.salaryField = el('salaryField');
    els.rateHint = el('rateHint');
    els.minWageBtn = el('minWageBtn');

    state = loadState();
    syncFormFromState();
    bind();
    updateRateHint();
    syncChips();
    scheduleRender();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
