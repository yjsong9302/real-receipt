/*!
 * 현실영수증 — 공용 스크립트 (외부 라이브러리 0개, 바닐라 JS)
 * - 숫자/원화 포맷, localStorage 브리지, 토스트, 클립보드, PNG 다운로드
 * - Canvas 유틸(줄바꿈, 둥근 사각형, 지그재그 종이, 바코드)
 * - 2026 인생 영수증 Canvas 렌더러 + 텍스트 빌더
 */
(function (global) {
  'use strict';

  var FR = global.FR || {};

  /* ------------------------------ 설정 ------------------------------ */

  FR.RECEIPT_DATE = '2026.12.23';
  FR.MIN_WAGE_2026 = 10320;
  FR.DEFAULT_MONTHLY_HOURS = 209;
  FR.MAX_RECEIPT_ITEMS = 12;
  FR.STORAGE_PREFIX = 'fun-receipt.v1.';

  FR.FONT_SANS =
    '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "NanumGothic", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  FR.FONT_MONO =
    '"SFMono-Regular", Menlo, Consolas, "D2Coding", "Apple SD Gothic Neo", "Malgun Gothic", monospace';
  FR.FONT_EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';

  FR.THEMES = {
    classic: {
      id: 'classic',
      name: '클래식 크림',
      swatch: '#FFF3D6',
      paper: '#FFFDF6',
      ink: '#1E1A15',
      sub: '#7A6E60',
      divider: '#6E6356',
      accent: '#E8590C',
      soft: '#F5EBD9',
      stamp: '#D6336C',
      watermark: 'rgba(30, 26, 21, 0.055)',
      barcode: '#1E1A15'
    },
    dark: {
      id: 'dark',
      name: '블랙 다크',
      swatch: '#1B1815',
      paper: '#181614',
      ink: '#F6F1E7',
      sub: '#A9A094',
      divider: '#767066',
      accent: '#FFD43B',
      soft: '#26221E',
      stamp: '#FF7A7A',
      watermark: 'rgba(246, 241, 231, 0.06)',
      barcode: '#F6F1E7'
    },
    pink: {
      id: 'pink',
      name: '레트로 핑크',
      swatch: '#FFD3E0',
      paper: '#FFE9F0',
      ink: '#3A1C2B',
      sub: '#8F5A72',
      divider: '#A66A80',
      accent: '#D6336C',
      soft: '#FFD6E4',
      stamp: '#7C2D5C',
      watermark: 'rgba(58, 28, 43, 0.06)',
      barcode: '#3A1C2B'
    }
  };

  /* ------------------------------ 기본 유틸 ------------------------------ */

  FR.$ = function (sel, root) {
    return (root || document).querySelector(sel);
  };

  FR.$$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  FR.escapeHtml = function (str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  FR.uid = function (prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  };

  FR.clamp = function (n, min, max) {
    n = Number(n);
    if (!isFinite(n)) n = min;
    return Math.max(min, Math.min(max, n));
  };

  /* ------------------------------ 숫자 포맷 ------------------------------ */

  FR.num = function (n) {
    var v = Number(n);
    if (!isFinite(v)) v = 0;
    return Math.round(v)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  FR.won = function (n) {
    return FR.num(n) + '원';
  };

  /* 소수점이 있으면 한 자리까지, 정수면 그대로 (예: 82.5, 30) */
  FR.score = function (n) {
    var v = Number(n) || 0;
    if (Math.abs(v - Math.round(v)) < 1e-9) return FR.num(Math.round(v));
    return (Math.round(v * 10) / 10).toFixed(1);
  };

  /* 개수 표기: 10 이상은 자연스럽게, 100 이상은 반올림 정수 (예: 29.1그릇, 66.7잔, 150그릇) */
  FR.qty = function (n) {
    var v = Number(n) || 0;
    if (v >= 100) return FR.num(Math.round(v));
    if (v >= 1) return FR.score(v);
    var small = Math.round(v * 100) / 100;
    return String(small);
  };

  /* 퍼센트 표기: 100% 이상은 정수, 그 미만은 소수 한 자리 */
  FR.pct = function (n) {
    var v = Number(n) || 0;
    if (v >= 100) return FR.num(Math.round(v)) + '%';
    return FR.score(v) + '%';
  };

  FR.parseDigits = function (str) {
    return String(str == null ? '' : str).replace(/[^0-9]/g, '');
  };

  FR.debounce = function (fn, wait) {
    var timer = null;
    return function () {
      var ctx = this;
      var args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(ctx, args);
      }, wait);
    };
  };

  /* --------------------------- localStorage 브리지 --------------------------- */

  FR.load = function (key, fallback) {
    try {
      var raw = global.localStorage.getItem(FR.STORAGE_PREFIX + key);
      if (raw === null || raw === undefined) return fallback;
      var value = JSON.parse(raw);
      return value === null || value === undefined ? fallback : value;
    } catch (e) {
      return fallback;
    }
  };

  FR.save = function (key, value) {
    try {
      global.localStorage.setItem(FR.STORAGE_PREFIX + key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  };

  FR.remove = function (key) {
    try {
      global.localStorage.removeItem(FR.STORAGE_PREFIX + key);
      return true;
    } catch (e) {
      return false;
    }
  };

  /* ------------------------------ 토스트 ------------------------------ */

  var toastTimer = null;

  FR.toast = function (message) {
    var el = document.getElementById('fr-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'fr-toast';
      el.className = 'fr-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-show');
    }, 2800);
  };

  /* ------------------------------ 클립보드 ------------------------------ */

  FR.copy = function (text) {
    return new Promise(function (resolve) {
      function fallback() {
        try {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.top = '-9999px';
          ta.style.left = '-9999px';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          ta.setSelectionRange(0, ta.value.length);
          var ok = false;
          try {
            ok = document.execCommand('copy');
          } catch (e) {
            ok = false;
          }
          document.body.removeChild(ta);
          resolve(!!ok);
        } catch (e2) {
          resolve(false);
        }
      }

      if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText && global.isSecureContext) {
        global.navigator.clipboard.writeText(text).then(
          function () {
            resolve(true);
          },
          fallback
        );
      } else {
        fallback();
      }
    });
  };

  /* ------------------------------ PNG 저장 ------------------------------ */

  FR.downloadCanvas = function (canvas, filename, onDone) {
    function trigger(url, shouldRevoke) {
      try {
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.rel = 'noopener';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        if (shouldRevoke) {
          setTimeout(function () {
            try {
              URL.revokeObjectURL(url);
            } catch (e) {
              /* noop */
            }
          }, 5000);
        }
        if (onDone) onDone(true);
      } catch (err) {
        if (onDone) onDone(false);
      }
    }

    try {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) {
            trigger(canvas.toDataURL('image/png'), false);
            return;
          }
          trigger(URL.createObjectURL(blob), true);
        }, 'image/png');
      } else {
        trigger(canvas.toDataURL('image/png'), false);
      }
    } catch (e) {
      if (onDone) onDone(false);
    }
  };

  /* ------------------------------ Canvas 유틸 ------------------------------ */

  FR.createMeasure = function () {
    var c = document.createElement('canvas');
    return c.getContext('2d');
  };

  function makeFont(weight, size, family) {
    return weight + ' ' + size + 'px ' + (family || FR.FONT_SANS) + ', ' + FR.FONT_EMOJI + ', sans-serif';
  }

  FR.setFont = function (ctx, weight, size, family) {
    ctx.font = makeFont(weight, size, family);
  };

  /* maxWidth 안에 들어올 때까지 글자 크기를 startSize → minSize로 줄이고, 적용된 크기를 반환 */
  FR.fitFontSize = function (ctx, text, maxWidth, startSize, minSize, weight, family) {
    var size = startSize;
    while (size > minSize) {
      ctx.font = makeFont(weight, size, family);
      if (ctx.measureText(String(text)).width <= maxWidth) break;
      size -= 1;
    }
    ctx.font = makeFont(weight, size, family);
    return size;
  };

  /* 한글은 띄어쓰기 단위로 줄바꿈하고, 한 단어가 너무 길면 글자 단위로 쪼갭니다. */
  FR.wrapLines = function (ctx, text, maxWidth) {
    var raw = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var out = [];
    var paras = raw.split('\n');

    for (var p = 0; p < paras.length; p++) {
      var para = paras[p];
      if (para === '') {
        out.push('');
        continue;
      }
      var words = para.split(' ');
      var line = '';
      for (var w = 0; w < words.length; w++) {
        var word = words[w];
        if (word === '') continue;
        var candidate = line === '' ? word : line + ' ' + word;
        if (ctx.measureText(candidate).width <= maxWidth) {
          line = candidate;
          continue;
        }
        if (line !== '') {
          out.push(line);
          line = '';
        }
        if (ctx.measureText(word).width > maxWidth) {
          var chunk = '';
          for (var c = 0; c < word.length; c++) {
            var ch = word.charAt(c);
            if (chunk !== '' && ctx.measureText(chunk + ch).width > maxWidth) {
              out.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          line = chunk;
        } else {
          line = word;
        }
      }
      if (line !== '') out.push(line);
    }

    if (out.length === 0) out.push('');
    return out;
  };

  FR.roundRect = function (ctx, x, y, w, h, r) {
    var rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  };

  /* 위·아래가 지그재그인 영수증 종이 외곽선 */
  FR.paperPath = function (ctx, x, y, w, h, toothW, toothH) {
    var count = Math.max(1, Math.floor(w / toothW));
    var step = w / count;
    var i;
    ctx.beginPath();
    ctx.moveTo(x, y + toothH);
    for (i = 0; i < count; i++) {
      ctx.lineTo(x + step * i + step / 2, y);
      ctx.lineTo(x + step * (i + 1), y + toothH);
    }
    ctx.lineTo(x + w, y + h - toothH);
    for (i = count; i > 0; i--) {
      ctx.lineTo(x + step * i - step / 2, y + h);
      ctx.lineTo(x + step * (i - 1), y + h - toothH);
    }
    ctx.lineTo(x, y + toothH);
    ctx.closePath();
  };

  FR.dashedLine = function (ctx, x1, x2, y, dash, gap, color, lineWidth) {
    ctx.save();
    ctx.strokeStyle = color || '#000';
    ctx.lineWidth = lineWidth || 1.5;
    ctx.setLineDash([dash || 6, gap || 5]);
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
    ctx.restore();
  };

  FR.hash32 = function (str) {
    var h = 2166136261;
    var s = String(str == null ? '' : str);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  /* 문자열 시드로 항상 같은 바코드 막대를 그립니다. */
  FR.drawBarcode = function (ctx, x, y, w, h, seed, color) {
    var s = FR.hash32(seed || 'fun-receipt') || 123456789;
    function rnd() {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    }

    var modules = 90;
    var unit = w / modules;
    var bars = [];
    var used = 0;
    var guard = 0;
    while (used < modules - 2 && guard < 400) {
      guard++;
      var barW = 1 + Math.floor(rnd() * 3);
      var gapW = 1 + Math.floor(rnd() * 2);
      if (used + barW > modules - 2) break;
      bars.push([used + 1, barW]);
      used += barW + gapW;
    }

    ctx.save();
    ctx.fillStyle = color || '#111';
    for (var i = 0; i < bars.length; i++) {
      ctx.fillRect(x + bars[i][0] * unit, y, Math.max(1, bars[i][1] * unit), h);
    }
    /* 양 끝 가드 바 */
    ctx.fillRect(x, y, Math.max(2, unit * 1.6), h);
    ctx.fillRect(x + w - Math.max(2, unit * 1.6), y, Math.max(2, unit * 1.6), h);
    ctx.restore();
  };

  /* =====================================================================
     2026 인생 영수증 — 모델
     ===================================================================== */

  FR.defaultReceipt = function () {
    return {
      nickname: '지갑요정',
      title: '2026 인생 정산 영수증',
      theme: 'classic',
      items: [
        { id: 'd1', label: '올해 제일 잘 산 것', type: 'won', value: 150000 },
        { id: 'd2', label: '최악의 탕진', type: 'won', value: 89900 },
        { id: 'd3', label: '올해 최다 소비', type: 'won', value: 720000 },
        { id: 'd4', label: '올해의 웃픈 순간', type: 'score', value: 92 },
        { id: 'd5', label: '2027년 소원 (이뤄질 확률)', type: 'score', value: 73 },
        { id: 'd6', label: '내년에도 또 살 것', type: 'won', value: 240000 }
      ],
      memo: '내년엔 조금 덜 쓰고, 진짜 좋은 것에만 쓰기',
      rating: 4,
      stamp: '행복하게 탕진함'
    };
  };

  FR.normalizeReceipt = function (data) {
    var def = FR.defaultReceipt();
    var src = data && typeof data === 'object' ? data : {};
    var out = {
      nickname: typeof src.nickname === 'string' ? src.nickname.slice(0, 16) : def.nickname,
      title: typeof src.title === 'string' ? src.title.slice(0, 30) : def.title,
      theme: FR.THEMES[src.theme] ? src.theme : def.theme,
      items: [],
      memo: typeof src.memo === 'string' ? src.memo.slice(0, 90) : def.memo,
      rating: Math.max(1, Math.min(5, Math.round(Number(src.rating) || def.rating))),
      stamp: typeof src.stamp === 'string' ? src.stamp.slice(0, 22) : def.stamp
    };

    if (Array.isArray(src.items)) {
      for (var i = 0; i < src.items.length && out.items.length < FR.MAX_RECEIPT_ITEMS; i++) {
        var it = src.items[i];
        if (!it || typeof it !== 'object') continue;
        var type = it.type === 'score' ? 'score' : 'won';
        var value = Number(it.value);
        if (!isFinite(value) || value < 0) value = 0;
        value = Math.round(value);
        if (type === 'score') value = Math.min(100, value);
        else value = Math.min(999999999999, value);
        out.items.push({
          id: typeof it.id === 'string' && it.id ? it.id.slice(0, 24) : FR.uid('item'),
          label: typeof it.label === 'string' ? it.label.slice(0, 30) : '',
          type: type,
          value: value
        });
      }
    }
    if (out.items.length === 0) {
      out.items = def.items.map(function (it) {
        return { id: it.id, label: it.label, type: it.type, value: it.value };
      });
    }
    return out;
  };

  /* --------------------------- 영수증 텍스트 --------------------------- */

  FR.buildReceiptText = function (model) {
    var m = FR.normalizeReceipt(model);
    var lines = [];
    var title = m.title.trim() || '2026 인생 정산 영수증';
    var nickname = m.nickname.trim() || '익명의 소비자';

    lines.push('🧾 ' + title);
    lines.push('고객: ' + nickname + ' · ' + FR.RECEIPT_DATE);
    lines.push('────────────────────');

    var total = 0;
    var wonCount = 0;
    var scoreSum = 0;
    var scoreCount = 0;

    for (var i = 0; i < m.items.length; i++) {
      var it = m.items[i];
      var label = (it.label || '').trim() || '항목 ' + (i + 1);
      if (it.type === 'score') {
        scoreSum += it.value;
        scoreCount++;
        lines.push('· ' + label + ' — ' + FR.num(it.value) + '점');
      } else {
        total += it.value;
        wonCount++;
        lines.push('· ' + label + ' — ' + FR.won(it.value));
      }
    }
    if (wonCount === 0) {
      lines.push('· (금액 항목 없음)');
    }

    lines.push('────────────────────');
    lines.push('💰 총 결제 금액: ' + FR.won(total));
    if (scoreCount > 0) {
      lines.push('⭐ 평균 점수: ' + FR.score(scoreSum / scoreCount) + '점');
    }

    var rating = Math.max(1, Math.min(5, Math.round(Number(m.rating) || 0)));
    var stars = '';
    for (var s = 0; s < 5; s++) stars += s < rating ? '★' : '☆';
    lines.push('2026 만족도: ' + stars + ' (' + rating + '/5)');

    if (m.memo.trim()) lines.push('한마디: ' + m.memo.trim());
    if (m.stamp.trim()) lines.push('[도장] ' + m.stamp.trim());

    lines.push('────────────────────');
    lines.push('현실영수증 — 돈과 시간을 솔직하게 계산하는 초간단 도구');
    return lines.join('\n');
  };

  /* =====================================================================
     영수증 Canvas 렌더러
     ===================================================================== */

  var RECEIPT_W = 432;
  var RECEIPT_PAD = 28;
  var RECEIPT_TOOTH_H = 12;
  var RECEIPT_TOOTH_W = 16;

  function planReceipt(model, theme) {
    var m = FR.createMeasure();
    var W = RECEIPT_W;
    var pad = RECEIPT_PAD;
    var x0 = pad;
    var x1 = W - pad;
    var innerW = x1 - x0;
    var y = RECEIPT_TOOTH_H + 26;
    var L = { W: W, x0: x0, x1: x1, innerW: innerW };

    /* 1. 상단 태그라인 */
    FR.setFont(m, '700', 11, FR.FONT_MONO);
    L.tagline = { text: '· REAL LIFE RECEIPT ·', y: y + 8 };
    y += 22;

    /* 2. 제목 */
    var title = String(model.title == null ? '' : model.title).trim() || '2026 인생 정산 영수증';
    FR.setFont(m, '900', 27, FR.FONT_SANS);
    var titleLines = FR.wrapLines(m, title, innerW);
    L.title = { lines: titleLines, top: y, lineH: 35 };
    y += titleLines.length * 35 + 2;

    /* 3. 고객/날짜/번호 */
    L.dividerMeta = y + 6;
    y += 20;
    var nickname = String(model.nickname == null ? '' : model.nickname).trim() || '익명의 소비자';
    var serial = String((FR.hash32(nickname + '|' + title) % 900000) + 100000);
    L.serial = serial;
    L.meta = {
      top: y,
      rows: [
        { label: '고객', value: nickname },
        { label: '발행일', value: FR.RECEIPT_DATE },
        { label: '영수증 번호', value: 'NO. 2026-' + serial }
      ]
    };
    y += 3 * 26 + 4;

    /* 4. 항목 */
    L.dividerItems = y;
    y += 18;

    var items = [];
    var list = Array.isArray(model.items) ? model.items : [];
    var total = 0;
    var wonCount = 0;
    var scoreSum = 0;
    var scoreCount = 0;

    for (var i = 0; i < list.length; i++) {
      var it = list[i] || {};
      var label = String(it.label == null ? '' : it.label).trim() || '항목 ' + (i + 1);
      var type = it.type === 'score' ? 'score' : 'won';
      var raw = Number(it.value);
      if (!isFinite(raw) || raw < 0) raw = 0;
      var val = Math.round(raw);
      if (type === 'score') {
        val = Math.min(100, val);
        scoreSum += val;
        scoreCount++;
      } else {
        val = Math.min(999999999999, val);
        total += val;
        wonCount++;
      }
      var valueText = type === 'score' ? FR.num(val) + '점' : FR.num(val) + '원';
      var vSize = FR.fitFontSize(m, valueText, 150, 17, 12, '700', FR.FONT_MONO);
      FR.setFont(m, '700', 17, FR.FONT_MONO);
      var vWidth = Math.max(m.measureText(valueText).width, 56);
      FR.setFont(m, '700', 16, FR.FONT_SANS);
      var lines = FR.wrapLines(m, label, Math.max(90, innerW - vWidth - 16));
      if (lines.length > 3) {
        lines = lines.slice(0, 3);
        lines[2] = lines[2] + '…';
      }
      var rowH = Math.max(lines.length * 22, 22) + 13;
      items.push({
        type: type,
        lines: lines,
        valueText: valueText,
        valueSize: vSize,
        top: y,
        rowH: rowH
      });
      y += rowH;
    }
    L.items = items;

    if (items.length === 0) {
      L.empty = { text: '아직 항목이 없어요. 항목을 추가해 보세요!', top: y + 6 };
      y += 34;
    }
    y += 4;

    /* 5. 합계 */
    L.dividerTotal = y;
    y += 20;
    var totalText = FR.num(total) + '원';
    L.total = {
      top: y,
      text: totalText,
      captionLeft: '총 결제 금액',
      captionRight: '총 ' + items.length + '건 · 금액 ' + wonCount + '건'
    };
    y += 62;

    L.avg = null;
    if (scoreCount > 0) {
      L.avg = { top: y, text: FR.score(scoreSum / scoreCount) + '점' };
      y += 25;
    }
    L.pay = { top: y, text: '2026년의 땀과 눈물' };
    y += 30;

    /* 6. 별점 */
    L.dividerRating = y;
    y += 20;
    L.rating = { top: y, value: Math.max(1, Math.min(5, Math.round(Number(model.rating) || 0))) };
    y += 38;

    /* 7. 한마디 메모 */
    L.dividerMemo = y;
    y += 18;
    var memo = String(model.memo == null ? '' : model.memo).trim();
    L.memo = null;
    if (memo) {
      FR.setFont(m, '600', 15, FR.FONT_SANS);
      var memoLines = FR.wrapLines(m, memo, innerW - 36);
      var boxH = memoLines.length * 24 + 52;
      L.memo = { lines: memoLines, top: y, height: boxH, firstBaseline: y + 46 };
      y += boxH + 18;
    }

    /* 8. 도장 */
    var stamp = String(model.stamp == null ? '' : model.stamp).trim();
    L.stamp = null;
    if (stamp) {
      FR.setFont(m, '900', 21, FR.FONT_SANS);
      var stLines = FR.wrapLines(m, stamp, 196);
      if (stLines.length > 2) stLines = stLines.slice(0, 2);
      var stMaxW = 0;
      for (var s1 = 0; s1 < stLines.length; s1++) {
        stMaxW = Math.max(stMaxW, m.measureText(stLines[s1]).width);
      }
      var boxW = Math.max(158, Math.min(252, stMaxW + 56));
      var boxH2 = 26 + stLines.length * 30 + 26;
      L.stamp = {
        lines: stLines,
        cx: x1 - boxW / 2 - 6,
        cy: y + boxH2 / 2 + 8,
        w: boxW,
        h: boxH2
      };
      y += boxH2 + 30;
    }

    /* 9. 바코드 + 푸터 */
    L.dividerFoot = y;
    y += 16;
    L.barcode = { x: Math.round((W - 236) / 2), y: y, w: 236, h: 52 };
    y += 52 + 18;
    L.code = { text: '2026 1223 ' + serial + ' 2027', baseline: y + 10 };
    y += 28;

    FR.setFont(m, '600', 12, FR.FONT_SANS);
    var f1 = FR.wrapLines(m, '이 영수증은 2026년의 감정 소비를 인증합니다.', innerW);
    L.foot1 = { lines: f1, top: y };
    y += f1.length * 18 + 4;

    FR.setFont(m, '800', 12, FR.FONT_SANS);
    var f2 = FR.wrapLines(m, '현실영수증 · 돈과 시간을 솔직하게 계산하는 초간단 도구', innerW);
    L.foot2 = { lines: f2, top: y };
    y += f2.length * 18 + 26;

    L.height = Math.ceil(y + RECEIPT_TOOTH_H);
    return L;
  }

  function paintReceipt(ctx, model, theme, L) {
    var W = L.W;
    var H = L.height;
    var i;

    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.clearRect(0, 0, W, H);

    /* 종이 */
    FR.paperPath(ctx, 0, 0, W, H, RECEIPT_TOOTH_W, RECEIPT_TOOTH_H);
    ctx.fillStyle = theme.paper;
    ctx.fill();

    /* 워터마크 (종이 안쪽에만) */
    ctx.save();
    FR.paperPath(ctx, 0, 0, W, H, RECEIPT_TOOTH_W, RECEIPT_TOOTH_H);
    ctx.clip();
    ctx.fillStyle = theme.watermark;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    FR.setFont(ctx, '900', 36, FR.FONT_SANS);
    var row = 0;
    for (var wy = 88; wy < H - 16; wy += 150, row++) {
      for (var wx = row % 2 === 0 ? 62 : 190; wx < W + 60; wx += 228) {
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(-0.5);
        ctx.fillText('현실영수증', 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.textBaseline = 'alphabetic';

    function divider(yy) {
      FR.dashedLine(ctx, L.x0, L.x1, yy, 6, 5, theme.divider, 1.5);
    }

    /* 태그라인 */
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.sub;
    FR.setFont(ctx, '700', 11, FR.FONT_MONO);
    ctx.fillText(L.tagline.text, W / 2, L.tagline.y);

    /* 제목 */
    ctx.fillStyle = theme.ink;
    FR.setFont(ctx, '900', 27, FR.FONT_SANS);
    for (i = 0; i < L.title.lines.length; i++) {
      ctx.fillText(L.title.lines[i], W / 2, L.title.top + 26 + i * L.title.lineH);
    }

    /* 메타 */
    divider(L.dividerMeta);
    for (i = 0; i < L.meta.rows.length; i++) {
      var metaY = L.meta.top + 14 + i * 26;
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.sub;
      FR.setFont(ctx, '600', 12.5, FR.FONT_MONO);
      ctx.fillText(L.meta.rows[i].label, L.x0, metaY);

      ctx.textAlign = 'right';
      ctx.fillStyle = theme.ink;
      FR.fitFontSize(ctx, L.meta.rows[i].value, L.innerW - 104, 13, 9, '700', FR.FONT_MONO);
      ctx.fillText(L.meta.rows[i].value, L.x1, metaY);
    }

    /* 항목 */
    divider(L.dividerItems);
    for (i = 0; i < L.items.length; i++) {
      var item = L.items[i];
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.ink;
      FR.setFont(ctx, '700', 16, FR.FONT_SANS);
      for (var li = 0; li < item.lines.length; li++) {
        ctx.fillText(item.lines[li], L.x0, item.top + 15 + li * 22);
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = item.type === 'score' ? theme.accent : theme.ink;
      FR.setFont(ctx, '700', item.valueSize, FR.FONT_MONO);
      ctx.fillText(item.valueText, L.x1, item.top + 15);
    }
    if (L.empty) {
      ctx.textAlign = 'center';
      ctx.fillStyle = theme.sub;
      FR.setFont(ctx, '600', 13, FR.FONT_SANS);
      ctx.fillText(L.empty.text, W / 2, L.empty.top + 12);
    }

    /* 합계 */
    divider(L.dividerTotal);
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.ink;
    FR.setFont(ctx, '800', 13.5, FR.FONT_SANS);
    ctx.fillText(L.total.captionLeft, L.x0, L.total.top + 14);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.sub;
    FR.setFont(ctx, '600', 11.5, FR.FONT_MONO);
    ctx.fillText(L.total.captionRight, L.x1, L.total.top + 14);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.ink;
    FR.fitFontSize(ctx, L.total.text, L.innerW, 34, 19, '900', FR.FONT_SANS);
    ctx.fillText(L.total.text, L.x1, L.total.top + 51);

    if (L.avg) {
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.ink;
      FR.setFont(ctx, '800', 13.5, FR.FONT_SANS);
      ctx.fillText('평균 점수', L.x0, L.avg.top + 14);

      ctx.textAlign = 'right';
      ctx.fillStyle = theme.accent;
      FR.setFont(ctx, '700', 15, FR.FONT_MONO);
      ctx.fillText(L.avg.text, L.x1, L.avg.top + 14);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = theme.ink;
    FR.setFont(ctx, '800', 13.5, FR.FONT_SANS);
    ctx.fillText('결제 수단', L.x0, L.pay.top + 15);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.accent;
    FR.setFont(ctx, '800', 13.5, FR.FONT_SANS);
    ctx.fillText(L.pay.text, L.x1, L.pay.top + 15);

    /* 별점 */
    divider(L.dividerRating);
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.ink;
    FR.setFont(ctx, '800', 13.5, FR.FONT_SANS);
    ctx.fillText('2026 만족도', L.x0, L.rating.top + 21);

    FR.setFont(ctx, '700', 23, FR.FONT_SANS);
    var starStep = ctx.measureText('★').width + 2;
    var starsStart = L.x1 - starStep * 5;
    ctx.textAlign = 'left';
    for (i = 0; i < 5; i++) {
      var on = i < L.rating.value;
      ctx.fillStyle = on ? '#FFB703' : theme.sub;
      ctx.globalAlpha = on ? 1 : 0.5;
      ctx.fillText(on ? '★' : '☆', starsStart + i * starStep, L.rating.top + 24);
    }
    ctx.globalAlpha = 1;

    /* 한마디 */
    divider(L.dividerMemo);
    if (L.memo) {
      FR.roundRect(ctx, L.x0, L.memo.top, L.innerW, L.memo.height, 12);
      ctx.fillStyle = theme.soft;
      ctx.fill();

      FR.roundRect(ctx, L.x0, L.memo.top + 9, 5, L.memo.height - 18, 2.5);
      ctx.fillStyle = theme.accent;
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = theme.sub;
      FR.setFont(ctx, '700', 11, FR.FONT_MONO);
      ctx.fillText('한마디', L.x0 + 18, L.memo.top + 22);

      ctx.fillStyle = theme.ink;
      FR.setFont(ctx, '600', 15, FR.FONT_SANS);
      for (i = 0; i < L.memo.lines.length; i++) {
        ctx.fillText(L.memo.lines[i], L.x0 + 18, L.memo.firstBaseline + i * 24);
      }
    }

    /* 도장 */
    if (L.stamp) {
      var st = L.stamp;
      ctx.save();
      ctx.translate(st.cx, st.cy);
      ctx.rotate((-7 * Math.PI) / 180);

      FR.roundRect(ctx, -st.w / 2, -st.h / 2, st.w, st.h, 12);
      ctx.fillStyle = theme.paper;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = theme.stamp;
      ctx.stroke();

      FR.roundRect(ctx, -st.w / 2 + 7, -st.h / 2 + 7, st.w - 14, st.h - 14, 7);
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = theme.stamp;
      ctx.textAlign = 'center';
      FR.setFont(ctx, '900', 21, FR.FONT_SANS);
      var nLines = st.lines.length;
      var blockH = nLines * 30 + 16;
      var firstBaseline = -blockH / 2 + 24;
      for (i = 0; i < nLines; i++) {
        ctx.fillText(st.lines[i], 0, firstBaseline + i * 30);
      }
      FR.setFont(ctx, '700', 11, FR.FONT_MONO);
      ctx.fillText(FR.RECEIPT_DATE, 0, firstBaseline + (nLines - 1) * 30 + 21);
      ctx.restore();
    }

    /* 바코드 + 푸터 */
    divider(L.dividerFoot);
    FR.drawBarcode(
      ctx,
      L.barcode.x,
      L.barcode.y,
      L.barcode.w,
      L.barcode.h,
      (model.nickname || '') + '|' + L.serial + '|' + L.total.text,
      theme.barcode
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = theme.sub;
    FR.setFont(ctx, '600', 11, FR.FONT_MONO);
    ctx.fillText(L.code.text, W / 2, L.code.baseline);

    FR.setFont(ctx, '600', 12, FR.FONT_SANS);
    for (i = 0; i < L.foot1.lines.length; i++) {
      ctx.fillText(L.foot1.lines[i], W / 2, L.foot1.top + 11 + i * 18);
    }

    ctx.fillStyle = theme.ink;
    FR.setFont(ctx, '800', 12, FR.FONT_SANS);
    for (i = 0; i < L.foot2.lines.length; i++) {
      ctx.fillText(L.foot2.lines[i], W / 2, L.foot2.top + 11 + i * 18);
    }

    ctx.restore();
  }

  /**
   * canvas에 영수증을 그립니다.
   * @param {HTMLCanvasElement} canvas
   * @param {object} model 정규화된 영수증 모델
   * @param {object} [opts] { scale: number }
   */
  FR.renderReceipt = function (canvas, model, opts) {
    opts = opts || {};
    var theme = FR.THEMES[model.theme] || FR.THEMES.classic;
    var L = planReceipt(model, theme);
    var scale = opts.scale || Math.min(3, Math.max(2, global.devicePixelRatio || 1));

    canvas.width = Math.round(L.W * scale);
    canvas.height = Math.round(L.height * scale);

    var ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    paintReceipt(ctx, model, theme, L);
    return L;
  };

  /* =====================================================================
     광고 슬롯 (data-enabled="true" + data-client + data-slot 이 있을 때만 활성화)
     ===================================================================== */

  FR.initAdSlots = function () {
    var slots = FR.$$('.ad-slot');
    slots.forEach(function (slot) {
      if (slot.getAttribute('data-enabled') !== 'true') return;
      var client = slot.getAttribute('data-client');
      var slotId = slot.getAttribute('data-ad-slot');
      if (!client || !slotId) return;
      slot.hidden = false;
      slot.textContent = '';
      var ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.setAttribute('data-ad-client', client);
      ins.setAttribute('data-ad-slot', slotId);
      ins.setAttribute('data-ad-format', 'auto');
      ins.setAttribute('data-full-width-responsive', 'true');
      slot.appendChild(ins);
      try {
        (global.adsbygoogle = global.adsbygoogle || []).push({});
      } catch (e) {
        /* AdSense 스크립트가 없으면 조용히 넘어감 */
      }
    });
  };

  global.FR = FR;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', FR.initAdSlots);
  } else {
    FR.initAdSlots();
  }
})(window);
