/*!
 * 2026년 내 인생 영수증 카드 생성기 — 페이지 로직
 * - 폼 ↔ 모델 ↔ Canvas 미리보기 실시간 동기화
 * - localStorage 자동 저장 / 초기화
 * - 환산기(worktime.html)에서 넘어온 항목(pendingItem) 담기
 * - 고해상도 PNG 저장(1080px 폭), 결과 텍스트 복사
 */
(function () {
  'use strict';

  var FR = window.FR;
  var STORE_KEY = 'receipt';
  var PENDING_KEY = 'pendingItem';

  var state = null;
  var els = {};
  var frameId = null;
  var storageWarned = false;

  function el(id) {
    return document.getElementById(id);
  }

  /* ------------------------------ 초기화 ------------------------------ */

  function init() {
    els.canvas = el('receiptCanvas');
    els.nickname = el('nickname');
    els.title = el('receiptTitle');
    els.memo = el('memo');
    els.stamp = el('stamp');
    els.itemList = el('itemList');
    els.addItem = el('addItemBtn');
    els.resetBtn = el('resetBtn');
    els.ratingRow = el('ratingRow');
    els.ratingValue = el('ratingValue');
    els.itemCount = el('itemCount');
    els.themeRow = el('themeRow');

    state = FR.normalizeReceipt(FR.load(STORE_KEY, null));
    var importedLabel = importPending();
    syncFormFromState();
    bind();
    drawPreview();

    if (importedLabel) {
      saveState();
      window.setTimeout(function () {
        FR.toast('🧾 환산기에서 ‘' + importedLabel + '’ 항목을 영수증에 담았어요!');
      }, 450);
    }
  }

  /* --------------------------- 환산기 → 영수증 --------------------------- */

  function importPending() {
    var pending = FR.load(PENDING_KEY, null);
    if (!pending || typeof pending !== 'object') return null;

    var value = Number(pending.value);
    if (!isFinite(value) || value <= 0) {
      FR.remove(PENDING_KEY);
      return null;
    }

    var label = String(pending.label == null ? '' : pending.label).trim().slice(0, 30) || '환산기에서 담은 지출';

    if (state.items.length >= FR.MAX_RECEIPT_ITEMS) {
      FR.remove(PENDING_KEY);
      FR.toast('항목이 이미 ' + FR.MAX_RECEIPT_ITEMS + '개라 담지 못했어요. 하나 지우고 다시 시도해 주세요.');
      return null;
    }

    state.items.push({
      id: FR.uid('item'),
      label: label,
      type: 'won',
      value: Math.min(999999999999, Math.round(value))
    });
    FR.remove(PENDING_KEY);
    return label;
  }

  /* ------------------------------ 폼 동기화 ------------------------------ */

  function syncFormFromState() {
    els.nickname.value = state.nickname;
    els.title.value = state.title;
    els.memo.value = state.memo;
    els.stamp.value = state.stamp;
    syncThemeUI();
    syncRatingUI();
    renderItemList();
  }

  function syncThemeUI() {
    FR.$$('.theme-swatch').forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-theme') === state.theme ? 'true' : 'false');
    });
  }

  function syncRatingUI() {
    var stars = FR.$$('.star', els.ratingRow);
    stars.forEach(function (btn) {
      var v = Number(btn.getAttribute('data-value'));
      var on = v <= state.rating;
      btn.classList.toggle('is-on', on);
      btn.textContent = on ? '★' : '☆';
      btn.setAttribute('aria-checked', v === state.rating ? 'true' : 'false');
    });
    if (els.ratingValue) els.ratingValue.textContent = state.rating + ' / 5';
  }

  function updateItemCount() {
    if (els.itemCount) els.itemCount.textContent = state.items.length + ' / ' + FR.MAX_RECEIPT_ITEMS;
    if (els.addItem) els.addItem.disabled = state.items.length >= FR.MAX_RECEIPT_ITEMS;
  }

  function renderItemList() {
    els.itemList.innerHTML = '';
    for (var i = 0; i < state.items.length; i++) {
      createItemRow(state.items[i]);
    }
    updateItemCount();
  }

  function createItemRow(item) {
    var row = document.createElement('div');
    row.className = 'item-row';
    row.setAttribute('data-id', item.id);

    var labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.className = 'item-label';
    labelInput.maxLength = 30;
    labelInput.placeholder = '항목 이름 (예: 올해 제일 잘 산 것)';
    labelInput.setAttribute('aria-label', '항목 이름');
    labelInput.value = item.label;

    var delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'item-del';
    delBtn.setAttribute('aria-label', '이 항목 삭제');
    delBtn.title = '삭제';
    delBtn.textContent = '✕';

    var bottom = document.createElement('div');
    bottom.className = 'item-bottom';

    var typeBtn = document.createElement('button');
    typeBtn.type = 'button';
    typeBtn.className = 'item-type';

    var valueWrap = document.createElement('div');
    valueWrap.className = 'item-value-wrap';

    var valueInput = document.createElement('input');
    valueInput.type = 'text';
    valueInput.className = 'item-value';
    valueInput.setAttribute('inputmode', 'numeric');
    valueInput.setAttribute('autocomplete', 'off');
    valueInput.placeholder = '0';

    var unit = document.createElement('span');
    unit.className = 'item-unit';

    valueWrap.appendChild(valueInput);
    valueWrap.appendChild(unit);
    bottom.appendChild(typeBtn);
    bottom.appendChild(valueWrap);

    row.appendChild(labelInput);
    row.appendChild(delBtn);
    row.appendChild(bottom);
    els.itemList.appendChild(row);

    function refreshTypeUi() {
      var isScore = item.type === 'score';
      typeBtn.setAttribute('data-type', isScore ? 'score' : 'won');
      typeBtn.textContent = isScore ? '⭐ 점수' : '💰 금액';
      typeBtn.setAttribute(
        'aria-label',
        isScore ? '점수 입력 중 · 누르면 금액으로 바뀌어요' : '금액 입력 중 · 누르면 점수로 바뀌어요'
      );
      unit.textContent = isScore ? '점' : '원';
      valueInput.setAttribute('aria-label', isScore ? '점수 (0~100)' : '금액 (원)');
      valueInput.maxLength = isScore ? 3 : 16;
    }

    labelInput.addEventListener('input', function () {
      item.label = labelInput.value.slice(0, 30);
      onModelChange();
    });

    valueInput.addEventListener('input', function () {
      var digits = FR.parseDigits(valueInput.value);
      if (item.type === 'score') {
        digits = digits.slice(0, 3);
        if (digits === '') {
          item.value = 0;
          valueInput.value = '';
        } else {
          var sVal = Math.min(100, parseInt(digits, 10) || 0);
          item.value = sVal;
          valueInput.value = FR.num(sVal);
        }
      } else {
        digits = digits.slice(0, 12);
        if (digits === '') {
          item.value = 0;
          valueInput.value = '';
        } else {
          var wVal = parseInt(digits, 10) || 0;
          item.value = Math.min(999999999999, wVal);
          valueInput.value = FR.num(item.value);
        }
      }
      onModelChange();
    });

    typeBtn.addEventListener('click', function () {
      item.type = item.type === 'score' ? 'won' : 'score';
      if (item.type === 'score' && item.value > 100) item.value = 100;
      refreshTypeUi();
      valueInput.value = FR.num(item.value || 0);
      onModelChange();
    });

    delBtn.addEventListener('click', function () {
      if (state.items.length <= 1) {
        FR.toast('항목은 최소 1개는 남겨 주세요');
        return;
      }
      state.items = state.items.filter(function (x) {
        return x.id !== item.id;
      });
      if (row.parentNode) row.parentNode.removeChild(row);
      updateItemCount();
      onModelChange();
    });

    refreshTypeUi();
    valueInput.value = item.value ? FR.num(item.value) : '';
  }

  /* ------------------------------ 이벤트 ------------------------------ */

  function bind() {
    els.nickname.addEventListener('input', function () {
      state.nickname = els.nickname.value.slice(0, 16);
      onModelChange();
    });

    els.title.addEventListener('input', function () {
      state.title = els.title.value.slice(0, 30);
      onModelChange();
    });

    els.memo.addEventListener('input', function () {
      state.memo = els.memo.value.slice(0, 90);
      onModelChange();
    });

    els.stamp.addEventListener('input', function () {
      state.stamp = els.stamp.value.slice(0, 22);
      onModelChange();
    });

    els.themeRow.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('.theme-swatch') : null;
      if (!btn) return;
      var theme = btn.getAttribute('data-theme');
      if (!FR.THEMES[theme]) return;
      state.theme = theme;
      syncThemeUI();
      onModelChange();
    });

    els.ratingRow.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('.star') : null;
      if (!btn) return;
      var v = Number(btn.getAttribute('data-value')) || 1;
      state.rating = FR.clamp(v, 1, 5);
      syncRatingUI();
      onModelChange();
    });

    els.addItem.addEventListener('click', addItem);

    if (els.resetBtn) {
      els.resetBtn.addEventListener('click', resetAll);
    }

    FR.$$('[data-action="save-png"]').forEach(function (btn) {
      btn.addEventListener('click', savePng);
    });
    FR.$$('[data-action="copy-text"]').forEach(function (btn) {
      btn.addEventListener('click', copyText);
    });

    /* 뒤로 가기 캐시(bfcache)로 돌아왔을 때도 환산기 항목을 확인 */
    window.addEventListener('pageshow', function (ev) {
      if (ev.persisted) {
        var label = importPending();
        if (label) {
          renderItemList();
          saveState();
          drawPreview();
          FR.toast('🧾 환산기에서 ‘' + label + '’ 항목을 영수증에 담았어요!');
        }
      }
    });

    /* localStorage가 다른 탭에서 바뀐 경우는 무시(현재 탭 입력 우선) */
  }

  function addItem() {
    if (state.items.length >= FR.MAX_RECEIPT_ITEMS) {
      FR.toast('항목은 최대 ' + FR.MAX_RECEIPT_ITEMS + '개까지 넣을 수 있어요');
      return;
    }
    var item = { id: FR.uid('item'), label: '', type: 'won', value: 0 };
    state.items.push(item);
    createItemRow(item);
    updateItemCount();
    var rows = els.itemList.querySelectorAll('.item-row');
    var lastRow = rows[rows.length - 1];
    if (lastRow) {
      var input = lastRow.querySelector('.item-label');
      if (input) input.focus();
    }
    onModelChange();
  }

  /* ------------------------------ 렌더링 ------------------------------ */

  function onModelChange() {
    saveState();
    scheduleRender();
  }

  function saveState() {
    var ok = FR.save(STORE_KEY, state);
    if (!ok && !storageWarned) {
      storageWarned = true;
      FR.toast('브라우저 저장이 막혀 있어요. 새로고침하면 입력 내용이 사라질 수 있어요.');
    }
  }

  function scheduleRender() {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(function () {
      frameId = null;
      drawPreview();
    });
  }

  function drawPreview() {
    var dpr = window.devicePixelRatio || 1;
    var scale = Math.min(3, Math.max(2, dpr));
    try {
      FR.renderReceipt(els.canvas, state, { scale: scale });
    } catch (e) {
      /* 캔버스를 지원하지 않는 아주 오래된 브라우저는 조용히 무시 */
    }
  }

  /* ------------------------------ 액션 ------------------------------ */

  function savePng() {
    var off = document.createElement('canvas');
    FR.renderReceipt(off, state, { scale: 2.5 }); /* 432 × 2.5 = 1080px 폭 */
    var safe = String(state.nickname || '')
      .replace(/[^0-9A-Za-z가-힣_-]/g, '')
      .slice(0, 12) || '나';
    FR.downloadCanvas(off, '현실영수증_2026_' + safe + '.png', function (ok) {
      if (ok) {
        FR.toast('🖼️ 영수증 PNG를 저장했어요! 다운로드 폴더를 확인해 보세요.');
      } else {
        FR.toast('저장에 실패했어요. 미리보기를 길게 눌러 이미지를 저장해 보세요.');
      }
    });
  }

  function copyText() {
    FR.copy(FR.buildReceiptText(state)).then(function (ok) {
      FR.toast(
        ok
          ? '📋 영수증 텍스트를 복사했어요! 카톡에 붙여넣어 보세요.'
          : '복사하지 못했어요. 브라우저 메뉴의 복사 기능을 이용해 주세요.'
      );
    });
  }

  function resetAll() {
    var ok = window.confirm('입력한 내용을 모두 지우고 기본 영수증으로 되돌릴까요?');
    if (!ok) return;
    state = FR.defaultReceipt();
    FR.save(STORE_KEY, state);
    syncFormFromState();
    drawPreview();
    FR.toast('🔄 기본 영수증으로 되돌렸어요');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
