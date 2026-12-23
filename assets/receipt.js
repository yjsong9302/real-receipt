/*!
 * 현실영수증 — 2026 인생 영수증 페이지 로직
 * - 한 화면 즉시 플레이(큐레이션 세트 뽑기) · 직접 수정 · PNG 저장 · 텍스트 복사
 * - 팩폭 계산기에서 넘어온 항목(pendingItem) 담기
 */
(function () {
  'use strict';

  var FR = window.FR;
  var STORE_KEY = 'receipt';
  var PENDING_KEY = 'pendingItem';

  function $(sel) {
    return document.querySelector(sel);
  }

  function $$(sel) {
    return Array.prototype.slice.call(document.querySelectorAll(sel));
  }

  var state = null;
  var activeCat = '탕진';

  /* ------------------------------ 상태 ------------------------------ */

  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var items = Array.isArray(raw.items) ? raw.items : [];
    var out = {
      nickname: String(raw.nickname == null ? '' : raw.nickname).slice(0, 16) || FR.DEFAULT_NICK,
      title: String(raw.title == null ? '' : raw.title).slice(0, 24) || FR.DEFAULT_TITLE,
      stamp: String(raw.stamp == null ? '' : raw.stamp).slice(0, 12),
      memo: String(raw.memo == null ? '' : raw.memo).slice(0, 60),
      totalLabel: String(raw.totalLabel == null ? '' : raw.totalLabel).slice(0, 16) || '총 결제 금액',
      items: [],
      setId: String(raw.setId || ''),
      cat: FR.CATS.indexOf(raw.cat) >= 0 ? raw.cat : ''
    };

    items.slice(0, FR.MAX_ITEMS).forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      var unit = it.unit;
      if (FR.UNITS.indexOf(unit) < 0) unit = it.type === 'score' ? '점' : '원';
      out.items.push({
        label: String(it.label == null ? '' : it.label).slice(0, 26),
        value: Math.max(0, Math.min(999999999, Number(it.value) || 0)),
        unit: unit
      });
    });

    if (!out.items.length) {
      out.items = FR.cloneItems(FR.SETS[0].items);
    }
    return out;
  }

  function save() {
    FR.storage.set(STORE_KEY, state);
  }

  function commit() {
    save();
    renderPreview();
  }

  /* ------------------------------ 미리보기 ------------------------------ */

  function renderPreview() {
    $('#rTitle').textContent = state.title || FR.DEFAULT_TITLE;
    $('#rNick').textContent = state.nickname || FR.DEFAULT_NICK;
    $('#rDate').textContent = FR.RECEIPT_DATE;

    $('#rItems').innerHTML = state.items
      .map(function (it) {
        return (
          '<li class="r-item"><span class="r-item__label">' +
          FR.escapeHtml(it.label || '(항목)') +
          '</span><span class="r-item__val">' +
          FR.escapeHtml(FR.formatValue(it)) +
          '</span></li>'
        );
      })
      .join('');

    var hasWon = FR.hasWon(state);
    $('#rTotalRow').hidden = !hasWon;
    if (hasWon) {
      $('#rTotalLabel').textContent = state.totalLabel || '총 결제 금액';
      $('#rTotal').textContent = FR.won(FR.totalWon(state));
    }

    $('#rMemo').textContent = state.memo || '';

    var stampEl = $('#rStamp');
    if (state.stamp) {
      stampEl.textContent = state.stamp;
      stampEl.hidden = false;
    } else {
      stampEl.hidden = true;
    }
    $('#rBottom').classList.toggle('no-stamp', !state.stamp);
  }

  function renderChips() {
    $$('#catChips .chip[data-cat]').forEach(function (btn) {
      var on = btn.getAttribute('data-cat') === activeCat;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ------------------------------ 직접 수정 폼 ------------------------------ */

  function unitOptions(selected) {
    return FR.UNITS.map(function (u) {
      return (
        '<option value="' + FR.escapeHtml(u) + '"' + (u === selected ? ' selected' : '') + '>' + FR.escapeHtml(u) + '</option>'
      );
    }).join('');
  }

  function renderEditItems() {
    var wrap = $('#eItems');
    wrap.innerHTML = state.items
      .map(function (it, idx) {
        return (
          '<div class="edit-item" data-idx="' + idx + '">' +
          '<input class="edit-item__label" type="text" data-field="label" maxlength="26" aria-label="항목 이름" placeholder="항목 이름" value="' + FR.escapeHtml(it.label) + '">' +
          '<input class="edit-item__value" type="text" inputmode="numeric" data-field="value" aria-label="값" placeholder="0" value="' + FR.escapeHtml(it.value ? FR.num(it.value) : '') + '">' +
          '<select class="edit-item__unit" data-field="unit" aria-label="단위">' + unitOptions(it.unit) + '</select>' +
          '<button type="button" class="edit-item__del" data-del aria-label="항목 삭제">×</button>' +
          '</div>'
        );
      })
      .join('');
  }

  function fillForm() {
    $('#eNick').value = state.nickname || '';
    $('#eTitle').value = state.title || '';
    $('#eMemo').value = state.memo || '';
    $('#eStamp').value = state.stamp || '';
    renderEditItems();
  }

  /* ------------------------------ 세트 적용 ------------------------------ */

  function applySet(set, catForActive) {
    state = FR.stateFromSet(set, state);
    if (catForActive) activeCat = catForActive;
    save();
    renderPreview();
    renderChips();
    fillForm();
  }

  function roll() {
    var cat = activeCat || '전체';
    var set = FR.pickSet(cat, state.setId);
    applySet(set, activeCat);
  }

  /* ------------------------------ 계산기에서 넘어온 항목 ------------------------------ */

  function consumePending() {
    var pending = FR.storage.get(PENDING_KEY, null);
    if (!pending || typeof pending !== 'object') return '';
    FR.storage.remove(PENDING_KEY);
    var value = Math.max(0, Math.min(999999999, Number(pending.value) || 0));
    if (!value) return '';
    var label = String(pending.label == null ? '' : pending.label).trim().slice(0, 26) || '환산기에서 담은 지출';
    var unit = FR.UNITS.indexOf(pending.unit) >= 0 ? pending.unit : '원';
    state.items.unshift({ label: label, value: value, unit: unit });
    if (state.items.length > FR.MAX_ITEMS) state.items.length = FR.MAX_ITEMS;
    state.totalLabel = '총 결제 금액';
    save();
    return label + ' ' + FR.formatValue({ value: value, unit: unit });
  }

  /* ------------------------------ 초기화 & 이벤트 ------------------------------ */

  function init() {
    var saved = normalizeState(FR.storage.get(STORE_KEY, null));
    if (saved) {
      state = saved;
      activeCat = state.cat || '전체';
    } else {
      var first = FR.SETS[0];
      state = FR.stateFromSet(first, null);
      activeCat = first.cat;
    }

    var addedText = consumePending();

    renderPreview();
    renderChips();
    fillForm();

    /* 카테고리 · 다시 뽑기 */
    $('#catChips').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button');
      if (!btn) return;
      if (btn.id === 'rollBtn') {
        roll();
        return;
      }
      var cat = btn.getAttribute('data-cat');
      if (!cat) return;
      activeCat = cat;
      applySet(FR.pickSet(cat, state.setId), cat);
    });

    /* 기본 정보 입력 */
    $('#eNick').addEventListener('input', function () {
      state.nickname = this.value.slice(0, 16);
      commit();
    });
    $('#eTitle').addEventListener('input', function () {
      state.title = this.value.slice(0, 24);
      commit();
    });
    $('#eMemo').addEventListener('input', function () {
      state.memo = this.value.slice(0, 60);
      commit();
    });
    $('#eStamp').addEventListener('input', function () {
      state.stamp = this.value.slice(0, 12);
      commit();
    });

    /* 항목 편집 */
    var itemsEl = $('#eItems');

    function onItemEdit(ev) {
      var t = ev.target;
      var row = t.closest && t.closest('.edit-item');
      if (!row) return;
      var idx = Number(row.getAttribute('data-idx'));
      var item = state.items[idx];
      if (!item) return;
      var field = t.getAttribute('data-field');
      if (field === 'label') {
        item.label = t.value.slice(0, 26);
      } else if (field === 'value') {
        item.value = Math.max(0, Math.min(999999999, Number(FR.parseDigits(t.value)) || 0));
      } else if (field === 'unit') {
        item.unit = FR.UNITS.indexOf(t.value) >= 0 ? t.value : '원';
      }
      commit();
    }

    itemsEl.addEventListener('input', onItemEdit);
    itemsEl.addEventListener('change', onItemEdit);

    itemsEl.addEventListener('focusin', function (ev) {
      var t = ev.target;
      if (t.matches && t.matches('input[data-field="value"]')) {
        var row = t.closest('.edit-item');
        var idx = Number(row.getAttribute('data-idx'));
        if (state.items[idx]) {
          t.value = state.items[idx].value ? String(state.items[idx].value) : '';
          if (t.select) t.select();
        }
      }
    });

    itemsEl.addEventListener('focusout', function (ev) {
      var t = ev.target;
      if (t.matches && t.matches('input[data-field="value"]')) {
        var row = t.closest('.edit-item');
        var idx = Number(row.getAttribute('data-idx'));
        if (state.items[idx]) {
          t.value = state.items[idx].value ? FR.num(state.items[idx].value) : '';
        }
      }
    });

    itemsEl.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-del]');
      if (!btn) return;
      var row = btn.closest('.edit-item');
      var idx = Number(row.getAttribute('data-idx'));
      if (state.items.length <= 1) {
        FR.toast('항목은 하나 이상 남겨 주세요');
        return;
      }
      state.items.splice(idx, 1);
      commit();
      renderEditItems();
    });

    $('#addItemBtn').addEventListener('click', function () {
      if (state.items.length >= FR.MAX_ITEMS) {
        FR.toast('항목은 최대 ' + FR.MAX_ITEMS + '개까지 넣을 수 있어요');
        return;
      }
      state.items.push({ label: '', value: 0, unit: '원' });
      commit();
      renderEditItems();
      var labels = itemsEl.querySelectorAll('.edit-item__label');
      if (labels.length) labels[labels.length - 1].focus();
    });

    $('#resetBtn').addEventListener('click', function () {
      FR.storage.remove(STORE_KEY);
      var first = FR.SETS[0];
      state = FR.stateFromSet(first, null);
      activeCat = first.cat;
      save();
      renderPreview();
      renderChips();
      fillForm();
      FR.toast('처음 상태로 되돌렸어요');
    });

    /* 수정 패널 열기/닫기 */
    var panel = $('#editPanel');
    var toggle = $('#editToggle');
    function setPanelOpen(open) {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.textContent = open ? '수정 접기' : '내 거로 직접 수정하기';
    }
    toggle.addEventListener('click', function () {
      var willOpen = panel.hidden;
      setPanelOpen(willOpen);
      if (willOpen) {
        fillForm();
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
    $('#doneBtn').addEventListener('click', function () {
      setPanelOpen(false);
    });

    /* 이미지 저장 */
    $('#saveBtn').addEventListener('click', function () {
      try {
        var canvas = FR.renderReceiptCanvas(state);
        FR.downloadCanvas(canvas, '현실영수증_2026.png');
        FR.toast('이미지로 저장했어요');
      } catch (e) {
        FR.toast('이미지를 만들지 못했어요. 다시 시도해 주세요');
      }
    });

    /* 텍스트 복사 */
    $('#copyBtn').addEventListener('click', function () {
      FR.copyText(FR.receiptText(state)).then(function (ok) {
        FR.toast(ok ? '텍스트를 복사했어요' : '복사가 안 되면 길게 눌러 복사해 주세요');
      });
    });

    if (addedText) {
      FR.toast('영수증에 담았어요 · ' + addedText);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
