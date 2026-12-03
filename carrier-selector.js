/* ===========================
   CARRIER SELECTOR — REBUILT
   Parses carriers.csv and provides a professional searchable dropdown with LogoAPI logos
   =========================== */
(function () {
  'use strict';

  // ─── DIAGNOSTICS ──────────────────────────────
  var DIAG = { loaded: false, count: 0, error: '' };

  function diag(msg) {
    console.log('[CarrierSelector] ' + msg);
  }

  // ─── CSV PARSING ──────────────────────────────
  var CARRIERS = [];
  var CARRIER_MAP = {};

  function normalizeUrl(url) {
    if (!url) return '';
    var u = url.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '').replace(/\r$/, '').trim().toLowerCase();
    return u;
  }

  function parseCSV(text) {
    // Normalize line endings
    text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var lines = text.split('\n');
    if (lines.length < 2) {
      DIAG.error = 'CSV has no data rows';
      diag(DIAG.error);
      return;
    }
    // Remove BOM from first line
    var header = lines[0].replace('\uFEFF', '');
    var headers = header.split(',').map(function (h) { return h.trim(); });
    // headers: key, name_en, name_cn, name_hk, url
    for (var li = 1; li < lines.length; li++) {
      var line = lines[li].trim();
      if (!line || line.length < 10) continue;
      var parts = line.split(',');
      if (parts.length < 5) continue;
      var key = parts[0].trim();
      var nameEn = parts[1].trim();
      var nameCn = parts[2] ? parts[2].trim() : '';
      var nameHk = parts[3] ? parts[3].trim() : '';
      var url = parts[4].trim();
      if (!key || !nameEn) continue;
      // Deduplicate by key
      if (CARRIER_MAP[key]) continue;
      var domain = normalizeUrl(url);
      var obj = {
        key: key,
        name_en: nameEn,
        name_cn: nameCn || '',
        name_hk: nameHk || '',
        url: url,
        domain: domain
      };
      CARRIERS.push(obj);
      CARRIER_MAP[key] = obj;
    }
    DIAG.loaded = true;
    DIAG.count = CARRIERS.length;
    diag('Parsed ' + CARRIERS.length + ' carriers');
  }

  // Load and parse CSV
  function loadCarriers(callback) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', 'carriers.csv?' + Date.now(), true);
    xhr.responseType = 'text';
    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 500) {
        parseCSV(xhr.responseText);
        diag('CSV loaded OK, ' + DIAG.count + ' records');
        if (callback) callback();
      } else {
        DIAG.error = 'HTTP ' + xhr.status;
        diag('CSV load failed: ' + DIAG.error);
        if (callback) callback();
      }
    };
    xhr.onerror = function () {
      DIAG.error = 'network error';
      diag('CSV load failed: ' + DIAG.error);
      if (callback) callback();
    };
    xhr.send(null);
  }

  // ─── SELECTED CARRIER ─────────────────────────
  var SELECTED_KEY = '';

  function getSelectedKey() {
    return SELECTED_KEY;
  }

  function setSelectedKey(key) {
    SELECTED_KEY = key;
  }

  // ─── DOM REFS ─────────────────────────────────
  var WRAPPER = null;
  var SELECTOR_BTN = null;
  var DROPDOWN = null;
  var SEARCH_INPUT = null;
  var FAKE_SCROLL = null;
  var VIRTUAL_LIST = null;
  var NO_RESULTS = null;
  var IS_OPEN = false;
  var FILTERED = [];
  var VIRTUAL_SCROLL_TOP = 0;
  var ITEM_H = 56;
  var VISIBLE_N = 7;

  // ─── SEARCH ───────────────────────────────────
  function doFilter(query) {
    if (!query || query.length < 1) {
      FILTERED = CARRIERS.slice();
      return;
    }
    var q = query.toLowerCase();
    var out = [];
    for (var i = 0; i < CARRIERS.length; i++) {
      var c = CARRIERS[i];
      if (
        c.name_en.toLowerCase().indexOf(q) !== -1 ||
        c.name_cn.indexOf(q) !== -1 ||
        c.name_hk.indexOf(q) !== -1 ||
        c.key.toLowerCase().indexOf(q) !== -1
      ) {
        out.push(c);
      }
    }
    FILTERED = out;
  }

  // ─── RENDER VIRTUAL LIST ──────────────────────
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function buildItemHTML(c, isSelected) {
    var initial = '';
    if (c.name_en && c.name_en.length > 0) {
      initial = c.name_en.charAt(0).toUpperCase();
    }
    var cls = isSelected ? ' ci-sel' : '';
    var chkFill = isSelected ? '#0645A5' : 'transparent';
    var chkOp = isSelected ? '1' : '0';
    var chkV = isSelected ? '' : '<svg class="ci-chk" viewBox="0 0 24 24" width="22" height="22" style="flex-shrink:0;fill:' + chkFill + ';opacity:' + chkOp + ';" aria-hidden="true"><path d="M9 16.17 4.83 12l-1.41 1.41L9 19 21 6.99 19.59 5.58 9 16.17z"/></svg>';
    return '<div class="ci' + cls + '" data-key="' + esc(c.key) + '" style="height:' + ITEM_H + 'px;display:flex;align-items:center;padding:0 14px;gap:12px;cursor:pointer;box-sizing:border-box;user-select:none;-webkit-user-select:none;">'
      + '<div class="ci-lg" style="width:38px;height:38px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#f5f5f5;border-radius:7px;overflow:hidden;position:relative;">'
      + '<img class="ci-img" data-d="' + esc(c.domain) + '" data-st="p" src="about:blank" alt="" style="width:38px;height:38px;object-fit:contain;position:absolute;top:0;left:0;opacity:0;transition:opacity .18s;" />'
      + '<span class="ci-fb" style="font-size:17px;font-weight:700;color:#bbb;display:flex;align-items:center;justify-content:center;width:100%;height:100%;position:absolute;top:0;left:0;">' + esc(initial) + '</span>'
      + '</div>'
      + '<span class="ci-nm" style="flex:1;font-size:14px;color:#222;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:Roboto,-apple-system,BlinkMacSystemFont,sans-serif;line-height:1.3;">' + esc(c.name_en) + '</span>'
      + chkV
      + '</div>';
  }

  function renderAll() {
    var cnt = FILTERED.length;
    var noR = NO_RESULTS;

    if (cnt === 0) {
      if (noR) noR.style.display = 'block';
      if (FAKE_SCROLL) FAKE_SCROLL.style.height = '0';
      if (VIRTUAL_LIST) VIRTUAL_LIST.innerHTML = '';
      return;
    }
    if (noR) noR.style.display = 'none';

    // Total scrollable height
    FAKE_SCROLL.style.height = (cnt * ITEM_H) + 'px';

    // Determine how many items to render (visible + buffer)
    if (FAKE_SCROLL) {
      var scrollTop = VIRTUAL_SCROLL_TOP;
      var start = Math.max(0, Math.floor(scrollTop / ITEM_H) - 2);
      var end = Math.min(cnt, start + VISIBLE_N + 6);
      // Ensure start is valid
      start = Math.max(0, Math.min(start, cnt - 1));
      end = Math.min(cnt, start + VISIBLE_N + 6);
      if (end < start) end = start + 1;

      var offset = (start * ITEM_H) + 'px';
      if (VIRTUAL_LIST) {
        VIRTUAL_LIST.style.top = offset;
        VIRTUAL_LIST.style.height = ((end - start) * ITEM_H) + 'px';
      }

      var h = '';
      for (var i = start; i < end; i++) {
        h += buildItemHTML(FILTERED[i], FILTERED[i].key === SELECTED_KEY);
      }
      if (VIRTUAL_LIST) VIRTUAL_LIST.innerHTML = h;

      // Lazy-load images for this window
      lazyLoadImages(start, end);
    }
  }

  function lazyLoadImages(fromIdx, toIdx) {
    if (!VIRTUAL_LIST) return;
    var imgs = VIRTUAL_LIST.querySelectorAll('.ci-img');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var st = img.getAttribute('data-st');
      if (st === 'l' || st === 'e') continue;
      var dom = img.getAttribute('data-d');
      if (!dom) continue;
      img.setAttribute('data-st', 'l');
      var imgObj = new Image();
      imgObj.onload = function () {
        this.style.opacity = '1';
        this.setAttribute('data-st', 's');
        var fb = this.parentElement.querySelector('.ci-fb');
        if (fb) fb.style.display = 'none';
      };
      imgObj.onerror = function () {
        this.style.opacity = '0';
        this.setAttribute('data-st', 'e');
        var fb = this.parentElement.querySelector('.ci-fb');
        if (fb) fb.style.display = 'flex';
      };
      imgObj.src = 'https://logoapi.sh/icon/' + dom + '.svg';
    }
  }

  // ─── CREATE ELEMENTS ──────────────────────────
  function createElements() {
    // 1. Create wrapper div and button
    WRAPPER = document.createElement('div');
    WRAPPER.id = 'cs-wrap';
    WRAPPER.style.cssText = 'margin-bottom:0;position:relative;z-index:10;';

    SELECTOR_BTN = document.createElement('button');
    SELECTOR_BTN.type = 'button';
    SELECTOR_BTN.id = 'cs-btn';
    SELECTOR_BTN.className = 'cs-btn';
    SELECTOR_BTN.setAttribute('aria-label', 'Select carrier');
    SELECTOR_BTN.setAttribute('aria-expanded', 'false');
    SELECTOR_BTN.setAttribute('aria-haspopup', 'listbox');
    SELECTOR_BTN.style.cssText = 'width:100%;padding:0;';
    SELECTOR_BTN.disabled = true;

    WRAPPER.appendChild(SELECTOR_BTN);

    // Insert before track button
    var tb = document.getElementById('btnTrack');
    if (tb && tb.parentNode) {
      tb.parentNode.insertBefore(WRAPPER, tb);
    } else {
      // Fallback: append to track-section
      var ts = document.querySelector('.track-section');
      if (ts) ts.appendChild(WRAPPER);
    }

    // Set initial placeholder content
    renderPlaceholder();

    // 2. Create dropdown panel
    DROPDOWN = document.createElement('div');
    DROPDOWN.id = 'cs-dd';
    DROPDOWN.style.cssText = 'display:none;position:absolute;top:calc(100% + 6px);left:0;width:100%;max-height:350px;z-index:10000;pointer-events:auto;';

    // Inner container (scrollable area)
    var inner = document.createElement('div');
    inner.id = 'cs-dd-inner';
    inner.style.cssText = 'background:#fff;border-radius:10px;box-shadow:0 4px 20px rgba(0,0,0,.12);max-height:350px;display:flex;flex-direction:column;overflow:hidden;';

    // 3. Search header
    var sh = document.createElement('div');
    sh.style.cssText = 'padding:10px 12px 8px 12px;border-bottom:1px solid #eee;background:#fff;';

    SEARCH_INPUT = document.createElement('input');
    SEARCH_INPUT.type = 'text';
    SEARCH_INPUT.id = 'cs-search';
    SEARCH_INPUT.placeholder = 'Search carrier...';
    SEARCH_INPUT.autocomplete = 'off';
    SEARCH_INPUT.spellcheck = false;
    SEARCH_INPUT.style.cssText = 'width:100%;padding:10px 12px 10px 36px;font-size:14px;border:1px solid #e0e0e0;border-radius:8px;outline:none;font-family:Roboto,sans-serif;color:#222;background:#fafafa;box-sizing:border-box;-webkit-appearance:none;';
    SEARCH_INPUT.addEventListener('input', function () {
      doFilter(SEARCH_INPUT.value.trim());
      VIRTUAL_SCROLL_TOP = 0;
      renderAll();
    });

    // Search icon (SVG inline)
    var sIcon = document.createElement('span');
    sIcon.style.cssText = 'position:absolute;left:22px;top:50%;transform:translateY(-50%);width:18px;height:18px;pointer-events:none;';
    sIcon.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" style="fill:#888;"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.98 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14.5z"/></svg>';
    sh.appendChild(sIcon);

    var sw = document.createElement('div');
    sw.style.cssText = 'position:relative;flex:1;';
    sw.appendChild(SEARCH_INPUT);
    sh.appendChild(sw);

    inner.appendChild(sh);

    // 4. Scrollable list container
    FAKE_SCROLL = document.createElement('div');
    FAKE_SCROLL.id = 'cs-fs';
    FAKE_SCROLL.style.cssText = 'flex:1;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;position:relative;';
    FAKE_SCROLL.addEventListener('scroll', function () {
      VIRTUAL_SCROLL_TOP = FAKE_SCROLL.scrollTop;
      // Debounce slightly
      if (!FAKE_SCROLL._t) {
        FAKE_SCROLL._t = setTimeout(function () {
          FAKE_SCROLL._t = null;
          renderAll();
        }, 16);
      }
    }, { passive: true });

    VIRTUAL_LIST = document.createElement('div');
    VIRTUAL_LIST.id = 'cs-vl';
    VIRTUAL_LIST.style.cssText = 'position:absolute;left:0;top:0;right:0;';

    FAKE_SCROLL.appendChild(VIRTUAL_LIST);

    // 5. No results message
    NO_RESULTS = document.createElement('div');
    NO_RESULTS.id = 'cs-no-r';
    NO_RESULTS.style.cssText = 'padding:32px 16px;text-align:center;color:#999;font-size:14px;display:none;font-family:Roboto,sans-serif;';
    NO_RESULTS.textContent = 'No carriers found';

    FAKE_SCROLL.appendChild(NO_RESULTS);

    inner.appendChild(FAKE_SCROLL);
    DROPDOWN.appendChild(inner);

    // 6. Append dropdown as child of wrapper (so absolute positioning is relative to wrapper)
    WRAPPER.appendChild(DROPDOWN);

    // ─── EVENT LISTENERS ────────────────────────

    // Button click → toggle
    SELECTOR_BTN.addEventListener('click', function (e) {
      e.stopPropagation();
      if (IS_OPEN) {
        closeDD();
      } else {
        openDD();
      }
    });

    // Click outside → close
    document.addEventListener('click', function (e) {
      if (IS_OPEN && !DROPDOWN.contains(e.target) && e.target !== SELECTOR_BTN && !WRAPPER.contains(e.target)) {
        closeDD();
      }
    });

    // Escape → close
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && IS_OPEN) {
        closeDD();
      }
    });

    // Virtual list click delegation (after DOM ready)
    requestAnimationFrame(function () {
      if (VIRTUAL_LIST) {
        VIRTUAL_LIST.addEventListener('click', function (e) {
          var item = e.target.closest('.ci');
          if (!item) return;
          var k = item.getAttribute('data-key');
          if (!k || !CARRIER_MAP[k]) return;
          // Select
          SELECTED_KEY = k;
          setSelectedKey(k);
          updateBtnWithCarrier(CARRIER_MAP[k]);
          renderAll();
          closeDD();
        });
      }
    });
  }

  // ─── OPEN / CLOSE ─────────────────────────────
  function openDD() {
    IS_OPEN = true;
    if (SELECTOR_BTN) SELECTOR_BTN.setAttribute('aria-expanded', 'true');
    if (DROPDOWN) DROPDOWN.style.display = 'block';

    // Reset search
    FILTERED = CARRIERS.slice();
    if (SEARCH_INPUT) {
      SEARCH_INPUT.value = '';
      setTimeout(function () {
        try { SEARCH_INPUT.focus(); } catch (e) { /* ignore */ }
      }, 80);
    }

    VIRTUAL_SCROLL_TOP = 0;
    renderAll();

    // ── Positioning: above or below based on available space ──
    requestAnimationFrame(function () {
      if (!DROPDOWN || !WRAPPER) return;
      var rect = WRAPPER.getBoundingClientRect();
      var bottomSpace = window.innerHeight - rect.bottom;
      // Need header (~60px) + min list space (~200px)
      var needed = 280;
      if (bottomSpace < needed && rect.top > 280) {
        // Not enough space below — flip above the button
        DROPDOWN.style.top = 'auto';
        DROPDOWN.style.bottom = 'calc(100% + 6px)';
        DROPDOWN.classList.add('cs-above');
      } else {
        // Enough space below — keep normal
        DROPDOWN.style.top = 'calc(100% + 6px)';
        DROPDOWN.style.bottom = '';
        DROPDOWN.classList.remove('cs-above');
      }
    });

    // If a carrier is selected, scroll to it
    if (SELECTED_KEY && CARRIER_MAP[SELECTED_KEY]) {
      var idx = -1;
      for (var i = 0; i < CARRIERS.length; i++) {
        if (CARRIERS[i].key === SELECTED_KEY) { idx = i; break; }
      }
      if (idx >= 0 && FAKE_SCROLL) {
        // Delay to ensure layout is complete
        setTimeout(function () {
          if (FAKE_SCROLL) {
            FAKE_SCROLL.scrollTop = Math.max(0, (idx - 3) * ITEM_H);
            VIRTUAL_SCROLL_TOP = FAKE_SCROLL.scrollTop;
            renderAll();
          }
        }, 50);
      }
    }
  }

  function closeDD() {
    IS_OPEN = false;
    if (SELECTOR_BTN) SELECTOR_BTN.setAttribute('aria-expanded', 'false');
    if (DROPDOWN) DROPDOWN.style.display = 'none';
  }

  // ─── SELECTOR BUTTON DISPLAY ──────────────────
  function renderPlaceholder() {
    if (!SELECTOR_BTN) return;
    SELECTOR_BTN.disabled = false;
    SELECTOR_BTN.innerHTML =
      '<svg class="cs-ic" viewBox="0 0 24 24" width="20" height="20" style="fill:#666;flex-shrink:0;"><path d="M19 8H5c-1.1 0-2 .9-2 2v4h2v-3h14v3h2v-4c0-1.1-.9-2-2-2zM19 16H5c-1.1 0-2 .9-2 2v1h2v-1h14v1h2v-1c0-1.1-.9-2-2-2z"/><path d="M20 18.59V21h-1v-1H6v1H5v-5.41c0-.44.07-.87.2-1.28.43-1.28 1.57-2.07 2.95-2.1l.47-.01c.45 0 .88.1 1.28.28.2.09.39.22.58.35l.48.35.53-.36c.38-.25.82-.39 1.28-.44.46-.04.93.03 1.38.22.46.18.86.49 1.17.9.08.1.15.21.21.32l.36.68.5-.78c.35-.54.88-.93 1.49-1.12.57-.18 1.18-.2 1.76-.06.58.13 1.1.44 1.49.89.36.41.6.92.69 1.49.08.48.06.97-.04 1.44-.16.7-.56 1.32-1.13 1.77.08.36.13.74.13 1.12 0 .38-.05.76-.15 1.12-.22.85-.77 1.54-1.48 1.95.71.41 1.26 1.1 1.48 1.95.1.36.15.74.15 1.12v.41c0 .45-.07.88-.2 1.28-.43 1.28-1.57 2.07-2.95 2.1l-.47.01c-.45 0-.88-.1-1.28-.28-.2-.09-.39-.22-.58-.35l-.48-.35-.53.36c-.38.25-.82.39-1.28.44-.46.04-.93-.03-1.38-.22-.46-.18-.86-.49-1.17-.9-.08-.1-.15-.21-.21-.32l-.36-.68-.5.78c-.35.54-.88.93-1.49 1.12-.57.18-1.18.2-1.76.06-.58-.13-1.1-.44-1.49-.89-.36-.41-.6-.92-.69-1.49z"/></svg>'
      + '<span class="cs-tx" style="flex:1;color:#888;font-size:14px;font-family:Roboto,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;letter-spacing:.2px;">Select carrier</span>'
      + '<svg class="cs-ch" viewBox="0 0 24 24" width="16" height="16" style="fill:#aaa;flex-shrink:0;transition:transform .15s;"><path d="M7.41 8.58 12 13.17l4.59-4.59L17.69 13 12 18.59 6.31 13 7.41 8.58z"/></svg>';
  }

  function updateBtnWithCarrier(carrier) {
    if (!SELECTOR_BTN) return;
    SELECTOR_BTN.disabled = false;
    var nm = esc(carrier.name_en);
    SELECTOR_BTN.innerHTML =
      '<span class="cs-sel-info" style="display:flex;align-items:center;gap:10px;flex:1;overflow:hidden;"><svg class="cs-ic2" viewBox="0 0 24 24" width="20" height="20" style="fill:#0645A5;flex-shrink:0;"><path d="M19 8H5c-1.1 0-2 .9-2 2v4h2v-3h14v3h2v-4c0-1.1-.9-2-2-2zM19 16H5c-1.1 0-2 .9-2 2v1h2v-1h14v1h2v-1c0-1.1-.9-2-2-2z"/></svg><span class="cs-sel-nm" style="font-size:14px;color:#222;font-weight:500;font-family:Roboto,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + nm + '</span></span>'
      + '<svg class="cs-ch" viewBox="0 0 24 24" width="16" height="16" style="fill:#aaa;flex-shrink:0;transition:transform .15s;"><path d="M7.41 8.58 12 13.17l4.59-4.59L17.69 13 12 18.59 6.31 13 7.41 8.58z"/></svg>';
  }

  // ─── INIT ─────────────────────────────────────
  function init() {
    diag('Initializing...');
    loadCarriers(function () {
      diag('CSV loaded, creating elements...');
      createElements();
      renderPlaceholder();
      // Notify index.html that carrier selector is ready
      if (typeof window._CarrierSelectorReady === 'function') {
        window._CarrierSelectorReady();
        diag('Called _CarrierSelectorReady');
      }
    });
  }

  // ─── PUBLIC API ───────────────────────────────
  window._CarrierSelector = {
    getSelectedKey: getSelectedKey,
    setSelected: setSelectedKey,
    isOpen: function () { return IS_OPEN; },
    open: openDD,
    close: closeDD,
    filter: doFilter,
    getCandidates: function () { return CARRIERS; },
    getDiagnostics: function () { return DIAG; },
    getSelected: function () { return CARRIER_MAP[SELECTED_KEY] || null; }
  };

  // ─── START ────────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
