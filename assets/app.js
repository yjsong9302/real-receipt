/*!
 * 현실영수증 — 공용 스크립트 (외부 라이브러리 0개, 바닐라 JS)
 * 숫자 포맷 · localStorage · 토스트 · 클립보드 · PNG 저장 · Canvas 렌더러 · 큐레이션 세트
 */
(function (global) {
  'use strict';

  var FR = global.FR || {};

  /* ------------------------------ 설정 ------------------------------ */

  FR.STORAGE_PREFIX = 'fun-receipt.v1.';
  FR.RECEIPT_DATE = '2026.12.23';
  FR.MIN_WAGE_2026 = 10320;
  FR.MONTHLY_HOURS = 209;
  FR.MAX_ITEMS = 10;
  FR.UNITS = ['원', '점', '회', '잔', '번', '건', '일', '개', '시간'];
  FR.CATS = ['탕진', '직장', '배달·커피', '현생'];
  FR.DEFAULT_NICK = '@지갑요정';
  FR.DEFAULT_TITLE = '2026 인생 영수증';

  FR.FONT =
    '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

  /* ------------------------------ 유틸 ------------------------------ */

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

  FR.clamp = function (n, min, max) {
    n = Number(n);
    if (!isFinite(n)) n = min;
    return Math.max(min, Math.min(max, n));
  };

  FR.escapeHtml = function (str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  FR.parseDigits = function (str) {
    return String(str == null ? '' : str).replace(/[^0-9]/g, '');
  };

  FR.formatValue = function (item) {
    var v = Math.max(0, Number(item && item.value) || 0);
    var unit = (item && item.unit) || '원';
    if (unit === '원') return FR.num(v) + '원';
    return FR.num(v) + unit;
  };

  /* ------------------------------ 저장소 ------------------------------ */

  FR.storage = {
    get: function (key, fallback) {
      try {
        var raw = global.localStorage.getItem(FR.STORAGE_PREFIX + key);
        if (raw == null) return fallback;
        return JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        global.localStorage.setItem(FR.STORAGE_PREFIX + key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    },
    remove: function (key) {
      try {
        global.localStorage.removeItem(FR.STORAGE_PREFIX + key);
      } catch (e) {
        /* 무시 */
      }
    }
  };

  /* ------------------------------ 토스트 ------------------------------ */

  var toastTimer = null;
  FR.toast = function (message) {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('frToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'frToast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-show');
    }, 2200);
  };

  /* ------------------------------ 클립보드 ------------------------------ */

  FR.copyFallback = function (text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  };

  FR.copyText = function (text) {
    try {
      if (
        global.navigator &&
        navigator.clipboard &&
        navigator.clipboard.writeText &&
        global.isSecureContext !== false
      ) {
        return navigator.clipboard.writeText(text).then(
          function () {
            return true;
          },
          function () {
            return FR.copyFallback(text);
          }
        );
      }
    } catch (e) {
      /* fallback */
    }
    return Promise.resolve(FR.copyFallback(text));
  };

  /* ------------------------------ PNG 저장 ------------------------------ */

  FR.downloadUrl = function (url, filename) {
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  FR.downloadCanvas = function (canvas, filename) {
    try {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) {
            FR.downloadUrl(canvas.toDataURL('image/png'), filename);
            return;
          }
          var url = URL.createObjectURL(blob);
          FR.downloadUrl(url, filename);
          setTimeout(function () {
            URL.revokeObjectURL(url);
          }, 4000);
        }, 'image/png');
      } else {
        FR.downloadUrl(canvas.toDataURL('image/png'), filename);
      }
    } catch (e) {
      FR.downloadUrl(canvas.toDataURL('image/png'), filename);
    }
  };

  /* ------------------------------ Canvas 유틸 ------------------------------ */

  FR.font = function (weight, size) {
    return (weight || 400) + ' ' + size + 'px ' + FR.FONT;
  };

  FR.roundRect = function (ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  };

  /* 글자 사이 간격(tracking)을 직접 계산해 가운데 정렬로 그립니다. */
  FR.drawTracked = function (ctx, text, cx, baselineY, tracking) {
    var chars = String(text == null ? '' : text).split('');
    var total = 0;
    var i;
    for (i = 0; i < chars.length; i++) {
      total += ctx.measureText(chars[i]).width + (i < chars.length - 1 ? tracking : 0);
    }
    var x = cx - total / 2;
    var prevAlign = ctx.textAlign;
    ctx.textAlign = 'left';
    for (i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x, baselineY);
      x += ctx.measureText(chars[i]).width + tracking;
    }
    ctx.textAlign = prevAlign;
  };

  FR.wrapLines = function (ctx, text, maxWidth) {
    var out = [];
    var paras = String(text == null ? '' : text).split('\n');
    for (var p = 0; p < paras.length; p++) {
      var words = paras[p].split(' ');
      var line = '';
      for (var i = 0; i < words.length; i++) {
        var word = words[i];
        var test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width <= maxWidth) {
          line = test;
          continue;
        }
        if (line) {
          out.push(line);
          line = '';
        }
        if (ctx.measureText(word).width <= maxWidth) {
          line = word;
          continue;
        }
        var chunk = '';
        for (var c = 0; c < word.length; c++) {
          var ch = word.charAt(c);
          if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
            out.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        line = chunk;
      }
      out.push(line);
    }
    return out;
  };

  FR.dashLine = function (ctx, x1, x2, y, color) {
    ctx.save();
    ctx.strokeStyle = color || '#D1D5DB';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
    ctx.restore();
  };

  FR.seedHash = function (str) {
    var h = 2166136261;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h >>> 0;
  };

  FR.drawBarcode = function (ctx, x, y, w, h, seedStr, color) {
    var seed = FR.seedHash(seedStr);
    var rnd = function () {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    ctx.save();
    ctx.fillStyle = color || '#111111';
    var cx = x;
    while (cx < x + w) {
      var bw = 2 + Math.floor(rnd() * 5);
      var gap = 2 + Math.floor(rnd() * 5);
      if (cx + bw > x + w) bw = x + w - cx;
      if (bw > 0) ctx.fillRect(cx, y, bw, h);
      cx += bw + gap;
    }
    ctx.restore();
  };

  /* ------------------------------ 큐레이션 세트 ------------------------------ */

  FR.SETS = [
    /* ---------- 탕진 ---------- */
    {
      id: 't1',
      cat: '탕진',
      stamp: '합리적 탕진',
      totalLabel: '총 결제 금액',
      memo: '다음 달의 나는 알아서 하겠지.',
      items: [
        { label: '올해 제일 잘 산 것', value: 218000, unit: '원' },
        { label: '최악의 탕진', value: 89900, unit: '원' },
        { label: '"필요할 것 같아서" 산 것', value: 47000, unit: '원' },
        { label: '안 쓰는 케이블·어댑터', value: 63500, unit: '원' },
        { label: '세일이라 더 많이 산 것', value: 112000, unit: '원' },
        { label: '새해 결심 (지켜질 확률)', value: 18, unit: '점' }
      ]
    },
    {
      id: 't2',
      cat: '탕진',
      stamp: '카드값 눈감아',
      totalLabel: '총 결제 금액',
      memo: '이번 달도 무사히 넘어갔으니 성공이다.',
      items: [
        { label: '새벽 2시 충동구매', value: 128000, unit: '원' },
        { label: '"한 번만 써 보자" 기계', value: 159000, unit: '원' },
        { label: '여행 가서 산 기념품', value: 54000, unit: '원' },
        { label: '반값 세일이라 산 것', value: 76500, unit: '원' },
        { label: '환불 못 한 옷', value: 89000, unit: '원' },
        { label: '후회 (100점 만점)', value: 81, unit: '점' }
      ]
    },
    {
      id: 't3',
      cat: '탕진',
      stamp: '지름은 즐거움',
      totalLabel: '총 결제 금액',
      memo: '돈은 사라지고 물건은 남는다. 대체로.',
      items: [
        { label: '행복 한 스푼', value: 34000, unit: '원' },
        { label: '게임 캐시', value: 29900, unit: '원' },
        { label: '굿즈 (한정판)', value: 112000, unit: '원' },
        { label: '모르는 사이 결제된 구독', value: 83880, unit: '원' },
        { label: '안 열어 본 강의', value: 99000, unit: '원' },
        { label: '"나중에 쓸지도" 모음', value: 41000, unit: '원' }
      ]
    },

    /* ---------- 직장 ---------- */
    {
      id: 'j1',
      cat: '직장',
      stamp: '퇴사 마려움',
      totalLabel: '회사에 쓴 내 돈',
      memo: '월요일의 나는 아직 준비가 안 됐다.',
      items: [
        { label: '월요일 출근', value: 47, unit: '회' },
        { label: '야근으로 날린 저녁', value: 31, unit: '번' },
        { label: '"내일 드려요" 미룬 일', value: 12, unit: '건' },
        { label: '커피로 버틴 오후', value: 186, unit: '잔' },
        { label: '회사에 쓴 교통비', value: 672000, unit: '원' },
        { label: '연차 쓸 용기', value: 22, unit: '점' }
      ]
    },
    {
      id: 'j2',
      cat: '직장',
      stamp: '일단 생존함',
      totalLabel: '회사에 쓴 내 돈',
      memo: '칼퇴는 못 했지만 오늘도 살아남았다.',
      items: [
        { label: '출근길 편의점 커피', value: 44000, unit: '원' },
        { label: '"긴급"이라던 전화', value: 63, unit: '건' },
        { label: '점심 메뉴 고민한 시간', value: 19, unit: '시간' },
        { label: '퇴근하고 바로 기절한 날', value: 128, unit: '일' },
        { label: '칼퇴한 날', value: 6, unit: '일' },
        { label: '번아웃 지수', value: 78, unit: '점' }
      ]
    },
    {
      id: 'j3',
      cat: '직장',
      stamp: '월급날만 기다림',
      totalLabel: '회사에 쓴 내 돈',
      memo: '통장은 스쳐 지나갔지만 경력은 남았다.',
      items: [
        { label: '월급이 들어온 날', value: 12, unit: '일' },
        { label: '월급이 제일 빨리 사라진 날', value: 3, unit: '일' },
        { label: '회식비', value: 280000, unit: '원' },
        { label: '출퇴근 교통비', value: 1056000, unit: '원' },
        { label: '업무용으로 산 문구류', value: 58000, unit: '원' },
        { label: '올해 성장 (체감)', value: 11, unit: '점' }
      ]
    },

    /* ---------- 배달·커피 ---------- */
    {
      id: 'd1',
      cat: '배달·커피',
      stamp: '카드값 눈감아',
      totalLabel: '총 결제 금액',
      memo: '배달비 아끼려다 배달 음식을 더 시켰다.',
      items: [
        { label: '배달 음식', value: 89, unit: '회' },
        { label: '배달비', value: 267000, unit: '원' },
        { label: '아메리카노', value: 214, unit: '잔' },
        { label: '"오늘만" 치킨', value: 38, unit: '번' },
        { label: '금액 맞추려 추가한 사이드', value: 74500, unit: '원' },
        { label: '새해 다이어트 의지', value: 9, unit: '점' }
      ]
    },
    {
      id: 'd2',
      cat: '배달·커피',
      stamp: '오늘만 먹자',
      totalLabel: '총 결제 금액',
      memo: '배달 앱 등급이 커리어보다 높다.',
      items: [
        { label: '단골집 치킨', value: 27, unit: '번' },
        { label: '배달비', value: 312000, unit: '원' },
        { label: '얼음 아메리카노', value: 186, unit: '잔' },
        { label: '야식으로 먹은 떡볶이', value: 43, unit: '번' },
        { label: '배달 팁', value: 58000, unit: '원' },
        { label: '"이번 달은 아낀다" 지킨 날', value: 4, unit: '일' }
      ]
    },
    {
      id: 'd3',
      cat: '배달·커피',
      stamp: '합리적 탕진',
      totalLabel: '총 결제 금액',
      memo: '커피는 연료, 배달은 생존 수단이다.',
      items: [
        { label: '아침 커피', value: 248, unit: '잔' },
        { label: '점심 배달', value: 112, unit: '번' },
        { label: '배달비', value: 336000, unit: '원' },
        { label: '편의점 디저트', value: 61000, unit: '원' },
        { label: '"건강식" 샐러드', value: 18, unit: '번' },
        { label: '샐러드에 얹은 아보카도', value: 24000, unit: '원' }
      ]
    },

    /* ---------- 현생 ---------- */
    {
      id: 'h1',
      cat: '현생',
      stamp: '일단 생존함',
      totalLabel: '총 결제 금액',
      memo: '올해도 별일 없이 잘 살아냈다. 그걸로 됨.',
      items: [
        { label: '지각한 날', value: 14, unit: '번' },
        { label: '"5분만" 더 잔 날', value: 89, unit: '번' },
        { label: '운동 가기로 한 날', value: 24, unit: '번' },
        { label: '실제로 간 날', value: 3, unit: '번' },
        { label: '편의점 지출', value: 384000, unit: '원' },
        { label: '올해 생존 점수', value: 87, unit: '점' }
      ]
    },
    {
      id: 'h2',
      cat: '현생',
      stamp: '내가 해냄',
      totalLabel: '총 결제 금액',
      memo: '거창한 건 없지만 버텨낸 것만으로 충분히 수고했다.',
      items: [
        { label: '병원 간 날', value: 5, unit: '번' },
        { label: '영양제 산 것', value: 128000, unit: '원' },
        { label: '안 먹고 남은 영양제', value: 21, unit: '개' },
        { label: '새벽 3시까지 본 숏츠', value: 47, unit: '번' },
        { label: '"일찍 자야지" 결심', value: 63, unit: '번' },
        { label: '내 마음의 통장', value: 92, unit: '점' }
      ]
    },
    {
      id: 'h3',
      cat: '현생',
      stamp: '카드값 눈감아',
      totalLabel: '총 결제 금액',
      memo: '내일의 나에게 미안한 일은 오늘로 끝.',
      items: [
        { label: '가계부 적은 날', value: 3, unit: '일' },
        { label: '가계부 안 적은 날', value: 362, unit: '일' },
        { label: '"아껴야 돼" 결심', value: 54, unit: '번' },
        { label: '편의점 지출', value: 412000, unit: '원' },
        { label: '구독 서비스', value: 38900, unit: '원' },
        { label: '남은 잔고 (체감)', value: 12, unit: '점' }
      ]
    }
  ];

  FR.cloneItems = function (items) {
    return (items || []).map(function (it) {
      return {
        label: String(it.label == null ? '' : it.label),
        value: Math.max(0, Number(it.value) || 0),
        unit: FR.UNITS.indexOf(it.unit) >= 0 ? it.unit : '원'
      };
    });
  };

  FR.stateFromSet = function (set, prev) {
    return {
      nickname: (prev && prev.nickname) || FR.DEFAULT_NICK,
      title: FR.DEFAULT_TITLE,
      stamp: set.stamp,
      memo: set.memo,
      totalLabel: set.totalLabel || '총 결제 금액',
      items: FR.cloneItems(set.items),
      setId: set.id,
      cat: set.cat
    };
  };

  FR.pickSet = function (cat, excludeId) {
    var pool =
      !cat || cat === '전체'
        ? FR.SETS.slice()
        : FR.SETS.filter(function (s) {
            return s.cat === cat;
          });
    if (!pool.length) pool = FR.SETS.slice();
    var cand = pool.filter(function (s) {
      return s.id !== excludeId;
    });
    if (!cand.length) cand = pool;
    return cand[Math.floor(Math.random() * cand.length)];
  };

  FR.totalWon = function (state) {
    return (state.items || []).reduce(function (sum, it) {
      return sum + (it.unit === '원' ? Number(it.value) || 0 : 0);
    }, 0);
  };

  FR.hasWon = function (state) {
    return (state.items || []).some(function (it) {
      return it.unit === '원';
    });
  };

  /* ------------------------------ 텍스트 내보내기 ------------------------------ */

  FR.receiptText = function (state) {
    var lines = [];
    lines.push(state.title || FR.DEFAULT_TITLE);
    lines.push((state.nickname || FR.DEFAULT_NICK) + ' · ' + FR.RECEIPT_DATE);
    lines.push('------------------------------');
    (state.items || []).forEach(function (it) {
      lines.push((it.label || '(항목)') + '  ' + FR.formatValue(it));
    });
    lines.push('------------------------------');
    if (FR.hasWon(state)) {
      lines.push((state.totalLabel || '총 결제 금액') + '  ' + FR.won(FR.totalWon(state)));
    }
    if (state.memo) {
      lines.push('');
      lines.push(state.memo);
    }
    if (state.stamp) {
      lines.push('[' + state.stamp + ']');
    }
    lines.push('');
    lines.push('현실영수증');
    return lines.join('\n');
  };

  /* ------------------------------ 영수증 Canvas (1080px) ------------------------------ */

  FR.renderReceiptCanvas = function (state) {
    var W = 1080;
    var PAD_X = 64;
    var RW = W - PAD_X * 2;
    var INNER = 60;
    var CW = RW - INNER * 2;
    var TOP = 92;
    var TOOTH = 16;

    var canvas = document.createElement('canvas');
    var ctx = canvas.getContext('2d');
    canvas.width = W;
    canvas.height = 100;

    var items = (state.items || []).slice(0, FR.MAX_ITEMS);

    /* 측정: 항목 행 */
    var itemRows = [];
    items.forEach(function (it) {
      var valText = FR.formatValue(it);
      ctx.font = FR.font(700, 32);
      var valW = ctx.measureText(valText).width;
      ctx.font = FR.font(500, 32);
      var lines = FR.wrapLines(ctx, it.label || '(항목)', Math.max(140, CW - valW - 28));
      itemRows.push({ lines: lines, valText: valText, h: lines.length * 46 });
    });
    var itemsH = 0;
    itemRows.forEach(function (r, i) {
      itemsH += r.h + (i < itemRows.length - 1 ? 20 : 0);
    });

    /* 측정: 제목 */
    var title = state.title || FR.DEFAULT_TITLE;
    var titleSize = 46;
    ctx.font = FR.font(800, titleSize);
    while (ctx.measureText(title).width > CW && titleSize > 28) {
      titleSize -= 2;
      ctx.font = FR.font(800, titleSize);
    }
    var titleH = titleSize + 28;

    /* 측정: 도장 */
    var stampText = (state.stamp || '').trim();
    var stampFontSize = 30;
    ctx.font = FR.font(800, stampFontSize);
    var stampTextW = stampText ? ctx.measureText(stampText).width : 0;
    var maxStampW = CW * 0.46;
    while (stampText && stampTextW + 44 > maxStampW && stampFontSize > 18) {
      stampFontSize -= 2;
      ctx.font = FR.font(800, stampFontSize);
      stampTextW = ctx.measureText(stampText).width;
    }
    stampTextW = stampText ? Math.min(stampTextW, maxStampW - 8) : 0;
    var stampW = stampTextW ? stampTextW + 44 : 0;
    var stampH = 70;

    /* 측정: 한마디 메모 */
    var memo = (state.memo || '').trim();
    var memoMaxW = CW - (stampW ? stampW + 36 : 0);
    ctx.font = FR.font(400, 25);
    var memoLines = memo ? FR.wrapLines(ctx, memo, Math.max(180, memoMaxW)) : [];
    var memoH = memoLines.length * 38;
    var bottomH = Math.max(memoH, stampW ? stampH : 0, 40);

    var hasWon = FR.hasWon(state);
    var totalH = hasWon ? 84 : 0;

    /* 세로 좌표 계산 */
    var y = 68;
    var yBrand = y;
    y += 40;
    var yTitle = y;
    y += titleH;
    var yMeta = y;
    y += 42;
    y += 24;
    var yDash1 = y;
    y += 4 + 26;
    var yItems = y;
    y += itemsH;
    y += 26;
    var yDash2 = y;
    y += 4 + 30;
    var yTotal = y;
    if (hasWon) y += totalH + 22;
    var yBottom = y;
    y += bottomH;
    y += 28;
    var yDash3 = y;
    y += 4 + 30;
    var yBarcode = y;
    y += 92;
    var yBarcodeNum = y;
    y += 30;
    var yFooter = y;
    y += 44;
    var RH = y + 52;

    var H = TOP + RH + TOOTH + 96;
    canvas.height = H;

    /* ------------------------------ 그리기 ------------------------------ */

    ctx = canvas.getContext('2d');
    ctx.fillStyle = '#F4F5F7';
    ctx.fillRect(0, 0, W, H);

    var rx = PAD_X;
    var ry = TOP;
    var left = rx + INNER;
    var right = rx + RW - INNER;
    var mid = W / 2;

    /* 종이 + 그림자 */
    ctx.save();
    ctx.shadowColor = 'rgba(17, 17, 17, 0.10)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 16;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(rx, ry, RW, RH);
    ctx.restore();

    /* 위/아래 톱니 절취선 */
    ctx.fillStyle = '#FFFFFF';
    var teeth = Math.round(RW / 28);
    var tw = RW / teeth;
    for (var t = 0; t < teeth; t++) {
      ctx.beginPath();
      ctx.moveTo(rx + t * tw, ry);
      ctx.lineTo(rx + (t + 0.5) * tw, ry - TOOTH);
      ctx.lineTo(rx + (t + 1) * tw, ry);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(rx + t * tw, ry + RH);
      ctx.lineTo(rx + (t + 0.5) * tw, ry + RH + TOOTH);
      ctx.lineTo(rx + (t + 1) * tw, ry + RH);
      ctx.closePath();
      ctx.fill();
    }

    ctx.textBaseline = 'middle';

    /* 상호 */
    ctx.fillStyle = '#9CA3AF';
    ctx.font = FR.font(700, 22);
    FR.drawTracked(ctx, '현실영수증', mid, ry + yBrand + 20, 8);

    /* 제목 */
    ctx.fillStyle = '#111111';
    ctx.font = FR.font(800, titleSize);
    ctx.textAlign = 'center';
    ctx.fillText(title, mid, ry + yTitle + titleH / 2, CW);

    /* 닉네임 · 날짜 */
    ctx.fillStyle = '#6B7280';
    ctx.font = FR.font(500, 24);
    ctx.fillText(
      (state.nickname || FR.DEFAULT_NICK) + ' · ' + FR.RECEIPT_DATE,
      mid,
      ry + yMeta + 21,
      CW
    );

    /* 점선 구분선 */
    FR.dashLine(ctx, left, right, ry + yDash1);
    FR.dashLine(ctx, left, right, ry + yDash2);
    FR.dashLine(ctx, left, right, ry + yDash3);

    /* 항목 */
    var cy = ry + yItems;
    itemRows.forEach(function (r, idx) {
      ctx.font = FR.font(500, 32);
      ctx.fillStyle = '#111111';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (var li = 0; li < r.lines.length; li++) {
        ctx.fillText(r.lines[li], left, cy + 24 + li * 46);
      }
      ctx.font = FR.font(700, 32);
      ctx.textAlign = 'right';
      ctx.fillText(r.valText, right, cy + 24);
      cy += r.h + (idx < itemRows.length - 1 ? 20 : 0);
    });

    /* 합계 */
    if (hasWon) {
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#111111';
      ctx.font = FR.font(700, 30);
      ctx.textAlign = 'left';
      ctx.fillText(state.totalLabel || '총 결제 금액', left, ry + yTotal + totalH / 2);

      var totalText = FR.won(FR.totalWon(state));
      var totalFont = 56;
      ctx.font = FR.font(800, totalFont);
      while (ctx.measureText(totalText).width > CW * 0.62 && totalFont > 34) {
        totalFont -= 2;
        ctx.font = FR.font(800, totalFont);
      }
      ctx.textAlign = 'right';
      ctx.fillText(totalText, right, ry + yTotal + totalH / 2);
    }

    /* 한마디 + 도장 */
    var byMid = ry + yBottom + bottomH / 2;
    if (memoLines.length) {
      ctx.font = FR.font(400, 25);
      ctx.fillStyle = '#6B7280';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      var memoStart = byMid - memoH / 2 + 19;
      for (var m = 0; m < memoLines.length; m++) {
        ctx.fillText(memoLines[m], left, memoStart + m * 38);
      }
    }
    if (stampText) {
      ctx.save();
      ctx.translate(right - stampW / 2, byMid);
      ctx.rotate((-9 * Math.PI) / 180);
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = '#E11D48';
      ctx.lineWidth = 4;
      FR.roundRect(ctx, -stampW / 2, -stampH / 2, stampW, stampH, 14);
      ctx.stroke();
      ctx.fillStyle = '#E11D48';
      ctx.font = FR.font(800, stampFontSize);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stampText, 0, 2, stampW - 24);
      ctx.restore();
    }

    /* 바코드 */
    FR.drawBarcode(
      ctx,
      mid - 260,
      ry + yBarcode,
      520,
      92,
      (state.nickname || '') + '|' + (state.stamp || '') + '|' + FR.totalWon(state),
      '#111111'
    );
    ctx.fillStyle = '#9CA3AF';
    ctx.font = FR.font(500, 20);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2026 1223 0001 2026', mid, ry + yBarcodeNum + 15);

    /* 맨 아래 작은 브랜드 */
    ctx.fillStyle = '#C4C7CE';
    ctx.font = FR.font(600, 20);
    FR.drawTracked(ctx, '현실영수증', mid, ry + yFooter + 14, 8);

    return canvas;
  };

  /* ------------------------------ 팩폭 계산기 카드 Canvas (1080×1350) ------------------------------ */

  FR.WT_THEMES = {
    white: {
      bg: '#F5F5F7',
      card: '#FFFFFF',
      ink: '#111111',
      sub: '#6B7280',
      faint: '#A1A5AE',
      line: '#E5E7EB',
      border: 'rgba(17, 17, 17, 0.06)',
      accent: '#E11D48',
      shadow: 'rgba(17, 17, 17, 0.10)'
    },
    black: {
      bg: '#050506',
      card: '#17171A',
      ink: '#FAFAFA',
      sub: '#A1A1AA',
      faint: '#71717A',
      line: 'rgba(255, 255, 255, 0.14)',
      border: 'rgba(255, 255, 255, 0.08)',
      accent: '#FF5C6C',
      shadow: 'rgba(0, 0, 0, 0.45)'
    },
    pink: {
      bg: '#FFE8F1',
      card: '#FFD0E2',
      ink: '#2A0B19',
      sub: '#8A4560',
      faint: '#B47F96',
      line: 'rgba(194, 24, 91, 0.20)',
      border: 'rgba(194, 24, 91, 0.14)',
      accent: '#C2185B',
      shadow: 'rgba(194, 24, 91, 0.14)'
    }
  };

  FR.WT_FOOTER = 'yjsong9302.github.io/real-receipt';

  FR.renderWorktimeCanvas = function (data) {
    var W = 1080;
    var H = 1350;
    var themeKey = data.theme && FR.WT_THEMES[data.theme] ? data.theme : 'white';
    var T = FR.WT_THEMES[themeKey];
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    var mid = W / 2;

    /* 배경 */
    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, W, H);

    /* 카드 */
    var cx0 = 56;
    var cy0 = 56;
    var cw = W - 112;
    var ch = H - 112;
    ctx.save();
    ctx.shadowColor = T.shadow;
    ctx.shadowBlur = 56;
    ctx.shadowOffsetY = 22;
    ctx.fillStyle = T.card;
    FR.roundRect(ctx, cx0, cy0, cw, ch, 56);
    ctx.fill();
    ctx.restore();

    if (T.border) {
      ctx.save();
      ctx.strokeStyle = T.border;
      ctx.lineWidth = 2;
      FR.roundRect(ctx, cx0 + 1, cy0 + 1, cw - 2, ch - 2, 55);
      ctx.stroke();
      ctx.restore();
    }

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    /* 브랜드 */
    ctx.fillStyle = T.faint;
    ctx.font = FR.font(800, 24);
    FR.drawTracked(ctx, '팩폭계산기', mid, 140, 9);

    /* 물건 이름 */
    var name = String(data.name || '').trim() || '이것';
    var nameSize = 48;
    ctx.font = FR.font(800, nameSize);
    while (ctx.measureText(name).width > 800 && nameSize > 26) {
      nameSize -= 2;
      ctx.font = FR.font(800, nameSize);
    }
    ctx.fillStyle = T.ink;
    ctx.fillText(name, mid, 252, 800);

    /* 가격 */
    ctx.fillStyle = T.sub;
    ctx.font = FR.font(500, 31);
    ctx.fillText(FR.won(data.price), mid, 316);

    /* 큰 시간 숫자 */
    var hoursText = data.hoursText || '0시간';
    var hSize = 184;
    ctx.font = FR.font(800, hSize);
    while (ctx.measureText(hoursText).width > 840 && hSize > 84) {
      hSize -= 6;
      ctx.font = FR.font(800, hSize);
    }
    ctx.fillStyle = T.ink;
    ctx.fillText(hoursText, mid, 492, 840);

    /* 보조 줄 */
    ctx.fillStyle = T.sub;
    ctx.font = FR.font(500, 31);
    ctx.fillText(data.daysText || '', mid, 622, 800);

    /* 점선 */
    FR.dashLine(ctx, 170, 910, 706, T.line);

    /* 멘트 */
    ctx.fillStyle = T.accent;
    ctx.font = FR.font(800, 42);
    var vLines = FR.wrapLines(ctx, data.verdict || '', 820);
    var vStep = 58;
    var vCenter = 792;
    var vStart = vCenter - ((vLines.length - 1) * vStep) / 2;
    for (var i = 0; i < vLines.length; i++) {
      ctx.fillText(vLines[i], mid, vStart + i * vStep, 820);
    }

    /* 점선 */
    FR.dashLine(ctx, 170, 910, 946, T.line);

    /* 3가지 지표 */
    var cols = [236, 540, 844];
    var stats = data.stats || [];
    for (var s = 0; s < 3; s++) {
      var st = stats[s] || { value: '—', label: '' };
      ctx.fillStyle = T.sub;
      ctx.font = FR.font(500, 26);
      ctx.fillText(st.label || '', cols[s], 1012, 260);

      var vsize = 52;
      ctx.fillStyle = T.ink;
      ctx.font = FR.font(800, vsize);
      while (ctx.measureText(st.value).width > 260 && vsize > 24) {
        vsize -= 2;
        ctx.font = FR.font(800, vsize);
      }
      ctx.fillText(st.value, cols[s], 1078, 270);
    }

    ctx.strokeStyle = T.line;
    ctx.lineWidth = 2;
    [388, 692].forEach(function (x) {
      ctx.beginPath();
      ctx.moveTo(x, 984);
      ctx.lineTo(x, 1110);
      ctx.stroke();
    });

    /* 푸터 — 작은 주소 (워터마크 없음) */
    ctx.fillStyle = T.faint;
    ctx.font = FR.font(600, 22);
    FR.drawTracked(ctx, data.footer || FR.WT_FOOTER, mid, 1242, 1.5);

    return canvas;
  };

  global.FR = FR;
})(window);
