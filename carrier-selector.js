/* ========================================
   CARRIER SELECTOR v3
   Loads carrier.all.js → searchable dropdown → tracking integration
   Data source: https://res.17track.net/asset/carrier/info/carrier.all.js
   Logo CDN:   https://res.17track.net/asset/carrier/logo/120x120/{key}.png
   ======================================== */
(function () {
  'use strict';

  // ─── STATE ────────────────────────────────
  var ALL = [];          // full carrier list (from carrier.all.js)
  var FILTERED = [];     // current search results
  var SELECTED_KEY = ''; // selected carrier key (string)
  var IS_OPEN = false;

  // ─── DOM REFS ─────────────────────────────
  var WRAPPER = null;
  var BTN = null;
  var DD = null;
  var DD_INNER = null;
  var SEARCH = null;
  var SCROLL = null;
  var VLIST = null;
  var NO_R = null;
  var SCROLL_TOP = 0;
  var ITEM_H = 54;
  var VISIBLE_N = 7;

  // ─── ESCAPE HTML ──────────────────────────
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ─── SEARCH ───────────────────────────────
  function doSearch(q) {
    if (!q || q.length < 1) {
      FILTERED = ALL.slice();
      console.log('[cs] doSearch("") FILTERED=' + FILTERED.length);
      return;
    }
    var term = q.toLowerCase();
    var out = [];
    for (var i = 0; i < ALL.length; i++) {
      var c = ALL[i];
      if (
        (c._name || '').toLowerCase().indexOf(term) !== -1 ||
        (c._name_zh_cn || '').toLowerCase().indexOf(term) !== -1 ||
        (c._name_zh_hk || '').toLowerCase().indexOf(term) !== -1 ||
        String(c.key).toLowerCase().indexOf(term) !== -1 ||
        (c._url || '').toLowerCase().indexOf(term) !== -1
      ) {
        out.push(c);
      }
    }
    FILTERED = out;
    console.log('[cs] doSearch("' + q + '") FILTERED=' + FILTERED.length + ' ALL=' + (ALL ? ALL.length : 'null'));
  }

  // ─── RENDER ───────────────────────────────
  function buildRow(c, sel) {
    var ini = '';
    if (c._name && c._name.length > 0) ini = c._name.charAt(0).toUpperCase();
    var selCls = sel ? ' ci-sel' : '';
    var chk = sel
      ? '<svg class="ci-chk" viewBox="0 0 24 24" width="22" height="22" style="flex-shrink:0;fill:#0645A5;"><path d="M9 16.17 4.83 12l-1.41 1.41L9 19 21 6.99 19.59 5.58 9 16.17z"/></svg>'
      : '<svg class="ci-chk" viewBox="0 0 24 24" width="22" height="22" style="flex-shrink:0;fill:transparent;opacity:0;"><path d="M9 16.17 4.83 12l-1.41 1.41L9 19 21 6.99 19.59 5.58 9 16.17z"/></svg>';
    // Logo from official CDN: https://res.17track.net/asset/carrier/logo/120x120/{key}.png
    // Falls back to text initial (ci-fb) if HTTP 404 or load fails
    var logoUrl = 'https://res.17track.net/asset/carrier/logo/120x120/' + String(c.key) + '.png';
    return '<div class="ci' + selCls + '" data-key="' + esc(String(c.key)) + '" style="height:' + ITEM_H + 'px;display:flex;align-items:center;padding:0 14px;gap:12px;cursor:pointer;box-sizing:border-box;user-select:none;-webkit-user-select:none;">'
      + '<div class="ci-lg" style="width:36px;height:36px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#f5f5f5;border-radius:6px;overflow:hidden;position:relative;flex-shrink:0;">'
      + '<img class="ci-img" data-key="' + esc(String(c.key)) + '" data-st="p" alt="" src="about:blank" style="width:36px;height:36px;object-fit:contain;position:absolute;top:0;left:0;opacity:0;transition:opacity .18s;" />'
      + '<span class="ci-fb" style="font-size:16px;font-weight:700;color:#bbb;display:flex;align-items:center;justify-content:center;width:100%;height:100%;position:absolute;top:0;left:0;">' + esc(ini) + '</span>'
      + '</div>'
      + '<span class="ci-nm" style="flex:1;font-size:14px;color:#222;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:Roboto,-apple-system,BlinkMacSystemFont,sans-serif;line-height:1.3;">' + esc(c._name) + '</span>'
      + chk
      + '</div>';
  }

  function render() {
    var cnt = FILTERED.length;

    // Debug: log each render call
    console.log('[cs] render() cnt=' + cnt + ' ALL=' + (ALL ? ALL.length : 'undefined'));

    if (cnt === 0) {
      if (NO_R) NO_R.style.display = 'block';
      if (SCROLL) SCROLL.style.height = '0';
      if (VLIST) VLIST.innerHTML = '';
      return;
    }
    if (NO_R) NO_R.style.display = 'none';

    // Total scroll height
    SCROLL.style.height = (cnt * ITEM_H) + 'px';

    // Visible window
    var scrollTop = SCROLL_TOP;
    var start = Math.max(0, Math.floor(scrollTop / ITEM_H) - 2);
    var end = Math.min(cnt, start + VISIBLE_N + 6);
    start = Math.max(0, Math.min(start, cnt - 1));
    end = Math.min(cnt, start + VISIBLE_N + 6);
    if (end < start + 1) end = start + 1;

    var off = (start * ITEM_H) + 'px';
    if (VLIST) {
      VLIST.style.top = off;
      VLIST.style.height = ((end - start) * ITEM_H) + 'px';
    }

    // Build rows
    var h = '';
    for (var i = start; i < end; i++) {
      h += buildRow(FILTERED[i], String(FILTERED[i].key) === SELECTED_KEY);
    }
    if (VLIST) VLIST.innerHTML = h;

    // Lazy-load logos for visible window only
    if (VLIST) lazyImg(VLIST.querySelectorAll('.ci-img'));
  }

  function lazyImg(imgs) {
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var st = img.getAttribute('data-st');
      if (st === 'l' || st === 's' || st === 'e') continue;
      var key = img.getAttribute('data-key');
      if (!key) continue;
      img.setAttribute('data-st', 'l');
      var o = new Image();
      o.onload = function () {
        this.style.opacity = '1';
        this.setAttribute('data-st', 's');
        var fb = this.parentElement.querySelector('.ci-fb');
        if (fb) fb.style.display = 'none';
      };
      o.onerror = function () {
        this.style.opacity = '0';
        this.setAttribute('data-st', 'e');
      };
      o.src = 'https://res.17track.net/asset/carrier/logo/120x120/' + key + '.png';
    }
  }

  // ─── DOM SETUP ────────────────────────────
  function create() {
    // ── Wrapper + Button ──
    WRAPPER = document.createElement('div');
    WRAPPER.id = 'cs-wrap';
    WRAPPER.style.cssText = 'margin-bottom:0;position:relative;z-index:10;';

    BTN = document.createElement('button');
    BTN.type = 'button';
    BTN.id = 'cs-btn';
    BTN.className = 'cs-btn';
    BTN.setAttribute('aria-label', 'Select carrier');
    BTN.setAttribute('aria-expanded', 'false');
    BTN.setAttribute('aria-haspopup', 'listbox');
    BTN.style.cssText = 'width:100%;padding:0;cursor:default;';

    WRAPPER.appendChild(BTN);

    // Insert before the TRACK button
    var tb = document.getElementById('btnTrack');
    if (tb && tb.parentNode) {
      tb.parentNode.insertBefore(WRAPPER, tb);
    } else {
      var ts = document.querySelector('.track-section');
      if (ts) ts.appendChild(WRAPPER);
    }

    // Placeholder button content
    renderBtn('Select carrier', '#888');

    // ── Dropdown ──
    DD = document.createElement('div');
    DD.id = 'cs-dd';
    DD.style.cssText = 'display:none;position:absolute;top:calc(100% + 6px);left:0;width:100%;max-height:350px;z-index:10000;pointer-events:auto;';

    DD_INNER = document.createElement('div');
    DD_INNER.id = 'cs-dd-inner';
    DD_INNER.style.cssText = 'background:#fff;border-radius:10px;box-shadow:0 4px 20px rgba(0,0,0,.12);max-height:350px;display:flex;flex-direction:column;overflow:hidden;';

    // ── Search ──
    var sh = document.createElement('div');
    sh.style.cssText = 'padding:10px 12px 8px 12px;border-bottom:1px solid #eee;background:#fff;';

    // Icon
    var ic = document.createElement('span');
    ic.style.cssText = 'position:absolute;left:22px;top:50%;transform:translateY(-50%);width:18px;height:18px;pointer-events:none;';
    ic.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" style="fill:#888;"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.98 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14.5z"/></svg>';
    sh.appendChild(ic);

    // Input wrapper
    var sw = document.createElement('div');
    sw.style.cssText = 'position:relative;flex:1;';

    SEARCH = document.createElement('input');
    SEARCH.type = 'text';
    SEARCH.id = 'cs-search';
    SEARCH.placeholder = 'Search carrier...';
    SEARCH.autocomplete = 'off';
    SEARCH.spellcheck = false;
    SEARCH.style.cssText = 'width:100%;padding:10px 12px 10px 36px;font-size:14px;border:1px solid #e0e0e0;border-radius:8px;outline:none;font-family:Roboto,sans-serif;color:#222;background:#fafafa;box-sizing:border-box;-webkit-appearance:none;transition:border-color .15s,box-shadow .15s;';
    SEARCH.addEventListener('input', function () {
      doSearch(SEARCH.value);
      SCROLL_TOP = 0;
      render();
    });

    sw.appendChild(SEARCH);
    sh.appendChild(sw);

    DD_INNER.appendChild(sh);

    // ── Scrollable list ──
    SCROLL = document.createElement('div');
    SCROLL.id = 'cs-fs';
    SCROLL.style.cssText = 'flex:1;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;position:relative;';
    SCROLL.addEventListener('scroll', function () {
      SCROLL_TOP = SCROLL.scrollTop;
      // Throttle
      if (!SCROLL._t) {
        SCROLL._t = setTimeout(function () {
          SCROLL._t = null;
          render();
        }, 16);
      }
    }, { passive: true });

    VLIST = document.createElement('div');
    VLIST.id = 'cs-vl';
    VLIST.style.cssText = 'position:absolute;left:0;top:0;right:0;';
    SCROLL.appendChild(VLIST);

    // ── No results ──
    NO_R = document.createElement('div');
    NO_R.id = 'cs-no-r';
    NO_R.style.cssText = 'padding:32px 16px;text-align:center;color:#999;font-size:14px;display:none;font-family:Roboto,sans-serif;';
    NO_R.textContent = 'No carriers found';
    SCROLL.appendChild(NO_R);

    DD_INNER.appendChild(SCROLL);
    DD.appendChild(DD_INNER);

    // Append dropdown inside wrapper (so absolute positioning is relative to wrapper)
    WRAPPER.appendChild(DD);

    // ── Events ──
    BTN.addEventListener('click', function (e) {
      e.stopPropagation();
      if (IS_OPEN) closeDD(); else openDD();
    });

    function onDoc(e) {
      if (e.type === 'keydown') {
        if (e.key === 'Escape' && IS_OPEN) closeDD();
        return;
      }
      if (IS_OPEN && !DD.contains(e.target) && e.target !== BTN && !WRAPPER.contains(e.target)) {
        closeDD();
      }
    }
    document.addEventListener('click', onDoc);
    document.addEventListener('keydown', onDoc);

    // Click on carrier item
    VLIST.addEventListener('click', function (e) {
      var item = e.target.closest('.ci');
      if (!item) return;
      var k = item.getAttribute('data-key');
      if (!k) return;
      pickCarrier(k);
    });
  }

  // ── Button display ──
  function renderBtn(text, color) {
    if (!BTN) return;
    BTN.disabled = false;
    var icon = '<svg class="cs-ic" viewBox="0 0 24 24" width="20" height="20" style="fill:' + (color || '#888') + ';flex-shrink:0;"><path d="M19 8H5c-1.1 0-2 .9-2 2v4h2v-3h14v3h2v-4c0-1.1-.9-2-2-2zM19 16H5c-1.1 0-2 .9-2 2v1h2v-1h14v1h2v-1c0-1.1-.9-2-2-2z"/><path d="M20 18.59V21h-1v-1H6v1H5v-5.41c0-.44.07-.87.2-1.28.43-1.28 1.57-2.07 2.95-2.1l.47-.01c.45 0 .88.1 1.28.28.2.09.39.22.58.35l.48.35.53-.36c.38-.25.82-.39 1.28-.44.46-.04.93.03 1.38.22.46.18.86.49 1.17.9.08.1.15.21.21.32l.36.68.5-.78c.35-.54.88-.93 1.49-1.12.57-.18 1.18-.2 1.76-.06.58.13 1.1.44 1.49.89.36.41.6.92.69 1.49.08.48.06.97-.04 1.44-.16.7-.56 1.32-1.13 1.77.08.36.13.74.13 1.12 0 .38-.05.76-.15 1.12-.22.85-.77 1.54-1.48 1.95.71.41 1.26 1.1 1.48 1.95.1.36.15.74.15 1.12v.41c0 .45-.07.88-.2 1.28-.43 1.28-1.57 2.07-2.95 2.1l-.47.01c-.45 0-.88-.1-1.28-.28-.2-.09-.39-.22-.58-.35l-.48-.35-.53.36c-.38.25-.82.39-1.28.44-.46.04-.93-.03-1.38-.22-.46-.18-.86-.49-1.17-.9-.08-.1-.15-.21-.21-.32l.36-.68-.5.78c-.35.54-.88.93-1.49 1.12-.57.18-1.18.2-1.76.06-.58-.13-1.1-.44-1.49-.89-.36-.41-.6-.92-.69-1.49z"/></svg>';
    var chevron = '<svg class="cs-ch" viewBox="0 0 24 24" width="16" height="16" style="fill:#aaa;flex-shrink:0;transition:transform .15s;"><path d="M7.41 8.58 12 13.17l4.59-4.59L17.69 13 12 18.59 6.31 13 7.41 8.58z"/></svg>';
    if (color === '#888') {
      BTN.innerHTML = icon + '<span class="cs-tx" style="flex:1;color:#888;font-size:14px;font-family:Roboto,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;letter-spacing:.2px;">' + esc(text) + '</span>' + chevron;
    } else {
      BTN.innerHTML = '<span class="cs-sel" style="display:flex;align-items:center;gap:10px;flex:1;overflow:hidden;">' + icon + '<span class="cs-sel-nm" style="font-size:14px;color:#222;font-weight:500;font-family:Roboto,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(text) + '</span></span>' + chevron;
    }
  }

  // ── Pick carrier ──
  function pickCarrier(key) {
    var c = ALL.find(function (x) { return String(x.key) === key; });
    if (!c) return;
    SELECTED_KEY = key;
    renderBtn(c._name, '#0645A5');
    closeDD();
  }

  // ── Open/close ──
  function openDD() {
    IS_OPEN = true;
    if (BTN) BTN.setAttribute('aria-expanded', 'true');
    if (!DD) return;
    DD.style.display = 'block';

    // Reset search
    doSearch('');
    if (SEARCH) SEARCH.value = '';

    SCROLL_TOP = 0;
    render();

    // Position: check if enough room below
    (function posCheck() {
      if (!WRAPPER || !DD) return;
      var rect = WRAPPER.getBoundingClientRect();
      var below = window.innerHeight - rect.bottom;
      var needed = 280;
      if (below < needed && rect.top > 280) {
        DD.style.top = 'auto';
        DD.style.bottom = 'calc(100% + 6px)';
      } else {
        DD.style.top = 'calc(100% + 6px)';
        DD.style.bottom = '';
      }
      // Focus search after layout
      setTimeout(function () { try { SEARCH && SEARCH.focus(); } catch (e) {} }, 60);
    })();
  }

  function closeDD() {
    IS_OPEN = false;
    if (BTN) BTN.setAttribute('aria-expanded', 'false');
    if (DD) DD.style.display = 'none';
  }

  // ── LOAD DATA from carrier.all.js ─────────
  function load(callback) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', 'https://res.17track.net/asset/carrier/info/carrier.all.js?' + Date.now(), true);
    xhr.responseType = 'text';
    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 500) {
        try {
          var txt = xhr.responseText;
          var ri = txt.indexOf('return [');
          var depth = 0;
          var end = ri;
          for (var i = ri; i < txt.length; i++) {
            if (txt[i] === '[') depth++;
            if (txt[i] === ']') { depth--; if (depth === 0) { end = i; break; } }
          }
          var jsonStr = txt.substring(ri + 7, end + 1);
          // Fix unescaped single quotes (e.g. "CEVA's" → "CEVA\u0027s")
          jsonStr = jsonStr.replace(/'/g, '\u0027');
          ALL = JSON.parse(jsonStr);
          console.log('[CarrierSelector] Loaded ' + ALL.length + ' carriers from carrier.all.js');
          // Re-run any pending search: the user may have typed before data arrived
          if (IS_OPEN && SEARCH && SEARCH.value.trim().length >= 1) {
            doSearch(SEARCH.value);
            SCROLL_TOP = 0;
            render();
          }
          if (callback) callback();
        } catch (e) {
          console.error('[CarrierSelector] Failed to parse carrier.all.js:', e.message);
          if (callback) callback();
        }
      } else {
        console.error('[CarrierSelector] Failed to load carrier.all.js: HTTP ' + xhr.status);
        if (callback) callback();
      }
    };
    xhr.onerror = function () {
      console.error('[CarrierSelector] Failed to load carrier.all.js (network error)');
      if (callback) callback();
    };
    xhr.send(null);
  }

  // ── INIT ─────────────────────────────────
  function init() {
    console.log('[CarrierSelector] Starting...');
    load(function () {
      create();
      console.log('[CarrierSelector] Ready — ' + ALL.length + ' carriers available');
      // Signal to index.html
      if (typeof window._CarrierSelectorReady === 'function') {
        window._CarrierSelectorReady();
      }
    });
  }

  // ── PUBLIC API ───────────────────────────
  window._CarrierSelector = {
    getSelectedKey: function () { return SELECTED_KEY; },
    setSelected: function (key) {
      if (ALL.find(function (x) { return String(x.key) === key; })) {
        SELECTED_KEY = key;
        var c = ALL.find(function (x) { return String(x.key) === key; });
        if (c && BTN) renderBtn(c._name, '#0645A5');
      }
    },
    isOpen: function () { return IS_OPEN; },
    open: openDD,
    close: closeDD,
    search: doSearch,
    getCandidates: function () { return ALL; },
    getSelected: function () { return ALL.find(function (x) { return String(x.key) === SELECTED_KEY; }) || null; }
  };

  // ── START ────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
