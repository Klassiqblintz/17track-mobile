/* ===========================
   CARRIER SELECTOR
   Parses carriers.csv and provides searchable dropdown with LogoAPI logos
   =========================== */
(function () {
  'use strict';

  // --- CSV PARSING ---
  var CARRIERS = [];
  var CARRIER_MAP = {}; // key -> carrier object
  var SEARCH_INDEX = []; // array of [normalized_name, carrier] for search

  function normalizeUrl(url) {
    if (!url) return '';
    var u = url.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
    return u.toLowerCase();
  }

  function parseCSV(text) {
    var lines = text.split('\n');
    if (lines.length < 2) return;
    // Remove BOM if present
    var header = lines[0].replace('\uFEFF', '');
    var headers = header.split(',');
    // headers: key, name_en, name_cn, name_hk, url
    for (var i = 1; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var parts = line.split(',');
      if (parts.length < 5) continue;
      var key = parts[0].trim();
      var nameEn = parts[1] ? parts[1].trim() : '';
      var nameCn = parts[2] ? parts[2].trim() : '';
      var nameHk = parts[3] ? parts[3].trim() : '';
      var url = parts[4] ? parts[4].trim() : '';
      if (!key || !nameEn) continue;
      var domain = normalizeUrl(url);
      var obj = {
        key: key,
        name_en: nameEn,
        name_cn: nameCn || '',
        name_hk: nameHk || '',
        url: url,
        domain: domain,
        logoUrl: 'https://logoapi.sh/icon/' + domain + '.svg',
        faviconUrl: 'https://logoapi.sh/' + domain + '.svg',
        status: 'pending' // pending, loaded, error
      };
      CARRIERS.push(obj);
      CARRIER_MAP[key] = obj;
    }
  }

  // Load and parse CSV
  function loadCarriers(callback) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', 'carriers.csv', true);
    xhr.responseType = 'text';
    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 400) {
        parseCSV(xhr.responseText);
        if (callback) callback();
      }
    };
    xhr.onerror = function () {
      // CSV missing — still works without carrier selector
      if (callback) callback();
    };
    xhr.send();
  }

  // --- SELECTED CARRIER ---
  var SELECTED_KEY = '';

  function getSelectedCarrier() {
    return CARRIER_MAP[SELECTED_KEY] || null;
  }

  function setSelectedCarrier(key) {
    SELECTED_KEY = key;
    var carrier = CARRIER_MAP[key];
    if (carrier) {
      updateSelectorDisplay(carrier);
    }
  }

  // --- DOM ELEMENTS (created dynamically) ---
  var SELECTOR_BTN = null;
  var DROPDOWN = null;
  var SEARCH_INPUT = null;
  var LIST_CONTAINER = null;
  var VIRTUAL_LIST = null;
  var VIRTUAL_SCROLL = null;
  var IS_OPEN = false;
  var FAKE_SCROLL = null;
  var FAKE_SCROLL_INNER = null;
  var SCROLL_HEIGHT = 0;
  var ITEM_HEIGHT = 64;
  var VISIBLE_COUNT = 0;

  // --- SEARCH ---
  var SEARCH_RESULTS = [];
  var FILTERED_CARRIERS = [];

  function setSearchResults(results) {
    FILTERED_CARRIERS = results;
    renderList();
  }

  function filterCarriers(query) {
    if (!query || query.length < 1) {
      SEARCH_RESULTS = CARRIERS.slice();
      return;
    }
    var q = query.toLowerCase();
    var filtered = [];
    for (var i = 0; i < CARRIERS.length; i++) {
      var c = CARRIERS[i];
      if (
        c.name_en.toLowerCase().indexOf(q) !== -1 ||
        c.name_cn.indexOf(q) !== -1 ||
        c.name_hk.indexOf(q) !== -1 ||
        c.key.toLowerCase().indexOf(q) !== -1
      ) {
        filtered.push(c);
      }
    }
    SEARCH_RESULTS = filtered;
  }

  // --- RENDERING ---
  function createElements() {
    // Create carrier selector button
    var wrapper = document.createElement('div');
    wrapper.id = 'carrier-selector-wrap';
    wrapper.style.cssText = 'margin-bottom:10px;';

    SELECTOR_BTN = document.createElement('button');
    SELECTOR_BTN.type = 'button';
    SELECTOR_BTN.id = 'carrier-selector-btn';
    SELECTOR_BTN.className = 'carrier-selector-btn';
    SELECTOR_BTN.setAttribute('aria-label', 'Select carrier');
    SELECTOR_BTN.setAttribute('aria-expanded', 'false');
    SELECTOR_BTN.setAttribute('aria-haspopup', 'listbox');
    SELECTOR_BTN.style.cssText = 'width:100%;padding:0;';
    SELECTOR_BTN.disabled = true; // disabled while loading

    wrapper.appendChild(SELECTOR_BTN);

    // Find the track button and insert before it
    var trackBtn = document.getElementById('btnTrack');
    if (trackBtn && trackBtn.parentNode) {
      trackBtn.parentNode.insertBefore(wrapper, trackBtn);
    }

    // Create dropdown
    DROPDOWN = document.createElement('div');
    DROPDOWN.id = 'carrier-dropdown';
    DROPDOWN.style.cssText = 'display:none;';

    // Search input
    SEARCH_INPUT = document.createElement('input');
    SEARCH_INPUT.type = 'text';
    SEARCH_INPUT.id = 'carrier-search';
    SEARCH_INPUT.placeholder = 'Search carrier...';
    SEARCH_INPUT.autocomplete = 'off';
    SEARCH_INPUT.spellcheck = false;
    SEARCH_INPUT.style.cssText = 'width:100%;padding:12px 12px 12px 38px;font-size:14px;border:none;border-bottom:1px solid #e0e0e0;outline:none;font-family:Roboto,sans-serif;color:#333;background:#fff;box-sizing:border-box;';

    var searchWrap = document.createElement('div');
    searchWrap.style.cssText = 'padding:12px 12px 8px 12px;background:#fff;border-radius:10px 10px 0 0;position:relative;';
    searchWrap.appendChild(SEARCH_INPUT);

    // Search icon
    var searchIcon = document.createElement('svg');
    searchIcon.style.cssText = 'position:absolute;left:24px;top:50%;transform:translateY(-50%);width:18px;height:18px;fill:#999;pointer-events:none;';
    searchIcon.setAttribute('viewBox', '0 0 24 24');
    searchIcon.innerHTML = '<path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.98 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14.5z"/>';
    searchWrap.insertBefore(searchIcon, searchWrap.firstChild);

    DROPDOWN.appendChild(searchWrap);

    // List container (scroll area)
    LIST_CONTAINER = document.createElement('div');
    LIST_CONTAINER.id = 'carrier-list';
    LIST_CONTAINER.style.cssText = 'max-height:300px;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;padding:4px 0;';

    // Virtual scroll
    FAKE_SCROLL = document.createElement('div');
    FAKE_SCROLL.style.cssText = 'position:relative;width:100%;overflow:hidden;';
    FAKE_SCROLL_INNER = document.createElement('div');
    FAKE_SCROLL_INNER.style.cssText = 'position:absolute;left:0;top:0;width:100%;';
    FAKE_SCROLL.appendChild(FAKE_SCROLL_INNER);

    VIRTUAL_LIST = document.createElement('div');
    VIRTUAL_LIST.style.cssText = 'position:absolute;left:0;top:0;width:100%;';
    FAKE_SCROLL_INNER.appendChild(VIRTUAL_LIST);

    LIST_CONTAINER.appendChild(FAKE_SCROLL);

    // No results message
    var noResults = document.createElement('div');
    noResults.id = 'carrier-no-results';
    noResults.style.cssText = 'padding:20px;text-align:center;color:#999;font-size:14px;display:none;';
    noResults.textContent = 'No carriers found';
    LIST_CONTAINER.appendChild(noResults);

    DROPDOWN.appendChild(LIST_CONTAINER);

    document.body.appendChild(DROPDOWN);

    // --- EVENT LISTENERS ---
    SELECTOR_BTN.addEventListener('click', toggleDropdown);

    SEARCH_INPUT.addEventListener('input', function () {
      filterCarriers(SEARCH_INPUT.value.trim());
    });

    FAKE_SCROLL.addEventListener('scroll', onVirtualScroll, { passive: true });

    // Close on overlay click
    document.addEventListener('click', function (e) {
      if (IS_OPEN && !DROPDOWN.contains(e.target) && e.target !== SELECTOR_BTN) {
        closeDropdown();
      }
    });

    // Close on Escape
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && IS_OPEN) {
        closeDropdown();
      }
    });
  }

  function renderList() {
    var list = FILTERED_CARRIERS;
    var count = list.length;

    SCROLL_HEIGHT = count * ITEM_HEIGHT;
    FAKE_SCROLL.style.height = SCROLL_HEIGHT + 'px';

    var noResults = document.getElementById('carrier-no-results');
    if (count === 0) {
      noResults.style.display = 'block';
      FAKE_SCROLL_INNER.style.height = '0';
      return;
    }
    noResults.style.display = 'none';

    VISIBLE_COUNT = Math.ceil(SCROLL_HEIGHT / ITEM_HEIGHT) || 1;
    VISIBLE_COUNT = Math.min(VISIBLE_COUNT, 8); // visible items
    VISIBLE_COUNT = Math.max(4, Math.min(VISIBLE_COUNT, 6));

    renderVirtualItems();
  }

  function renderVirtualItems() {
    var start = Math.max(0, Math.floor(VIRTUAL_SCROLL / ITEM_HEIGHT));
    var end = Math.min(FILTERED_CARRIERS.length, start + VISIBLE_COUNT + 4);
    var html = '';
    var offset = (start * ITEM_HEIGHT) + 'px';
    VIRTUAL_LIST.style.top = offset;

    for (var i = start; i < end; i++) {
      var c = FILTERED_CARRIERS[i];
      var isSelected = c.key === SELECTED_KEY;
      var selectedClass = isSelected ? ' selected' : '';
      html += '<div class="carrier-item' + selectedClass + '" data-key="' + esc(c.key) + '" data-index="' + i + '" style="height:' + ITEM_HEIGHT + 'px;display:flex;align-items:center;padding:0 12px;gap:10px;cursor:pointer;transition:background .1s;box-sizing:border-box;">';
      // Logo
      html += '<div class="carrier-logo-wrap" style="width:36px;height:36px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:#f8f8f8;border-radius:6px;overflow:hidden;">';
      html += '<img class="carrier-logo" data-domain="' + esc(c.domain) + '" data-status="pending" src="about:blank" alt="" style="width:36px;height:36px;object-fit:contain;position:absolute;top:0;left:0;opacity:0;transition:opacity .2s;" onload="this.style.opacity=\'1\'" onerror="this.style.opacity=\'0\'">';
      // Fallback initial
      var initial = c.name_en.charAt(0).toUpperCase();
      html += '<span class="carrier-logo-fallback" style="font-size:16px;font-weight:700;color:#999;display:flex;align-items:center;justify-content:center;width:100%;height:100%;">' + esc(initial) + '</span>';
      html += '</div>';
      // Name
      html += '<span class="carrier-name" style="flex:1;font-size:14px;color:#333;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:Roboto,sans-serif;">' + esc(c.name_en) + '</span>';
      // Selected checkmark
      if (isSelected) {
        html += '<svg class="carrier-check" viewBox="0 0 24 24" width="22" height="22" style="flex-shrink:0;fill:#0645A5;"><path d="M9 16.17 4.83 12l-1.41 1.41L9 19 21 6.99 19.59 5.58 9 16.17z"/></svg>';
      } else {
        html += '<svg class="carrier-check" viewBox="0 0 24 24" width="22" height="22" style="flex-shrink:0;fill:transparent;opacity:0;"><path d="M9 16.17 4.83 12l-1.41 1.41L9 19 21 6.99 19.59 5.58 9 16.17z"/></svg>';
      }
      html += '</div>';
    }
    VIRTUAL_LIST.innerHTML = html;

    // Lazy load logos
    lazyLoadLogos(start, end);
  }

  function lazyLoadLogos(start, end) {
    var items = VIRTUAL_LIST.querySelectorAll('.carrier-logo');
    for (var i = 0; i < items.length; i++) {
      var img = items[i];
      if (img.getAttribute('data-status') === 'loaded') continue;
      var domain = img.getAttribute('data-domain');
      if (!domain) continue;
      img.setAttribute('data-status', 'loading');
      var imgObj = new Image();
      imgObj.onload = function () {
        this.style.opacity = '1';
        this.setAttribute('data-status', 'loaded');
        var fb = this.parentElement.querySelector('.carrier-logo-fallback');
        if (fb) fb.style.display = 'none';
      };
      imgObj.onerror = function () {
        this.style.opacity = '0';
        this.setAttribute('data-status', 'error');
        // Try favicon fallback
        var fb = this.parentElement.querySelector('.carrier-logo-fallback');
        if (fb) fb.style.display = 'flex';
      };
      imgObj.src = 'https://logoapi.sh/icon/' + domain + '.svg';
    }
  }

  function onVirtualScroll() {
    VIRTUAL_SCROLL = FAKE_SCROLL.scrollTop;
    renderVirtualItems();
  }

  // --- DROP TOGGLE ---
  function toggleDropdown() {
    if (IS_OPEN) {
      closeDropdown();
    } else {
      openDropdown();
    }
  }

  function openDropdown() {
    IS_OPEN = true;
    SELECTOR_BTN.setAttribute('aria-expanded', 'true');
    DROPDOWN.style.display = 'block';
    DROPDOWN.style.position = 'absolute';
    DROPDOWN.style.top = '100%';
    DROPDOWN.style.left = '0';
    DROPDOWN.style.right = '0';
    DROPDOWN.style.zIndex = '1000';
    DROPDOWN.style.boxShadow = '0 4px 16px rgba(0,0,0,.15)';
    FILTERED_CARRIERS = CARRIERS.slice();
    SEARCH_INPUT.value = '';
    SCROLL_HEIGHT = CARRIERS.length * ITEM_HEIGHT;
    renderList();
    // Scroll to selected carrier
    if (SELECTED_KEY && CARRIER_MAP[SELECTED_KEY]) {
      var selIdx = -1;
      for (var _i = 0; _i < CARRIERS.length; _i++) {
        if (CARRIERS[_i].key === SELECTED_KEY) { selIdx = _i; break; }
      }
      if (selIdx >= 0) {
        FAKE_SCROLL.scrollTop = selIdx * ITEM_HEIGHT;
        VIRTUAL_SCROLL = selIdx * ITEM_HEIGHT;
        renderVirtualItems();
      }
    }
    // Focus search
    setTimeout(function () { SEARCH_INPUT.focus(); }, 100);
  }

  function closeDropdown() {
    IS_OPEN = false;
    SELECTOR_BTN.setAttribute('aria-expanded', 'false');
    DROPDOWN.style.display = 'none';
  }

  // --- SELECTED CARRIER HIGHLIGHT (scroll to selected on open) ---
  // Already handled in openDropdown above.

  // --- SELECTOR DISPLAY ---
  function updateSelectorDisplay(carrier) {
    var html = '';
    // Logo placeholder
    html += '<svg class="sel-icon" viewBox="0 0 24 24" width="22" height="22" style="fill:#0645A5;flex-shrink:0;"><path d="M19 8H5c-1.1 0-2 .9-2 2v4h2v-3h14v3h2v-4c0-1.1-.9-2-2-2zM19 16H5c-1.1 0-2 .9-2 2v1h2v-1h14v1h2v-1c0-1.1-.9-2-2-2z"/></svg>';
    html += '<span class="sel-text" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(carrier.name_en) + '</span>';
    html += '<svg class="sel-chevron" viewBox="0 0 24 24" width="18" height="18" style="fill:#999;flex-shrink:0;"><path d="M7.41 8.58 12 13.17l4.59-4.59L17.69 13 12 18.59 6.31 13 7.41 8.58z"/></svg>';
    SELECTOR_BTN.innerHTML = html;
  }

  function renderSelectorPlaceholder() {
    SELECTOR_BTN.disabled = false;
    var html = '<svg class="sel-icon" viewBox="0 0 24 24" width="22" height="22" style="fill:#999;flex-shrink:0;"><path d="M19 8H5c-1.1 0-2 .9-2 2v4h2v-3h14v3h2v-4c0-1.1-.9-2-2-2zM19 16H5c-1.1 0-2 .9-2 2v1h2v-1h14v1h2v-1c0-1.1-.9-2-2-2z"/></svg>';
    html += '<span class="sel-text" style="flex:1;color:#999;font-size:14px;">Select carrier</span>';
    html += '<svg class="sel-chevron" viewBox="0 0 24 24" width="18" height="18" style="fill:#999;flex-shrink:0;"><path d="M7.41 8.58 12 13.17l4.59-4.59L17.69 13 12 18.59 6.31 13 7.41 8.58z"/></svg>';
    SELECTOR_BTN.innerHTML = html;
  }

  // --- HTML ESCAPE ---
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // --- INIT ---
  function init() {
    loadCarriers(function () {
      createElements();
      renderSelectorPlaceholder();
      if (typeof window._CarrierSelectorReady === 'function') {
        window._CarrierSelectorReady();
      }
    });
  }

  // Expose to global
  window._CarrierSelector = {
    getSelected: function () { return getSelectedCarrier(); },
    setSelected: function (key) { setSelectedCarrier(key); },
    isOpen: function () { return IS_OPEN; },
    openDropdown: openDropdown,
    closeDropdown: closeDropdown,
    filter: filterCarriers,
    getCandidates: function () { return CARRIERS; },
    getSelectedKey: function () { return SELECTED_KEY; }
  };

  // Start after DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // --- CLICK HANDLER ON VIRTUAL LIST ---
  // Use event delegation on VIRTUAL_LIST
  setTimeout(function () {
    if (!VIRTUAL_LIST) return;
    VIRTUAL_LIST.addEventListener('click', function (e) {
      var item = e.target.closest('.carrier-item');
      if (!item) return;
      var key = item.getAttribute('data-key');
      if (!key || !CARRIER_MAP[key]) return;

      // Update selected
      var carrier = CARRIER_MAP[key];
      SELECTED_KEY = key;
      updateSelectorDisplay(carrier);

      // Re-render list to show checkmark
      renderList();
      FAKE_SCROLL.scrollTop = 0;
      VIRTUAL_SCROLL = 0;

      // Close dropdown
      closeDropdown();
    });
  }, 100);

})();
