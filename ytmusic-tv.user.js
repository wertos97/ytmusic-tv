// ==UserScript==
// @name         YTMusic TV View
// @namespace    https://github.com/wertos97/ytmusic-tv
// @version      0.8.9
// @description  Fullscreen TV-style player view for YouTube Music
// @author       wertos97
// @license      MIT
// @homepageURL  https://github.com/wertos97/ytmusic-tv
// @supportURL   https://github.com/wertos97/ytmusic-tv/issues
// @downloadURL  https://raw.githubusercontent.com/wertos97/ytmusic-tv/main/ytmusic-tv.user.js
// @updateURL    https://raw.githubusercontent.com/wertos97/ytmusic-tv/main/ytmusic-tv.user.js
// @match        https://music.youtube.com/*
// @run-at       document-idle
// @inject-into  content
// @grant        none
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  if (window.__YTV_BOOTED) return;
  window.__YTV_BOOTED = true;

  const NS = 'http://www.w3.org/2000/svg';
  const IS_MUSIC = location.hostname === 'music.youtube.com';

  // ---------- helpers ----------

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const SETTINGS_KEY = 'ytv.settings.v1';
  const DEFAULT_SETTINGS = Object.freeze({
    layout: 'left',
    artSize: 100,
    bottomOffset: 0,
    transport: 'auto',
    bgAnim: 'aurora'
  });
  const SETTING_CHOICES = {
    layout: ['left', 'center', 'right'],
    transport: ['auto', 'left', 'right'],
    bgAnim: ['off', 'aurora', 'flow', 'pulse']
  };

  function normalizeSettings(raw) {
    const out = Object.assign({}, DEFAULT_SETTINGS);
    if (!raw || typeof raw !== 'object') return out;
    for (const key of Object.keys(SETTING_CHOICES)) {
      if (SETTING_CHOICES[key].includes(raw[key])) out[key] = raw[key];
    }
    const size = Number(raw.artSize);
    if (Number.isFinite(size)) out.artSize = clamp(Math.round(size / 5) * 5, 70, 140);
    const bottom = Number(raw.bottomOffset);
    if (Number.isFinite(bottom)) out.bottomOffset = clamp(Math.round(bottom / 4) * 4, 0, 200);
    return out;
  }

  function loadSettings() {
    try {
      const text = window.localStorage.getItem(SETTINGS_KEY);
      if (!text) return Object.assign({}, DEFAULT_SETTINGS);
      return normalizeSettings(JSON.parse(text));
    } catch (err) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function saveSettings(settings) {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (err) {
      /* storage unavailable; settings live for this view only */
    }
  }

  function fmtTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
    const total = Math.floor(seconds);
    const s = total % 60;
    const m = Math.floor(total / 60);
    if (m >= 60) {
      const h = Math.floor(m / 60);
      return h + ':' + String(m % 60).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }
    return m + ':' + String(s).padStart(2, '0');
  }

  function createEl(tag, props) {
    const node = document.createElement(tag);
    if (props) {
      for (const key of Object.keys(props)) {
        const value = props[key];
        if (value === null || value === undefined || value === false) continue;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key === 'hidden') node.hidden = !!value;
        else if (key.startsWith('on') && typeof value === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (value === true) {
          node.setAttribute(key, '');
        } else {
          node.setAttribute(key, String(value));
        }
      }
    }
    for (let i = 2; i < arguments.length; i++) {
      appendChild(node, arguments[i]);
    }
    return node;
  }

  function appendChild(node, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      for (const item of child) appendChild(node, item);
      return;
    }
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }

  function icon(paths, opts) {
    const filled = !!(opts && opts.filled);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (filled) {
      svg.setAttribute('fill', 'currentColor');
    } else {
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', String((opts && opts.stroke) || 1.8));
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
    }
    for (const d of paths) {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      svg.append(path);
    }
    return svg;
  }

  const ICONS = {
    play: () => icon(['M8 5.4 19 12 8 18.6Z'], { filled: true }),
    pause: () => icon(['M7 5h4v14H7z', 'M13 5h4v14h-4z'], { filled: true }),
    prev: () => icon(['M6.5 5h2.2v14H6.5z', 'M20 5v14L9.5 12z'], { filled: true }),
    next: () => icon(['M15.3 5h2.2v14h-2.2z', 'M4 5v14l10.5-7z'], { filled: true }),
    close: () => icon(['M6 6l12 12', 'M18 6L6 18'], { stroke: 1.9 }),
    settings: () => icon([
      'M3.5 7h7.5', 'M15.5 7h5', 'M13 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
      'M3.5 17h1.5', 'M9.5 17h11', 'M7 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'
    ], { stroke: 1.6 })
  };

  function tvIcon() {
    const svg = icon(['M3.5 6.5h17v11h-17z', 'M8.5 20.5h7'], { stroke: 1.6 });
    const triangle = document.createElementNS(NS, 'path');
    triangle.setAttribute('d', 'M9.8 9.7l4.8 2.8-4.8 2.8z');
    triangle.setAttribute('fill', 'currentColor');
    triangle.setAttribute('stroke', 'none');
    svg.append(triangle);
    return svg;
  }

  function injectCss(root, css) {
    try {
      if ('adoptedStyleSheets' in root && typeof CSSStyleSheet === 'function') {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        root.adoptedStyleSheets = root.adoptedStyleSheets.concat(sheet);
        return;
      }
    } catch (err) {
      // Fallback below.
    }
    const style = document.createElement('style');
    style.textContent = css;
    root.append(style);
  }

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function isEditableTarget(el) {
    if (!el || typeof el.closest !== 'function') return false;
    if (el.isContentEditable) return true;
    if (el.closest('input, textarea, select, [contenteditable="true"]')) return true;
    if (el.closest('ytmusic-search-box')) return true;
    return false;
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
    return { h, s, l };
  }

  function hslToHex(h, s, l) {
    function channel(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    let r, g, b;
    if (s === 0) {
      r = g = b = l;
    } else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = channel(p, q, h + 1 / 3);
      g = channel(p, q, h);
      b = channel(p, q, h - 1 / 3);
    }
    const toHex = (v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0');
    return '#' + toHex(r) + toHex(g) + toHex(b);
  }

  // ---------- overlay ----------

  function mountOverlay(adapter, options) {
    const opts = Object.assign({ trigger: true, fullscreen: true }, options || {});

    let isOpen = false;
    let unsubscribe = null;
    let snapshot = null;
    let raf = 0;
    let lastPaint = 0;
    let baseTime = 0;
    let baseAt = 0;
    let rate = 1;
    let scrubbing = false;
    let controlsTimer = 0;
    let trackChangeTimer = 0;
    let osdTimer = 0;
    let refreshTimers = [];
    let savedFocus = null;
    let savedHtmlOverflow = '';
    let savedBodyOverflow = '';
    let appWasInert = false;
    let savedAppVisibility = '';
    let lastAnnouncedId = '';
    let playIconState = null;
    let lastNextPaint = 0;
    let bgTimer = 0;
    const settings = loadSettings();
    let settingsOpen = false;

    const preloadCache = new Map();
    const ui = {};

    const overlayHost = document.createElement('ytv-overlay-host');
    overlayHost.style.cssText = 'position:fixed;inset:0;display:none;z-index:2147483000;';
    const shadow = overlayHost.attachShadow({ mode: 'open' });
    injectCss(shadow, OVERLAY_CSS);

    function artworkSources(url) {
      const list = [];
      try {
        const parsed = new URL(url, location.href);
        const host = parsed.hostname.toLowerCase();
        if (host === 'i.ytimg.com' || host === 'img.youtube.com' || host === 'ytimg.com') {
          const match = parsed.pathname.match(/^\/vi(?:_webp)?\/([^/]+)\//);
          if (match) {
            const base = 'https://i.ytimg.com/vi/' + match[1] + '/';
            list.push(base + 'maxresdefault.jpg', base + 'hq720.jpg');
            if (!list.includes(parsed.href)) list.push(parsed.href);
            list.push(base + 'hqdefault.jpg');
            return list;
          }
        }
      } catch (err) { /* ignore */ }
      list.push(url);
      return list;
    }

    function loadImage(url) {
      return new Promise((resolve) => {
        const image = new Image();
        image.decoding = 'async';
        image.onload = () => resolve({
          ok: true,
          url,
          width: image.naturalWidth || 0,
          height: image.naturalHeight || 0
        });
        image.onerror = () => resolve({ ok: false, url, width: 0, height: 0 });
        image.src = url;
      });
    }

    async function detectLetterboxSquare(url, width, height) {
      if (!(width > 0 && height > 0) || width / height < 1.45) return false;
      try {
        const host = new URL(url, location.href).hostname.toLowerCase();
        if (!/(^|\.)ytimg\.com$/.test(host)) return false;
      } catch (err) {
        return false;
      }
      try {
        const response = await fetch(url, {
          mode: 'cors',
          credentials: 'omit',
          cache: 'force-cache'
        });
        if (!response.ok) return false;
        const bitmap = await createImageBitmap(await response.blob());
        const sampleWidth = 96;
        const sampleHeight = Math.max(8, Math.round(sampleWidth * bitmap.height / bitmap.width));
        const canvas = document.createElement('canvas');
        canvas.width = sampleWidth;
        canvas.height = sampleHeight;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) {
          if (typeof bitmap.close === 'function') bitmap.close();
          return false;
        }
        context.drawImage(bitmap, 0, 0, sampleWidth, sampleHeight);
        if (typeof bitmap.close === 'function') bitmap.close();
        const data = context.getImageData(0, 0, sampleWidth, sampleHeight).data;
        const background = [0, 0, 0];
        for (let y = 0; y < sampleHeight; y++) {
          const i = y * sampleWidth * 4;
          background[0] += data[i];
          background[1] += data[i + 1];
          background[2] += data[i + 2];
        }
        background[0] /= sampleHeight;
        background[1] /= sampleHeight;
        background[2] /= sampleHeight;
        const matchesBackground = (x) => {
          let matches = 0;
          for (let y = 0; y < sampleHeight; y++) {
            const i = (y * sampleWidth + x) * 4;
            if (Math.abs(data[i] - background[0]) <= 30 &&
              Math.abs(data[i + 1] - background[1]) <= 30 &&
              Math.abs(data[i + 2] - background[2]) <= 30) {
              matches++;
            }
          }
          return matches / sampleHeight >= 0.85;
        };
        let left = 0;
        while (left < sampleWidth / 2 && matchesBackground(left)) left++;
        let right = 0;
        while (right < sampleWidth / 2 && matchesBackground(sampleWidth - 1 - right)) right++;
        const leftFraction = left / sampleWidth;
        const rightFraction = right / sampleWidth;
        const innerFraction = 1 - leftFraction - rightFraction;
        const innerAspect = innerFraction * (width / height);
        return leftFraction >= 0.08 && rightFraction >= 0.08 &&
          Math.abs(leftFraction - rightFraction) <= 0.06 &&
          innerFraction >= 0.45 && innerFraction <= 0.72 &&
          Math.abs(innerAspect - 1) <= 0.2;
      } catch (err) {
        return false;
      }
    }

    function preload(url) {
      if (!url) return Promise.resolve({ ok: false, width: 0, height: 0, letterbox: false });
      if (preloadCache.has(url)) return preloadCache.get(url);
      const promise = (async () => {
        for (const source of artworkSources(url)) {
          const loaded = await loadImage(source);
          if (!loaded.ok || !(loaded.width > 0) || !(loaded.height > 0)) continue;
          return {
            ok: true,
            url: loaded.url,
            width: loaded.width,
            height: loaded.height,
            letterbox: await detectLetterboxSquare(loaded.url, loaded.width, loaded.height)
          };
        }
        return { ok: false, width: 0, height: 0, letterbox: false };
      })();
      preloadCache.set(url, promise);
      if (preloadCache.size > 80) {
        const first = preloadCache.keys().next().value;
        preloadCache.delete(first);
      }
      return promise;
    }

    function setArtwork(img, url) {
      if (!url) {
        img.removeAttribute('src');
        img.dataset.url = '';
        return;
      }
      if (img.dataset.url === url) return;
      img.dataset.url = url;
      preload(url).then((info) => {
        if (img.dataset.url !== url) return;
        if (!info.ok) {
          img.removeAttribute('src');
          return;
        }
        img.src = info.url || url;
        const ratio = info.width > 0 && info.height > 0 ? info.width / info.height : 1;
        const safeRatio = info.letterbox ? 1 : (ratio >= 0.8 && ratio <= 2.4 ? ratio : 1);
        if (img === ui.art && ui.artWrap) {
          ui.artWrap.style.aspectRatio = String(safeRatio);
          img.classList.remove('art-in');
          void img.offsetWidth;
          img.classList.add('art-in');
        }
        if (img === ui.nextArt && ui.nextArtWrap) {
          ui.nextArtWrap.style.aspectRatio = String(safeRatio);
        }
      });
    }

    function setPlayIcon(playing) {
      if (playIconState === playing) return;
      playIconState = playing;
      ui.playBtn.replaceChildren(playing ? ICONS.pause() : ICONS.play());
    }

    function announce(text) {
      if (!text) return;
      ui.announcer.textContent = text;
    }

    // ----- DOM -----

    ui.bgArt = createEl('img', { class: 'bg-art', alt: '', decoding: 'async', width: 800, height: 450 });
    ui.fxA = createEl('span', { class: 'fx fx-a' });
    ui.fxB = createEl('span', { class: 'fx fx-b' });
    ui.fxC = createEl('span', { class: 'fx fx-c' });
    const bgFx = createEl('div', { class: 'bg-fx' }, ui.fxA, ui.fxB, ui.fxC);
    const bg = createEl('div', { class: 'bg', 'aria-hidden': 'true' },
      ui.bgArt,
      bgFx,
      createEl('div', { class: 'bg-wash' })
    );

    ui.art = createEl('img', { class: 'art', alt: '', decoding: 'async', width: 800, height: 450 });
    ui.artWrap = createEl('div', { class: 'art-wrap' }, ui.art);

    ui.title = createEl('h1', { class: 'title' });
    ui.artist = createEl('p', { class: 'artist' });

    ui.prevBtn = createEl('button', {
      class: 'btn transport-btn',
      type: 'button',
      'aria-label': 'Previous track',
      onclick: () => {
        adapter.command('prev');
        scheduleRefresh();
      }
    });
    ui.prevBtn.append(ICONS.prev());

    ui.playBtn = createEl('button', {
      class: 'btn transport-btn primary',
      type: 'button',
      'aria-label': 'Play',
      onclick: togglePlay
    });
    ui.playBtn.append(ICONS.play());

    ui.nextBtn = createEl('button', {
      class: 'btn transport-btn',
      type: 'button',
      'aria-label': 'Next track',
      onclick: () => {
        adapter.command('next');
        scheduleRefresh();
      }
    });
    ui.nextBtn.append(ICONS.next());

    const transport = createEl('div', { class: 'transport' }, ui.prevBtn, ui.playBtn, ui.nextBtn);
    ui.transport = transport;
    const info = createEl('div', { class: 'info' }, ui.title, ui.artist);
    ui.info = info;
    const nowBlock = createEl('div', { class: 'now' }, ui.artWrap, info);

    ui.current = createEl('span', { class: 'time current', text: '0:00' });
    ui.total = createEl('span', { class: 'time total', text: '0:00' });
    ui.seek = createEl('input', {
      class: 'seek',
      type: 'range',
      min: '0',
      max: '0',
      step: '0.1',
      value: '0',
      'aria-label': 'Track progress'
    });
    ui.seekTrack = createEl('div', { class: 'seek-track', 'aria-hidden': 'true' });
    ui.seekWrap = createEl('div', { class: 'seek-wrap' }, ui.seek, ui.seekTrack);
    const bottom = createEl('div', { class: 'bottom' },
      createEl('div', { class: 'progress-row' }, ui.current, ui.seekWrap, ui.total)
    );
    ui.bottom = bottom;

    ui.nextArt = createEl('img', { class: 'next-art', alt: '', decoding: 'async', width: 800, height: 450 });
    ui.nextArtWrap = createEl('div', { class: 'next-art-wrap' }, ui.nextArt);
    ui.nextLabel = createEl('p', { class: 'next-label', text: 'Up next' });
    ui.nextTitle = createEl('p', { class: 'next-title' });
    ui.nextArtist = createEl('p', { class: 'next-artist' });
    ui.nextCard = createEl('div', { class: 'next-card', 'aria-hidden': 'true' },
      ui.nextArtWrap,
      createEl('div', { class: 'next-text' }, ui.nextLabel, ui.nextTitle, ui.nextArtist)
    );

    ui.closeBtn = createEl('button', {
      class: 'btn close-btn',
      type: 'button',
      'aria-label': 'Close TV view',
      title: 'Close (Esc)',
      onclick: close
    });
    ui.closeBtn.append(ICONS.close());

    ui.settingsBtn = createEl('button', {
      class: 'btn close-btn settings-btn',
      type: 'button',
      'aria-label': 'View settings',
      'aria-expanded': 'false',
      'aria-controls': 'ytv-settings-panel',
      title: 'View settings (S)',
      onclick: toggleSettings
    });
    ui.settingsBtn.append(ICONS.settings());

    ui.topbar = createEl('div', { class: 'topbar' }, ui.settingsBtn, ui.closeBtn);

    const settingsButtons = { layout: [], transport: [], bgAnim: [] };

    function makeChoiceGroup(label, key, options) {
      const buttons = options.map((option) => {
        const button = createEl('button', {
          class: 'seg-btn',
          type: 'button',
          'aria-pressed': 'false',
          'data-value': option.value,
          text: option.label,
          onclick: () => {
            settings[key] = option.value;
            applySettings();
            saveSettings(settings);
          }
        });
        settingsButtons[key].push(button);
        return button;
      });
      return createEl('div', { class: 'settings-group', role: 'group', 'aria-label': label },
        createEl('p', { class: 'settings-label', text: label }),
        createEl('div', { class: 'segmented' }, buttons)
      );
    }

    ui.sizeInput = createEl('input', {
      class: 'settings-range',
      id: 'ytv-art-size',
      type: 'range',
      min: '70',
      max: '140',
      step: '5',
      value: String(settings.artSize),
      'aria-label': 'Cover size'
    });
    ui.sizeOutput = createEl('output', { class: 'settings-value', for: 'ytv-art-size', text: settings.artSize + '%' });
    ui.sizeInput.addEventListener('input', () => {
      const value = Number(ui.sizeInput.value);
      settings.artSize = clamp(Math.round((Number.isFinite(value) ? value : 100) / 5) * 5, 70, 140);
      applySettings();
    });
    ui.sizeInput.addEventListener('change', () => saveSettings(settings));

    ui.bottomInput = createEl('input', {
      class: 'settings-range',
      id: 'ytv-bottom-offset',
      type: 'range',
      min: '0',
      max: '200',
      step: '4',
      value: String(settings.bottomOffset),
      'aria-label': 'Bottom edge offset'
    });
    ui.bottomOutput = createEl('output', { class: 'settings-value', for: 'ytv-bottom-offset', text: settings.bottomOffset + ' px' });
    ui.bottomInput.addEventListener('input', () => {
      const value = Number(ui.bottomInput.value);
      settings.bottomOffset = clamp(Math.round((Number.isFinite(value) ? value : 0) / 4) * 4, 0, 200);
      applySettings();
    });
    ui.bottomInput.addEventListener('change', () => saveSettings(settings));

    ui.settingsScrim = createEl('div', {
      class: 'settings-scrim',
      'aria-hidden': 'true',
      hidden: true,
      onclick: () => closeSettings()
    });

    ui.settingsPanel = createEl('aside', {
      class: 'settings-panel',
      id: 'ytv-settings-panel',
      role: 'dialog',
      'aria-label': 'View settings',
      'aria-hidden': 'true'
    },
      createEl('div', { class: 'settings-head' },
        createEl('h2', { class: 'settings-title', text: 'View settings' }),
        createEl('button', {
          class: 'btn close-btn settings-close',
          type: 'button',
          'aria-label': 'Close settings',
          title: 'Close settings (Esc)',
          onclick: () => closeSettings()
        }, ICONS.close())
      ),
      makeChoiceGroup('Layout', 'layout', [
        { value: 'left', label: 'Classic' },
        { value: 'center', label: 'Center' },
        { value: 'right', label: 'Right' }
      ]),
      createEl('div', { class: 'settings-group' },
        createEl('div', { class: 'settings-label-row' },
          createEl('label', { class: 'settings-label', for: 'ytv-art-size', text: 'Cover size' }),
          ui.sizeOutput
        ),
        ui.sizeInput
      ),
      createEl('div', { class: 'settings-group' },
        createEl('div', { class: 'settings-label-row' },
          createEl('label', { class: 'settings-label', for: 'ytv-bottom-offset', text: 'Bottom edge offset' }),
          ui.bottomOutput
        ),
        ui.bottomInput
      ),
      makeChoiceGroup('Controls', 'transport', [
        { value: 'auto', label: 'Auto' },
        { value: 'left', label: 'Left' },
        { value: 'right', label: 'Right' }
      ]),
      makeChoiceGroup('Background animation', 'bgAnim', [
        { value: 'off', label: 'None' },
        { value: 'aurora', label: 'Aurora' },
        { value: 'flow', label: 'Flow' },
        { value: 'pulse', label: 'Pulse' }
      ]),
      createEl('p', { class: 'settings-hint', text: 'Changes are saved on this device.' }),
      createEl('button', {
        class: 'settings-reset',
        type: 'button',
        text: 'Reset to defaults',
        onclick: () => {
          Object.assign(settings, DEFAULT_SETTINGS);
          applySettings();
          saveSettings(settings);
        }
      })
    );
    ui.settingsPanel.inert = true;

    function applySettings() {
      if (!ui.root) return;
      ui.root.dataset.layout = settings.layout;
      ui.root.dataset.transport = settings.transport;
      ui.root.dataset.bgAnim = settings.bgAnim;
      ui.root.style.setProperty('--art-scale', String(settings.artSize / 100));
      ui.root.style.setProperty('--bottom-offset', settings.bottomOffset + 'px');
      for (const key of Object.keys(settingsButtons)) {
        for (const button of settingsButtons[key]) {
          const active = button.dataset.value === settings[key];
          button.setAttribute('aria-pressed', String(active));
          button.classList.toggle('is-active', active);
        }
      }
      if (ui.sizeInput) ui.sizeInput.value = String(settings.artSize);
      if (ui.sizeOutput) ui.sizeOutput.textContent = settings.artSize + '%';
      if (ui.bottomInput) ui.bottomInput.value = String(settings.bottomOffset);
      if (ui.bottomOutput) ui.bottomOutput.textContent = settings.bottomOffset + ' px';
      syncBgAnimation();
    }

    function updateBgFrame(now) {
      const mode = settings.bgAnim;
      if (mode === 'off') return;
      const t = now / 1000;
      if (mode === 'aurora') {
        const p1 = t * (Math.PI * 2 / 22);
        const p2 = t * (Math.PI * 2 / 26);
        const p3 = t * (Math.PI * 2 / 30);
        ui.fxA.style.transform = 'translate3d(' + (7 * Math.sin(p1)).toFixed(2) + '%, ' + (5 * Math.cos(p1)).toFixed(2) + '%, 0)';
        ui.fxA.style.opacity = (0.59 + 0.09 * Math.sin(p1 + 0.6)).toFixed(3);
        ui.fxB.style.transform = 'translate3d(' + (-8 * Math.sin(p2)).toFixed(2) + '%, ' + (6 * Math.cos(p2)).toFixed(2) + '%, 0)';
        ui.fxB.style.opacity = (0.48 + 0.08 * Math.sin(p2 + 1.2)).toFixed(3);
        ui.fxC.style.transform = 'translate3d(' + (5 * Math.sin(p3)).toFixed(2) + '%, ' + (-7 * Math.cos(p3)).toFixed(2) + '%, 0)';
        ui.fxC.style.opacity = (0.41 + 0.07 * Math.sin(p3 + 2.1)).toFixed(3);
      } else if (mode === 'flow') {
        const p = t * (Math.PI * 2 / 22);
        ui.fxA.style.transform = 'translate3d(' + (-22 + 44 * (0.5 - 0.5 * Math.cos(p))).toFixed(2) + '%, 0, 0) rotate(-16deg)';
        ui.fxA.style.opacity = (0.61 - 0.11 * Math.cos(p)).toFixed(3);
      } else if (mode === 'pulse') {
        const p = t * (Math.PI * 2 / 8);
        ui.fxA.style.transform = 'translate3d(0, 0, 0)';
        ui.fxA.style.opacity = (0.52 - 0.14 * Math.cos(p)).toFixed(3);
      }
    }

    function stopBgAnimation() {
      if (bgTimer) {
        clearInterval(bgTimer);
        bgTimer = 0;
      }
    }

    function syncBgAnimation() {
      stopBgAnimation();
      if (!isOpen || settings.bgAnim === 'off') return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      updateBgFrame(performance.now());
      bgTimer = setInterval(() => {
        if (!document.hidden) updateBgFrame(performance.now());
      }, 200);
    }

    function activeElementInPanel() {
      const active = shadow.activeElement;
      return !!(settingsOpen && active && ui.settingsPanel && ui.settingsPanel.contains(active));
    }

    function openSettings() {
      if (!isOpen || settingsOpen) return;
      settingsOpen = true;
      ui.root.dataset.settings = 'open';
      ui.settingsScrim.hidden = false;
      ui.settingsPanel.inert = false;
      ui.settingsPanel.setAttribute('aria-hidden', 'false');
      ui.settingsBtn.setAttribute('aria-expanded', 'true');
      setControls(true);
      clearTimeout(controlsTimer);
      requestAnimationFrame(() => {
        const first = ui.settingsPanel.querySelector('button, input');
        if (first) {
          try { first.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
        }
      });
    }

    function closeSettings(restoreFocus) {
      if (!settingsOpen) return;
      settingsOpen = false;
      ui.root.dataset.settings = 'closed';
      ui.settingsScrim.hidden = true;
      ui.settingsPanel.inert = true;
      ui.settingsPanel.setAttribute('aria-hidden', 'true');
      ui.settingsBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus !== false) {
        requestAnimationFrame(() => {
          try { ui.settingsBtn.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
        });
      }
      if (isOpen) setControls(true);
    }

    function toggleSettings() {
      if (settingsOpen) closeSettings();
      else openSettings();
    }

    ui.osd = createEl('div', {
      class: 'volume-osd',
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true'
    });

    ui.spinner = createEl('div', { class: 'spinner', 'aria-hidden': 'true' });
    ui.stateKicker = createEl('p', { class: 'state-kicker' });
    ui.stateTitle = createEl('h2', { class: 'state-title' });
    ui.stateText = createEl('p', { class: 'state-text' });
    ui.stateAction = createEl('button', {
      class: 'state-action',
      type: 'button',
      hidden: true,
      onclick: onStateAction
    });
    ui.stateLayer = createEl('div', { class: 'state-layer' },
      createEl('div', { class: 'state-inner' },
        ui.spinner, ui.stateKicker, ui.stateTitle, ui.stateText, ui.stateAction
      )
    );

    ui.announcer = createEl('p', {
      class: 'sr-only',
      'aria-live': 'polite',
      'aria-atomic': 'true'
    });

    ui.root = createEl('div', {
      class: 'root',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'YouTube Music TV view',
      lang: 'en',
      'data-state': 'loading',
      'data-controls': 'hidden',
      'data-cursor': 'visible',
      'data-settings': 'closed'
    }, bg, nowBlock, transport, bottom, ui.nextCard, ui.topbar, ui.settingsScrim, ui.settingsPanel, ui.osd, ui.stateLayer, ui.announcer);

    shadow.append(ui.root);
    applySettings();
    const mountPoint = document.body || document.documentElement;
    mountPoint.append(overlayHost);

    // ----- trigger -----

    let triggerHost = null;
    let triggerButton = null;

    function updateTriggerPosition() {
      if (!triggerHost) return;
      const bar = document.querySelector('ytmusic-player-bar');
      const height = bar ? Math.max(0, Math.round(bar.getBoundingClientRect().height)) : 0;
      const bottom = height + 12;
      const value = bottom + 'px';
      if (triggerHost.style.bottom !== value) triggerHost.style.bottom = value;
    }

    if (opts.trigger) {
      triggerHost = document.createElement('ytv-trigger-host');
      triggerHost.style.cssText = 'position:fixed;right:16px;bottom:76px;width:40px;height:40px;z-index:2147482000;display:block;';
      const triggerShadow = triggerHost.attachShadow({ mode: 'open' });
      injectCss(triggerShadow, TRIGGER_CSS);
      triggerButton = createEl('button', {
        class: 'trigger',
        type: 'button',
        'aria-label': 'Open TV view (Shift+F)',
        title: 'TV view (Shift+F)',
        onclick: open
      });
      triggerButton.append(tvIcon());
      triggerShadow.append(triggerButton);
      mountPoint.append(triggerHost);
      updateTriggerPosition();
    }

    // ----- clock and render -----

    function clockTime(now) {
      if (!snapshot) return 0;
      const duration = Number.isFinite(snapshot.duration) ? snapshot.duration : 0;
      const running = snapshot.isPlaying && !snapshot.isBuffering;
      const value = baseTime + (running ? ((now - baseAt) / 1000) * rate : 0);
      return duration > 0 ? clamp(value, 0, duration) : Math.max(0, value);
    }

    function paintProgress(time, duration, status) {
      const pct = duration > 0 ? clamp((time / duration) * 100, 0, 100) : 0;
      ui.seekWrap.style.setProperty('--progress', pct.toFixed(3) + '%');
      ui.seek.setAttribute('aria-valuetext', fmtTime(time) + ' of ' + fmtTime(duration));
      setText(ui.current, status === 'live' ? 'Live' : fmtTime(time));
    }

    function renderState(snap) {
      const status = snap.status || 'loading';
      const config = {
        loading: {
          kicker: 'YouTube Music',
          title: 'Connecting to player',
          text: '',
          action: '',
          spinner: true
        },
        ad: {
          kicker: 'Ad',
          title: 'Ad in progress',
          text: 'Playback will resume after the ad.',
          action: '',
          spinner: false
        },
        empty: {
          kicker: 'YouTube Music',
          title: 'Nothing is playing',
          text: 'Play a song in YouTube Music. This view will fill in automatically when playback starts.',
          action: 'Back to YouTube Music',
          spinner: false
        },
        error: {
          kicker: 'Problem',
          title: 'Cannot read the player',
          text: 'Refresh the YouTube Music page. If that does not help, check that the script is enabled and runs in content mode in Violentmonkey.',
          action: 'Try again',
          spinner: false
        }
      }[status];

      if (!config) return;

      setText(ui.stateKicker, config.kicker);
      setText(ui.stateTitle, config.title);
      setText(ui.stateText, config.text);
      ui.stateText.hidden = !config.text;
      ui.spinner.hidden = !config.spinner;
      ui.stateAction.hidden = !config.action;
      if (config.action) setText(ui.stateAction, config.action);
    }

    function updateNext(snap, time) {
      const next = snap.next;
      const duration = Number.isFinite(snap.duration) ? snap.duration : 0;
      const remaining = duration - time;
      const shouldShow = snap.status === 'ok' &&
        !!next &&
        snap.repeat !== 'ONE' &&
        duration > 0 &&
        remaining <= 15 &&
        remaining > 0;

      if (next) {
        setText(ui.nextTitle, next.title || '');
        setText(ui.nextArtist, next.artist || '');
        ui.nextArtist.hidden = !next.artist;
        setArtwork(ui.nextArt, next.artwork || '');
      }

      const visible = ui.nextCard.classList.contains('is-visible');
      if (shouldShow && !visible) {
        ui.nextCard.classList.add('is-visible');
        if (next) {
          announce('Up next: ' + next.title + (next.artist ? ', ' + next.artist : '') + '.');
        }
      } else if (!shouldShow && visible) {
        ui.nextCard.classList.remove('is-visible');
      }
    }

    function render(snap) {
      if (!isOpen || !snap) return;
      if (snap.transition && snapshot) return;

      const status = snap.status || 'loading';
      const previousStatus = ui.root.dataset.state;
      const previousId = snapshot && snapshot.track ? snapshot.track.videoId : '';
      snapshot = snap;

      ui.root.dataset.state = status;
      ui.root.dataset.live = String(status === 'live');

      if (snap.accent && /^#[0-9a-f]{6}$/i.test(snap.accent)) {
        ui.root.style.setProperty('--accent', snap.accent);
      } else if (snap.accentReady) {
        ui.root.style.removeProperty('--accent');
      }

      const track = snap.track || null;
      const artwork = track && track.artwork ? track.artwork : '';
      setArtwork(ui.art, artwork);
      setArtwork(ui.bgArt, artwork);

      const title = track ? (track.title || '') : '';
      const artist = track ? (track.artist || '') : '';
      setText(ui.title, title);
      setText(ui.artist, artist);
      ui.artist.hidden = !artist;

      setPlayIcon(!!snap.isPlaying);
      ui.playBtn.setAttribute('aria-label', snap.isPlaying ? 'Pause' : 'Play');

      baseTime = Number.isFinite(snap.currentTime) ? snap.currentTime : 0;
      baseAt = performance.now();
      rate = Number.isFinite(snap.rate) && snap.rate > 0 ? snap.rate : 1;

      const duration = status === 'live' ? 0 : (Number.isFinite(snap.duration) ? snap.duration : 0);
      const maxValue = String(duration);
      if (ui.seek.max !== maxValue) ui.seek.max = maxValue;

      if (!scrubbing) {
        const time = status === 'live' ? 0 : clamp(baseTime, 0, duration);
        ui.seek.value = String(time);
        paintProgress(time, duration, status);
      }
      setText(ui.total, status === 'live' ? '' : fmtTime(duration));

      renderState(snap);
      updateNext(snap, status === 'live' ? 0 : clockTime(performance.now()));

      const videoId = track ? track.videoId : '';
      if ((status === 'ok' || status === 'live') && videoId && videoId !== lastAnnouncedId) {
        lastAnnouncedId = videoId;
        announce('Now playing: ' + title + (artist ? ', ' + artist : '') + '.');
      }

      if (status !== previousStatus) {
        if (status === 'ad') announce('Ad.');
        else if (status === 'empty') announce('Nothing is playing.');
        else if (status === 'error') announce('Cannot read the player.');
        else if (status === 'loading') announce('Connecting to player.');
      }

      if (previousId && videoId && previousId !== videoId) {
        ui.nextCard.classList.remove('is-visible');
        ui.info.classList.remove('track-change');
        void ui.info.offsetWidth;
        ui.info.classList.add('track-change');
        clearTimeout(trackChangeTimer);
        trackChangeTimer = setTimeout(() => {
          ui.info.classList.remove('track-change');
        }, 320);
      }
    }

    function tick() {
      if (!isOpen) return;
      raf = requestAnimationFrame(tick);
      if (!snapshot || snapshot.status !== 'ok') return;
      const now = performance.now();
      if (scrubbing) return;
      const time = clockTime(now);
      if (now - lastPaint >= 100) {
        lastPaint = now;
        paintProgress(time, snapshot.duration || 0, snapshot.status);
      }
      if (now - lastNextPaint >= 200) {
        lastNextPaint = now;
        updateNext(snapshot, time);
      }
    }

    function startClock() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    }

    // ----- commands -----

    function togglePlay() {
      const result = adapter.command('toggle');
      if (snapshot) {
        const nextPlaying = result && typeof result.isPlaying === 'boolean'
          ? result.isPlaying
          : !snapshot.isPlaying;
        baseTime = clockTime(performance.now());
        baseAt = performance.now();
        snapshot.isPlaying = nextPlaying;
        snapshot.isBuffering = false;
        setPlayIcon(nextPlaying);
        ui.playBtn.setAttribute('aria-label', nextPlaying ? 'Pause' : 'Play');
      }
      scheduleRefresh();
    }

    function seekBy(delta) {
      if (!snapshot || snapshot.status !== 'ok') return;
      const target = clamp(clockTime(performance.now()) + delta, 0, snapshot.duration || 0);
      doSeek(target);
    }

    function doSeek(target) {
      if (!snapshot) return;
      const duration = snapshot.duration || 0;
      const time = clamp(target, 0, duration);
      adapter.command('seek', time);
      snapshot.currentTime = time;
      baseTime = time;
      baseAt = performance.now();
      ui.seek.value = String(time);
      paintProgress(time, duration, snapshot.status);
      scheduleRefresh();
    }

    function changeVolume(delta) {
      const result = adapter.command('volume', delta);
      if (result && typeof result.volume === 'number') {
        showVolume(result.volume <= 0 ? 'Muted' : 'Volume ' + Math.round(result.volume) + '%');
      } else {
        showVolume(delta > 0 ? 'Volume up' : 'Volume down');
      }
    }

    function toggleMute() {
      const result = adapter.command('mute');
      if (result && typeof result.muted === 'boolean') {
        if (result.muted) {
          showVolume('Muted');
        } else if (typeof result.volume === 'number') {
          showVolume('Volume ' + Math.round(result.volume) + '%');
        } else {
          showVolume('Sound on');
        }
      }
      scheduleRefresh();
    }

    function showVolume(text) {
      ui.osd.textContent = text;
      ui.osd.classList.add('is-visible');
      clearTimeout(osdTimer);
      osdTimer = setTimeout(() => {
        ui.osd.classList.remove('is-visible');
        setTimeout(() => {
          if (!ui.osd.classList.contains('is-visible')) ui.osd.textContent = '';
        }, 220);
      }, 1500);
    }

    function scheduleRefresh() {
      for (const timer of refreshTimers) clearTimeout(timer);
      refreshTimers = [
        setTimeout(refresh, 220),
        setTimeout(refresh, 900)
      ];
    }

    function refresh() {
      if (!isOpen) return;
      try {
        render(adapter.getSnapshot());
      } catch (err) {
        console.error('[YTV]', err);
      }
    }

    function clearRefresh() {
      for (const timer of refreshTimers) clearTimeout(timer);
      refreshTimers = [];
    }

    // ----- fullscreen, controls -----

    function isOverlayFullscreen() {
      const element = document.fullscreenElement;
      if (!element) return false;
      if (element === overlayHost) return true;
      try {
        return overlayHost.contains(element);
      } catch (err) {
        return false;
      }
    }

    function onFullscreenChange() {
      if (!isOverlayFullscreen() && isOpen) close();
    }

    function setControls(visible) {
      if (!isOpen) return;
      ui.root.dataset.controls = visible ? 'visible' : 'hidden';
      ui.root.dataset.cursor = visible ? 'visible' : 'hidden';
      ui.transport.inert = !visible || settingsOpen;
      ui.bottom.inert = settingsOpen;
      ui.topbar.inert = !visible || settingsOpen;
      clearTimeout(controlsTimer);
      if (visible) {
        controlsTimer = setTimeout(() => {
          if (!settingsOpen) setControls(false);
        }, 3000);
      }
    }

    function onPointerMove() {
      if (isOpen) setControls(true);
    }

    function onPointerLeave() {
      if (isOpen && !settingsOpen) setControls(false);
    }

    function onStateAction() {
      const status = ui.root.dataset.state;
      if (status === 'error') {
        ui.root.dataset.state = 'loading';
        renderState({ status: 'loading' });
        if (typeof adapter.retry === 'function') adapter.retry();
        else refresh();
      } else if (status === 'empty') {
        close();
      }
    }

    // ----- open / close -----

    function open() {
      if (isOpen) return;
      isOpen = true;
      savedFocus = document.activeElement;
      savedHtmlOverflow = document.documentElement.style.overflow;
      savedBodyOverflow = document.body ? document.body.style.overflow : '';

      document.documentElement.style.overflow = 'hidden';
      if (document.body) document.body.style.overflow = 'hidden';

      const app = document.querySelector('ytmusic-app');
      appWasInert = app ? !!app.inert : false;
      if (app) {
        app.inert = true;
        savedAppVisibility = app.style.visibility;
        app.style.visibility = 'hidden';
      }
      if (typeof adapter.setBackgroundMode === 'function') {
        try { adapter.setBackgroundMode(true); } catch (err) { /* ignore */ }
      }

      overlayHost.style.display = 'block';
      if (triggerHost) triggerHost.style.display = 'none';
      lastAnnouncedId = '';
      playIconState = null;
      lastNextPaint = 0;

      if (opts.fullscreen && document.fullscreenEnabled && overlayHost.requestFullscreen) {
        try {
          const promise = overlayHost.requestFullscreen();
          if (promise && typeof promise.catch === 'function') promise.catch(() => {});
        } catch (err) { /* ignore */ }
      }

      try {
        unsubscribe = adapter.subscribe((state) => {
          if (isOpen) render(state);
        });
      } catch (err) {
        console.error('[YTV]', err);
        render({ status: 'error' });
      }

      startClock();
      syncBgAnimation();
      setControls(true);

      requestAnimationFrame(() => {
        if (!isOpen) return;
        const status = ui.root.dataset.state;
        if ((status === 'ok' || status === 'live') && ui.playBtn.getClientRects().length) {
          ui.playBtn.focus({ preventScroll: true });
        } else if (!ui.stateAction.hidden && ui.stateAction.getClientRects().length) {
          ui.stateAction.focus({ preventScroll: true });
        } else {
          ui.closeBtn.focus({ preventScroll: true });
        }
      });
    }

    function close() {
      if (!isOpen) return;
      isOpen = false;
      if (settingsOpen) closeSettings(false);
      clearRefresh();

      if (unsubscribe) {
        try { unsubscribe(); } catch (err) { /* ignore */ }
        unsubscribe = null;
      }

      cancelAnimationFrame(raf);
      raf = 0;
      stopBgAnimation();

      if (isOverlayFullscreen()) {
        try {
          const promise = document.exitFullscreen();
          if (promise && typeof promise.catch === 'function') promise.catch(() => {});
        } catch (err) { /* ignore */ }
      }

      const app = document.querySelector('ytmusic-app');
      if (app) {
        app.inert = appWasInert;
        app.style.visibility = savedAppVisibility;
        savedAppVisibility = '';
      }
      if (typeof adapter.setBackgroundMode === 'function') {
        try { adapter.setBackgroundMode(false); } catch (err) { /* ignore */ }
      }
      document.documentElement.style.overflow = savedHtmlOverflow;
      if (document.body) document.body.style.overflow = savedBodyOverflow;

      overlayHost.style.display = 'none';
      if (triggerHost) triggerHost.style.display = 'block';

      clearTimeout(controlsTimer);
      clearTimeout(trackChangeTimer);
      clearTimeout(osdTimer);
      ui.info.classList.remove('track-change');
      ui.osd.classList.remove('is-visible');
      ui.osd.textContent = '';
      ui.root.dataset.cursor = 'visible';
      ui.root.dataset.controls = 'visible';

      snapshot = null;
      lastAnnouncedId = '';
      scrubbing = false;

      let target = savedFocus;
      if (triggerButton && (target === triggerHost || !target || target === document.body)) {
        target = triggerButton;
      }
      if (target && typeof target.focus === 'function') {
        requestAnimationFrame(() => {
          try { target.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
        });
      }
    }

    // ----- events -----

    function trapTab(event) {
      const focusables = Array.from(shadow.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )).filter((el) => !el.disabled && el.getClientRects().length > 0 && !el.closest('[inert]'));
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = shadow.activeElement;
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (active === first || !active)) {
        event.preventDefault();
        last.focus();
      }
    }

    function onKeyDown(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.code === 'KeyF' && event.shiftKey) {
        if (!isOpen && isEditableTarget(event.target)) return;
        if (event.repeat) return;
        event.preventDefault();
        event.stopPropagation();
        if (isOpen) close();
        else open();
        return;
      }

      if (!isOpen) return;

      if (event.code === 'KeyS' && !event.shiftKey && !event.repeat) {
        event.preventDefault();
        event.stopPropagation();
        toggleSettings();
        return;
      }

      if (settingsOpen) {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeSettings();
          return;
        }
        if (activeElementInPanel()) return;
      }

      setControls(true);

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }

      if (event.code === 'Space') {
        if (event.repeat) return;
        const active = shadow.activeElement;
        const onButton = active && (active.tagName === 'BUTTON' || active.tagName === 'A');
        if (!onButton) {
          event.preventDefault();
          event.stopPropagation();
          togglePlay();
        }
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        event.stopPropagation();
        const direction = event.key === 'ArrowLeft' ? -1 : 1;
        if (event.shiftKey) {
          adapter.command(direction < 0 ? 'prev' : 'next');
          scheduleRefresh();
          announce(direction < 0 ? 'Previous track.' : 'Next track.');
        } else {
          seekBy(direction * 10);
        }
        return;
      }

      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        event.stopPropagation();
        changeVolume(event.key === 'ArrowUp' ? 5 : -5);
        return;
      }

      if (event.code === 'KeyM' && !event.shiftKey) {
        if (event.repeat) return;
        event.preventDefault();
        event.stopPropagation();
        toggleMute();
        return;
      }

      if (event.key === 'Tab') {
        trapTab(event);
      }
    }

    ui.seek.addEventListener('input', () => {
      if (!snapshot) return;
      scrubbing = true;
      const value = Number(ui.seek.value);
      paintProgress(value, snapshot.duration || 0, snapshot.status);
    });

    ui.seek.addEventListener('change', () => {
      const value = Number(ui.seek.value);
      scrubbing = false;
      doSeek(value);
    });

    ui.root.addEventListener('pointermove', onPointerMove, { passive: true });
    ui.root.addEventListener('pointerleave', onPointerLeave);

    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    const housekeeping = setInterval(() => {
      if (!document.body) return;
      if (triggerHost && !triggerHost.isConnected) document.body.append(triggerHost);
      if (!overlayHost.isConnected) document.body.append(overlayHost);
      if (triggerHost && !isOpen) updateTriggerPosition();
    }, 1000);

    function destroy() {
      stopBgAnimation();
      close();
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      clearInterval(housekeeping);
      if (triggerHost) triggerHost.remove();
      overlayHost.remove();
    }

    return { open, close, destroy };
  }

  // ---------- YouTube Music adapter ----------

  function createYtmAdapter() {
    const listeners = new Set();
    const accentCache = new Map();
    const pendingAccent = new Set();
    let timer = null;
    let backgroundMode = false;
    let lowQualityApplied = false;
    let savedPreferredQuality = '';
    let startedAt = performance.now();
    let lastTrack = null;
    let lastGood = null;
    let transitionSince = 0;

    function pageObject(element) {
      if (!element) return null;
      try {
        return element.wrappedJSObject || element;
      } catch (err) {
        return element;
      }
    }

    function findPlayer() {
      const element = pageObject(document.querySelector('ytmusic-player'));
      if (!element) return null;
      try {
        if (typeof element.getPlayer === 'function') {
          const player = element.getPlayer();
          if (player && typeof player.getVideoData === 'function') return player;
        }
      } catch (err) { /* ignore */ }
      try {
        if (element.playerApi && typeof element.playerApi.getVideoData === 'function') {
          return pageObject(element.playerApi);
        }
      } catch (err) { /* ignore */ }
      return null;
    }

    function readQueue() {
      const bar = pageObject(document.querySelector('ytmusic-player-bar'));
      if (!bar || !bar.queue) return { queue: null, items: [], index: -1, repeat: 'NONE' };
      try {
        const rawItems = bar.queue.getItems();
        const items = [];
        if (rawItems && typeof rawItems.length === 'number') {
          for (let i = 0; i < rawItems.length; i++) items.push(rawItems[i]);
        }
        const index = bar.queue.getCurrentItemIndex();
        return {
          queue: bar.queue,
          items,
          index: Number.isInteger(index) ? index : -1,
          repeat: bar.getAttribute('repeat-mode') || 'NONE'
        };
      } catch (err) {
        return { queue: null, items: [], index: -1, repeat: 'NONE' };
      }
    }

    function normalizeQueueItem(item) {
      if (!item) return null;
      const renderer = item.playlistPanelVideoRenderer || item;
      const titleRuns = renderer.title && renderer.title.runs;
      let title = '';
      if (titleRuns && typeof titleRuns.length === 'number') {
        for (let i = 0; i < titleRuns.length; i++) {
          const run = titleRuns[i];
          if (run && run.text) title += run.text;
        }
      }
      const bylineRuns = renderer.shortBylineText && renderer.shortBylineText.runs;
      const artist = bylineRuns && bylineRuns.length && bylineRuns[0] ? bylineRuns[0].text : '';
      const videoId = renderer.videoId ||
        (renderer.navigationEndpoint && renderer.navigationEndpoint.watchEndpoint &&
          renderer.navigationEndpoint.watchEndpoint.videoId) || '';
      const thumbs = renderer.thumbnail && renderer.thumbnail.thumbnails
        ? renderer.thumbnail.thumbnails
        : [];
      const artwork = thumbs.length
        ? thumbs[thumbs.length - 1].url
        : (videoId ? 'https://i.ytimg.com/vi/' + videoId + '/hq720.jpg' : '');
      if (!title && !videoId) return null;
      return { title, artist, videoId, artwork };
    }

    function upgradeArtworkUrl(url) {
      try {
        const parsed = new URL(url, location.href);
        const host = parsed.hostname.toLowerCase();
        if (/^(?:lh\d+|yt3)\.googleusercontent\.com$/.test(host)) {
          if (/=w\d+-h\d+/.test(parsed.pathname)) {
            parsed.pathname = parsed.pathname.replace(/=w\d+-h\d+/, '=w1080-h1080');
          } else {
            parsed.pathname += '=w1080-h1080-l90-rj';
          }
          return parsed.href;
        }
        if (host === 'i.ytimg.com' || host === 'img.youtube.com' || host === 'ytimg.com') {
          const match = parsed.pathname.match(/^\/vi(?:_webp)?\/([^/]+)\//);
          if (match) return 'https://i.ytimg.com/vi/' + match[1] + '/maxresdefault.jpg';
        }
      } catch (err) { /* ignore */ }
      return '';
    }

    function readArtwork() {
      const selectors = [
        'ytmusic-player-bar .thumbnail-image-wrapper img',
        'ytmusic-player-bar .thumbnail img',
        'ytmusic-player #song-image img'
      ];
      for (const selector of selectors) {
        let img = null;
        try {
          img = document.querySelector(selector);
        } catch (err) {
          img = null;
        }
        if (!img) continue;
        const src = img.currentSrc || img.getAttribute('src') || img.src || '';
        if (!src || /^data:/i.test(src)) continue;
        const upgraded = upgradeArtworkUrl(src);
        if (upgraded) return upgraded;
      }
      return '';
    }

    function baseSnapshot(extra) {
      return Object.assign({
        status: 'loading',
        track: null,
        next: null,
        currentTime: 0,
        duration: 0,
        isPlaying: false,
        isBuffering: false,
        volume: 100,
        muted: false,
        rate: 1,
        repeat: 'NONE',
        accent: null
      }, extra || {});
    }

    function transitionSnapshot() {
      if (!lastGood) return null;
      if (!transitionSince) transitionSince = performance.now();
      if (performance.now() - transitionSince > 3000) return null;
      return Object.assign({}, lastGood, { transition: true });
    }

    async function extractAccent(url) {
      const response = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        cache: 'force-cache'
      });
      if (!response.ok) return null;
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob);
      const maxSide = 96;
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) {
        if (typeof bitmap.close === 'function') bitmap.close();
        return null;
      }
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      if (typeof bitmap.close === 'function') bitmap.close();

      const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let cosSum = 0;
      let sinSum = 0;
      let satSum = 0;
      let lightSum = 0;
      let weightSum = 0;

      for (let i = 0; i < data.length; i += 4) {
        const hsl = rgbToHsl(data[i], data[i + 1], data[i + 2]);
        if (hsl.l < 0.1 || hsl.l > 0.92 || hsl.s < 0.16) continue;
        const weight = hsl.s * hsl.s;
        const angle = hsl.h * Math.PI * 2;
        cosSum += Math.cos(angle) * weight;
        sinSum += Math.sin(angle) * weight;
        satSum += hsl.s * weight;
        lightSum += hsl.l * weight;
        weightSum += weight;
      }

      if (weightSum < 0.2) return null;
      let hue = Math.atan2(sinSum, cosSum) / (Math.PI * 2);
      if (hue < 0) hue += 1;
      return hslToHex(
        hue,
        clamp(satSum / weightSum, 0.4, 0.8),
        clamp(lightSum / weightSum, 0.54, 0.68)
      );
    }

    function maybeExtractAccent(track) {
      if (!track || !track.videoId || !track.artwork) return;
      if (accentCache.has(track.videoId) || pendingAccent.has(track.videoId)) return;
      pendingAccent.add(track.videoId);
      extractAccent(track.artwork)
        .then((color) => {
          accentCache.set(track.videoId, color || null);
          if (accentCache.size > 120) {
            const first = accentCache.keys().next().value;
            accentCache.delete(first);
          }
          emit();
        })
        .catch(() => {
          accentCache.set(track.videoId, null);
        })
        .finally(() => {
          pendingAccent.delete(track.videoId);
        });
    }

    function readSnapshot() {
      try {
        const player = findPlayer();
        if (!player) {
          const elapsed = performance.now() - startedAt;
          return baseSnapshot({ status: elapsed > 8000 ? 'error' : 'loading' });
        }

        let videoData = {};
        let state = -1;
        let ad = 0;
        let duration = 0;
        let currentTime = 0;
        let volume = 100;
        let muted = false;
        let rate = 1;

        try {
          videoData = player.getVideoData() || {};
          state = typeof player.getPlayerState === 'function' ? player.getPlayerState() : -1;
          ad = typeof player.getAdState === 'function' ? player.getAdState() : 0;
          duration = typeof player.getDuration === 'function' ? player.getDuration() : 0;
          currentTime = typeof player.getCurrentTime === 'function' ? player.getCurrentTime() : 0;
          volume = typeof player.getVolume === 'function' ? player.getVolume() : 100;
          muted = typeof player.isMuted === 'function' ? !!player.isMuted() : false;
          rate = typeof player.getPlaybackRate === 'function' ? player.getPlaybackRate() : 1;
        } catch (err) {
          return baseSnapshot({ status: 'error' });
        }

        const queueState = readQueue();
        const isPlaying = state === 1 || state === 3;
        const isBuffering = state === 3;
        const repeat = queueState.repeat;

        if (Number(ad) > 0) {
          return baseSnapshot({
            status: 'ad',
            track: lastTrack,
            next: null,
            currentTime: Number.isFinite(currentTime) ? currentTime : 0,
            duration: Number.isFinite(duration) ? duration : 0,
            isPlaying,
            isBuffering,
            volume,
            muted,
            rate,
            repeat,
            accent: lastTrack ? accentCache.get(lastTrack.videoId) || null : null,
            accentReady: lastTrack ? accentCache.has(lastTrack.videoId) : false
          });
        }

        const videoId = videoData.video_id || '';
        const title = (videoData.title || '').trim();
        const artist = (videoData.author || '').trim();
        const isLive = !!videoData.isLive;

        if (!videoId && !title) {
          if (lastGood && (queueState.index >= 0 || isPlaying)) {
            const transition = transitionSnapshot();
            if (transition) return transition;
          }
          return baseSnapshot({
            status: 'empty',
            volume,
            muted,
            rate,
            repeat
          });
        }

        if (!title) {
          const transition = transitionSnapshot();
          if (transition) return transition;
          return baseSnapshot({
            status: 'loading',
            volume,
            muted,
            isPlaying,
            isBuffering,
            rate,
            repeat
          });
        }

        let artwork = readArtwork();
        if (!artwork && videoId) {
          artwork = 'https://i.ytimg.com/vi/' + videoId + '/maxresdefault.jpg';
        }

        const track = {
          title,
          artist,
          videoId,
          artwork,
          isLive
        };
        lastTrack = track;
        maybeExtractAccent(track);

        let next = null;
        if (queueState.queue && queueState.index >= 0 && queueState.items.length > queueState.index + 1) {
          next = normalizeQueueItem(queueState.items[queueState.index + 1]);
        }

        const snapshot = baseSnapshot({
          status: isLive ? 'live' : 'ok',
          track,
          next,
          currentTime: isLive ? 0 : (Number.isFinite(currentTime) ? currentTime : 0),
          duration: isLive ? 0 : (Number.isFinite(duration) ? duration : 0),
          isPlaying,
          isBuffering,
          volume,
          muted,
          rate,
          repeat,
          accent: accentCache.get(videoId) || null,
          accentReady: accentCache.has(videoId)
        });
        lastGood = Object.assign({}, snapshot);
        transitionSince = 0;
        return snapshot;
      } catch (err) {
        return baseSnapshot({ status: 'error' });
      }
    }

    function applyBackgroundQuality() {
      if (!backgroundMode || lowQualityApplied) return;
      const player = findPlayer();
      if (!player || typeof player.setPlaybackQualityRange !== 'function') return;
      let video = null;
      try {
        video = document.querySelector('video.html5-main-video') || document.querySelector('video');
      } catch (err) {
        video = null;
      }
      if (!video || !(video.videoWidth > 0) || !(video.videoHeight > 0) || video.paused) return;
      try {
        if (!savedPreferredQuality && typeof player.getPreferredQuality === 'function') {
          savedPreferredQuality = String(player.getPreferredQuality() || 'auto');
        }
        player.setPlaybackQualityRange('tiny', 'tiny');
        if (typeof player.setPlaybackQuality === 'function') player.setPlaybackQuality('tiny');
        lowQualityApplied = true;
      } catch (err) {
        /* ignore */
      }
    }

    function restoreBackgroundQuality() {
      if (!lowQualityApplied) return;
      lowQualityApplied = false;
      const player = findPlayer();
      let target = 'auto';
      try {
        if (savedPreferredQuality && savedPreferredQuality !== 'auto' &&
            typeof player.getAvailableQualityLevels === 'function') {
          const levels = player.getAvailableQualityLevels();
          if (Array.isArray(levels) && levels.indexOf(savedPreferredQuality) !== -1) {
            target = savedPreferredQuality;
          }
        }
      } catch (err) {
        target = 'auto';
      }
      savedPreferredQuality = '';
      if (!player) return;
      try {
        if (typeof player.setPlaybackQualityRange === 'function') {
          player.setPlaybackQualityRange(target, target);
        }
        if (typeof player.setPlaybackQuality === 'function') {
          player.setPlaybackQuality(target);
        }
      } catch (err) {
        /* ignore */
      }
    }

    function setBackgroundMode(active) {
      backgroundMode = !!active;
      if (backgroundMode) applyBackgroundQuality();
      else restoreBackgroundQuality();
    }

    function emit() {
      if (!listeners.size) return;
      if (backgroundMode) applyBackgroundQuality();
      const snap = readSnapshot();
      for (const listener of Array.from(listeners)) {
        try {
          listener(snap);
        } catch (err) {
          console.error('[YTV]', err);
        }
      }
    }

    function subscribe(listener) {
      listeners.add(listener);
      startedAt = performance.now();
      try {
        listener(readSnapshot());
      } catch (err) {
        console.error('[YTV]', err);
      }
      if (!timer) timer = setInterval(emit, 500);
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          clearInterval(timer);
          timer = null;
        }
      };
    }

    function command(name, value) {
      const player = findPlayer();
      if (!player) return { ok: false };
      try {
        if (name === 'toggle') {
          const state = typeof player.getPlayerState === 'function' ? player.getPlayerState() : -1;
          const playing = state === 1 || state === 3;
          if (playing) player.pauseVideo();
          else player.playVideo();
          return { ok: true, isPlaying: !playing };
        }
        if (name === 'play') {
          player.playVideo();
          return { ok: true, isPlaying: true };
        }
        if (name === 'pause') {
          player.pauseVideo();
          return { ok: true, isPlaying: false };
        }
        if (name === 'seek') {
          const duration = typeof player.getDuration === 'function' ? player.getDuration() : 0;
          const time = clamp(Number(value) || 0, 0, duration || 0);
          player.seekTo(time, true);
          return { ok: true, currentTime: time };
        }
        if (name === 'seekBy') {
          const duration = typeof player.getDuration === 'function' ? player.getDuration() : 0;
          const current = typeof player.getCurrentTime === 'function' ? player.getCurrentTime() : 0;
          const time = clamp(current + (Number(value) || 0), 0, duration || 0);
          player.seekTo(time, true);
          return { ok: true, currentTime: time };
        }
        if (name === 'next' || name === 'prev') {
          const queueState = readQueue();
          if (queueState.queue && queueState.index >= 0) {
            const target = name === 'next' ? queueState.index + 1 : queueState.index - 1;
            if (target >= 0 && target < queueState.items.length) {
              try {
                queueState.queue.selectQueueItem(queueState.items[target]);
                return { ok: true };
              } catch (err) {
                // Fall back to the player methods below.
              }
            }
          }
          if (name === 'next') {
            if (typeof player.nextVideo === 'function') player.nextVideo();
          } else if (typeof player.seekTo === 'function') {
            player.seekTo(0, true);
          }
          return { ok: true };
        }
        if (name === 'volume') {
          const current = typeof player.getVolume === 'function' ? player.getVolume() : 100;
          const next = clamp(current + (Number(value) || 0), 0, 100);
          player.setVolume(next);
          if (next > 0 && typeof player.isMuted === 'function' && player.isMuted()) {
            if (typeof player.unMute === 'function') player.unMute();
          }
          return { ok: true, volume: next, muted: false };
        }
        if (name === 'mute') {
          const wasMuted = typeof player.isMuted === 'function' ? player.isMuted() : false;
          if (wasMuted) {
            if (typeof player.unMute === 'function') player.unMute();
          } else if (typeof player.mute === 'function') {
            player.mute();
          }
          return {
            ok: true,
            muted: !wasMuted,
            volume: typeof player.getVolume === 'function' ? player.getVolume() : 100
          };
        }
      } catch (err) {
        return { ok: false };
      }
      return { ok: false };
    }

    function retry() {
      startedAt = performance.now();
      emit();
    }

    return {
      subscribe,
      command,
      retry,
      getSnapshot: readSnapshot,
      setBackgroundMode
    };
  }

  // ---------- boot ----------

  window.__YTV = { mount: mountOverlay };

  if (!IS_MUSIC) return;

  function boot() {
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', boot, { once: true });
      return;
    }
    if (window.__YTV_MOUNTED) return;
    window.__YTV_MOUNTED = true;
    mountOverlay(createYtmAdapter(), { trigger: true, fullscreen: true });
  }

  // The style constants are declared after this IIFE, so wait one task.
  setTimeout(boot, 0);
})();

// ---------- styles ----------

const OVERLAY_CSS = `
[hidden] { display: none !important; }
.root, .root *, .root *::before, .root *::after { box-sizing: border-box; }

.root {
  position: absolute;
  inset: 0;
  overflow: hidden;
  overscroll-behavior: contain;
  background: #07080a;
  color: #f5f6f8;
  font-family: "Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, sans-serif;
  font-synthesis: none;
  color-scheme: dark;
  --text: #f5f6f8;
  --muted: #a6acb8;
  --accent: #8b93a7;
  --art-scale: 1;
  --bottom-offset: 0px;
  --pad-x: clamp(24px, 5vw, 96px);
  --pad-bottom: calc(clamp(32px, 5vh, 60px) + var(--bottom-offset));
  --now-bottom: calc(var(--pad-bottom) + 72px);
  cursor: default;
  user-select: none;
}
.root[data-cursor="hidden"],
.root[data-cursor="hidden"] * { cursor: none !important; }

.bg {
  position: absolute;
  inset: -8%;
  overflow: hidden;
  pointer-events: none;
}
.bg-art {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: blur(72px) saturate(1.25) brightness(.5);
  transform: scale(1.18);
  opacity: .62;
}
.bg-wash {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 22% 68%, color-mix(in srgb, var(--accent) 34%, transparent) 0%, transparent 52%),
    linear-gradient(180deg, rgba(7,8,10,.55) 0%, transparent 22%),
    linear-gradient(0deg, #07080a 0%, rgba(7,8,10,.86) 22%, rgba(7,8,10,.45) 40%, transparent 62%),
    linear-gradient(90deg, rgba(7,8,10,.20) 0%, transparent 45%, rgba(7,8,10,.40) 100%);
}

.bg-fx {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  opacity: 0;
  transition: opacity .5s ease;
  contain: layout paint;
}
.root[data-bg-anim="off"] .bg-fx { display: none; }
.root:not([data-bg-anim="off"]) .bg-fx { opacity: 1; }
.bg-fx .fx {
  position: absolute;
  display: block;
  width: 34vmax;
  height: 34vmax;
  border-radius: 50%;
  opacity: 0;
  pointer-events: none;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 78%, #7aa2ff) 0%, color-mix(in srgb, var(--accent) 38%, transparent) 42%, transparent 74%);
}
.root[data-bg-anim="aurora"] .fx,
.root[data-bg-anim="flow"] .fx-a,
.root[data-bg-anim="pulse"] .fx-a { will-change: transform, opacity; }
.bg-fx .fx-a { left: 4%; top: -10%; }
.bg-fx .fx-b {
  width: 30vmax;
  height: 30vmax;
  right: 4%;
  top: 20%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 62%, #48d1c0) 0%, color-mix(in srgb, var(--accent) 30%, transparent) 44%, transparent 74%);
}
.bg-fx .fx-c {
  width: 32vmax;
  height: 32vmax;
  left: 34%;
  bottom: -16%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 62%, #ff8fc7) 0%, color-mix(in srgb, var(--accent) 30%, transparent) 44%, transparent 74%);
}
.root[data-bg-anim="flow"] .fx-a {
  width: 64vmax;
  height: 26vmax;
  left: 18%;
  top: 32%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 62%, #7aa2ff) 0%, color-mix(in srgb, var(--accent) 32%, transparent) 46%, transparent 76%);
}
.root[data-bg-anim="flow"] .fx-b,
.root[data-bg-anim="flow"] .fx-c { display: none; }
.root[data-bg-anim="pulse"] .fx-a {
  width: 72vmax;
  height: 72vmax;
  left: 50%;
  top: 50%;
  margin: -36vmax 0 0 -36vmax;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 58%, transparent) 0%, color-mix(in srgb, var(--accent) 26%, transparent) 46%, transparent 72%);
}
.root[data-bg-anim="pulse"] .fx-b,
.root[data-bg-anim="pulse"] .fx-c { display: none; }

.now {
  position: absolute;
  left: var(--pad-x);
  bottom: var(--now-bottom);
  z-index: 2;
  display: flex;
  align-items: flex-end;
  gap: clamp(16px, 2.2vw, 30px);
  min-width: 0;
}
.root[data-layout="center"] .now {
  left: 50%;
  right: auto;
  bottom: calc(var(--now-bottom) + 4px);
  transform: translateX(-50%);
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: clamp(12px, 2vh, 24px);
  width: min(88vw, 1040px);
}
.root[data-layout="center"] .art-wrap {
  width: calc(min(30vh, 26vw) * var(--art-scale));
}
.root[data-layout="center"] .info {
  width: min(78vw, 960px);
}
.root[data-layout="center"] .next-card {
  top: clamp(58px, 8vh, 92px);
  bottom: auto;
  right: var(--pad-x);
}
.root[data-layout="right"] .now {
  left: auto;
  right: var(--pad-x);
  flex-direction: row-reverse;
}
.root[data-layout="right"] .info { text-align: right; }
.root[data-layout="right"] .next-card {
  left: var(--pad-x);
  right: auto;
}
.art-wrap {
  width: calc(min(36vh, 30vw) * var(--art-scale));
  aspect-ratio: 1;
  flex: 0 0 auto;
  border-radius: 16px;
  overflow: hidden;
  background:
    radial-gradient(circle at 30% 25%, color-mix(in srgb, var(--accent) 24%, transparent), transparent 60%),
    #11141a;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.06), 0 30px 70px rgba(0,0,0,.55);
}
.art {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.info {
  width: min(420px, 30vw);
  flex: 0 0 auto;
  min-width: 0;
}
.title {
  margin: 0;
  font-size: clamp(2rem, 3.4vw, 4.6rem);
  font-weight: 600;
  line-height: 1.17;
  letter-spacing: -.03em;
  text-wrap: balance;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  padding-bottom: .08em;
  margin-bottom: -.04em;
}
.artist {
  margin: 6px 0 0;
  font-size: clamp(1.1rem, 1.5vw, 2rem);
  font-weight: 400;
  line-height: 1.35;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding-bottom: .08em;
}
@keyframes ytv-track-in {
  from { opacity: .35; }
  to { opacity: 1; }
}
.info.track-change {
  animation: ytv-track-in .28s ease-out;
}
@keyframes ytv-art-in {
  from { opacity: .45; }
  to { opacity: 1; }
}
.art.art-in {
  animation: ytv-art-in .35s ease-out;
}

.transport {
  position: absolute;
  right: var(--pad-x);
  top: 50%;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(10px, 1.6vh, 18px);
  transform: translateY(-50%);
  transition: opacity .2s ease, visibility .2s ease;
}
.root[data-layout="right"][data-transport="auto"] .transport { left: var(--pad-x); right: auto; }
.root[data-transport="left"] .transport { left: var(--pad-x); right: auto; }
.root[data-transport="right"] .transport { right: var(--pad-x); left: auto; }
.btn {
  appearance: none;
  border: 0;
  margin: 0;
  padding: 0;
  font: inherit;
  color: inherit;
  background: transparent;
  cursor: pointer;
}
.btn:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}
.transport-btn {
  width: clamp(38px, 3.2vw, 52px);
  height: clamp(38px, 3.2vw, 52px);
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--text);
  background: rgba(7,8,10,.35);
  transition: background-color .18s ease, transform .18s ease;
}
.transport-btn svg { width: 46%; height: 46%; }
.transport-btn:hover { background: rgba(7,8,10,.55); }
.transport-btn:active { transform: scale(.96); }
.transport-btn.primary {
  width: clamp(52px, 4.6vw, 76px);
  height: clamp(52px, 4.6vw, 76px);
  background: var(--text);
  color: #07080a;
  box-shadow: 0 14px 34px rgba(0,0,0,.35);
}
.transport-btn.primary svg { width: 38%; height: 38%; }
.transport-btn.primary:hover { background: #fff; transform: scale(1.03); }
.transport-btn.primary:active { transform: scale(.99); }

.topbar {
  position: absolute;
  top: clamp(14px, 2vh, 26px);
  right: clamp(16px, 2.2vw, 32px);
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: opacity .2s ease, visibility .2s ease;
}
.root[data-settings="open"] .topbar {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}
.close-btn[aria-expanded="true"] {
  color: var(--text);
  background: rgba(7,8,10,.72);
  opacity: 1;
}
.close-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--muted);
  background: rgba(7,8,10,.42);
  opacity: .78;
  transition: background-color .18s ease, color .18s ease, opacity .18s ease;
}
.close-btn:hover {
  color: var(--text);
  background: rgba(7,8,10,.72);
  opacity: 1;
}
.close-btn:active { transform: scale(.96); }
.close-btn svg { width: 16px; height: 16px; }
.close-btn:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}

.settings-scrim {
  position: absolute;
  inset: 0;
  z-index: 8;
  background: rgba(3,4,6,.42);
}
.settings-panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 9;
  width: min(360px, 92vw);
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: clamp(18px, 2.4vh, 26px) 20px calc(20px + env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  background: rgba(12,14,19,.985);
  backdrop-filter: blur(18px);
  border-left: 1px solid rgba(255,255,255,.09);
  box-shadow: -24px 0 70px rgba(0,0,0,.5);
  color: var(--text);
  transform: translateX(100%);
  visibility: hidden;
  transition: transform .26s ease, visibility .26s ease;
}
.root[data-settings="open"] .settings-panel {
  transform: none;
  visibility: visible;
}
.settings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.settings-title {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 600;
  letter-spacing: -.01em;
}
.settings-close {
  width: 30px;
  height: 30px;
}
.settings-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.settings-label {
  margin: 0;
  font-size: .78rem;
  font-weight: 600;
  letter-spacing: .06em;
  text-transform: uppercase;
  color: var(--muted);
}
.settings-label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.settings-value {
  font-size: .85rem;
  font-variant-numeric: tabular-nums;
  color: var(--text);
}
.segmented {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.seg-btn {
  appearance: none;
  flex: 1 1 auto;
  min-height: 34px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid rgba(255,255,255,.12);
  background: rgba(255,255,255,.04);
  color: var(--muted);
  font: inherit;
  font-size: .86rem;
  cursor: pointer;
  transition: background-color .15s ease, border-color .15s ease, color .15s ease;
}
.seg-btn:hover { background: rgba(255,255,255,.09); color: var(--text); }
.seg-btn[aria-pressed="true"] {
  background: var(--text);
  border-color: var(--text);
  color: #07080a;
  font-weight: 600;
}
.seg-btn:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
.settings-range {
  width: 100%;
  margin: 2px 0 0;
  accent-color: var(--text);
  cursor: pointer;
}
.settings-hint {
  margin: 0;
  font-size: .78rem;
  line-height: 1.45;
  color: var(--muted);
}
.settings-reset {
  appearance: none;
  margin-top: auto;
  min-height: 38px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,.14);
  background: rgba(255,255,255,.05);
  color: var(--text);
  font: inherit;
  font-size: .88rem;
  cursor: pointer;
}
.settings-reset:hover { background: rgba(255,255,255,.1); }
.settings-reset:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}

.bottom {
  position: absolute;
  left: var(--pad-x);
  right: var(--pad-x);
  bottom: var(--pad-bottom);
  z-index: 3;
}
.progress-row {
  display: grid;
  grid-template-columns: minmax(3.5ch, max-content) minmax(0, 1fr) minmax(3.5ch, max-content);
  align-items: center;
  gap: clamp(12px, 1.6vw, 24px);
}
.time {
  font-size: clamp(.85rem, 1vw, 1.4rem);
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.time.current { text-align: right; }
.time.total { text-align: left; }
.seek-wrap {
  position: relative;
  min-width: 0;
  display: flex;
  align-items: center;
  --progress: 0%;
}
.seek {
  appearance: none;
  -webkit-appearance: none;
  width: 100%;
  height: 32px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}
.seek::-moz-range-track {
  height: 3px;
  background: transparent;
  border: 0;
}
.seek::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  box-shadow: none;
}
.seek::-webkit-slider-runnable-track {
  height: 3px;
  background: transparent;
}
.seek::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: transparent;
  box-shadow: none;
}
.seek:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 4px;
}
.seek-track {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(50% + 2px);
  height: 6px;
  border-radius: 3px;
  background: rgba(255,255,255,.16);
  transform: translateY(-50%);
  overflow: hidden;
  pointer-events: none;
  transition: background-color .18s ease;
}
.seek-wrap:hover .seek-track,
.seek-wrap:focus-within .seek-track {
  background: rgba(255,255,255,.24);
}
.seek-track::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: var(--progress);
  background: var(--accent);
}
.next-card {
  position: absolute;
  right: var(--pad-x);
  bottom: var(--now-bottom);
  z-index: 3;
  width: min(400px, 28vw);
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(10,12,16,.86);
  border: 1px solid rgba(255,255,255,.10);
  box-shadow: 0 18px 44px rgba(0,0,0,.38);
  opacity: 0;
  transform: translateY(8px);
  transition: opacity .22s ease, transform .22s ease;
  pointer-events: none;
}
.next-card.is-visible {
  opacity: 1;
  transform: none;
}
.next-art-wrap {
  height: clamp(48px, 4vw, 62px);
  width: auto;
  aspect-ratio: 1;
  border-radius: 12px;
  overflow: hidden;
  background: #151820;
  flex: 0 0 auto;
}
.next-art {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.next-text { min-width: 0; }
.next-label {
  margin: 0 0 3px;
  font-size: clamp(.8rem, .85vw, 1.05rem);
  font-weight: 500;
  color: var(--muted);
}
.next-title {
  margin: 0;
  font-size: clamp(1.1rem, 1.35vw, 1.85rem);
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding-bottom: .06em;
}
.next-artist {
  margin: 2px 0 0;
  font-size: clamp(.9rem, .95vw, 1.25rem);
  line-height: 1.35;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding-bottom: .06em;
}

.state-layer {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  padding: clamp(72px, 10vh, 120px) var(--pad-x);
  text-align: center;
}
.state-inner {
  max-width: 560px;
  padding: clamp(24px, 4vh, 40px) clamp(24px, 4vw, 44px);
  border-radius: 18px;
  background: #0a0c10;
  border: 1px solid rgba(255,255,255,.08);
  box-shadow: 0 26px 70px rgba(0,0,0,.35);
}
.state-kicker {
  margin: 0 0 10px;
  font-size: .82rem;
  font-weight: 500;
  color: var(--muted);
}
.state-title {
  margin: 0;
  font-size: clamp(1.6rem, 2.4vw, 3.2rem);
  font-weight: 600;
  letter-spacing: -.02em;
}
.state-text {
  margin: 14px auto 0;
  max-width: 46ch;
  font-size: clamp(.92rem, 1.05vw, 1.3rem);
  line-height: 1.55;
  color: var(--muted);
}
.state-action {
  margin-top: 26px;
  height: 46px;
  padding: 0 22px;
  border: 0;
  border-radius: 10px;
  background: var(--text);
  color: #07080a;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.state-action:hover { background: #fff; }
.state-action:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}
.spinner {
  width: 26px;
  height: 26px;
  margin: 0 auto 18px;
  border-radius: 50%;
  border: 2px solid rgba(255,255,255,.18);
  border-top-color: var(--text);
  animation: ytv-spin .9s linear infinite;
}
@keyframes ytv-spin {
  to { transform: rotate(360deg); }
}

.volume-osd {
  position: absolute;
  top: clamp(16px, 2.4vh, 32px);
  left: 50%;
  z-index: 6;
  padding: 8px 14px;
  border-radius: 10px;
  background: rgba(10,12,16,.9);
  border: 1px solid rgba(255,255,255,.12);
  font-size: .9rem;
  font-variant-numeric: tabular-nums;
  opacity: 0;
  transform: translate(-50%, -6px);
  transition: opacity .18s ease, transform .18s ease;
  pointer-events: none;
}
.volume-osd.is-visible {
  opacity: 1;
  transform: translate(-50%, 0);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

.root[data-controls="hidden"] .transport,
.root[data-controls="hidden"] .topbar {
  opacity: 0;
  visibility: hidden;
}

.root:not([data-state="ok"]):not([data-state="live"]) .now,
.root:not([data-state="ok"]):not([data-state="live"]) .transport,
.root:not([data-state="ok"]):not([data-state="live"]) .bottom,
.root:not([data-state="ok"]):not([data-state="live"]) .next-card { display: none; }
.root[data-state="ok"] .state-layer,
.root[data-state="live"] .state-layer { display: none; }
.root[data-state="live"] .seek-wrap,
.root[data-state="live"] .time.total { display: none; }
.root[data-state="live"] .progress-row {
  grid-template-columns: 1fr;
  justify-items: center;
}
.root[data-state="live"] .time.current {
  text-align: center;
  color: var(--text);
}

@media (max-width: 780px), (max-aspect-ratio: 5/4) {
  .now {
    width: calc(100vw - 2 * var(--pad-x) - 70px);
    gap: 12px;
  }
  .art-wrap { width: calc(min(26vh, 34vw) * var(--art-scale)); }
  .info {
    width: auto;
    flex: 1;
  }
  .title {
    font-size: clamp(1.3rem, 4.4vw, 2.1rem);
    line-height: 1.17;
  }
  .root[data-layout="center"] .now {
    width: calc(100vw - 2 * var(--pad-x));
  }
  .root[data-layout="center"] .art-wrap {
    width: calc(min(30vh, 46vw) * var(--art-scale));
  }
  .root[data-layout="center"] .info { width: 100%; }
  .artist {
    font-size: clamp(.9rem, 2.8vw, 1.2rem);
    margin-top: 5px;
  }
  .next-card {
    top: clamp(58px, 8vh, 92px);
    bottom: auto;
    width: min(400px, calc(100vw - 2 * var(--pad-x)));
    transform: translateY(-8px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .root *, .root *::before, .root *::after {
    transition-duration: .01ms !important;
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
  }
  .next-card { transform: none; }
  .volume-osd { transform: translate(-50%, 0); }
  .info.track-change, .art.art-in { animation: none; }
  .transport-btn:hover, .transport-btn:active,
  .transport-btn.primary:hover, .transport-btn.primary:active { transform: none; }
  .root .bg-fx { opacity: 0 !important; transition: none; }
  .bg-fx .fx { animation: none !important; }
  .settings-panel { transition: none; }
  .settings-scrim { display: none; }
}
`;

const TRIGGER_CSS = `
.trigger {
  all: unset;
  box-sizing: border-box;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,.14);
  background: #14161b;
  color: #f5f6f8;
  box-shadow: 0 8px 22px rgba(0,0,0,.38);
  cursor: pointer;
  transition: background-color .16s ease, transform .16s ease, border-color .16s ease;
}
.trigger:hover {
  background: #1c1f26;
  border-color: rgba(255,255,255,.24);
  transform: translateY(-1px);
}
.trigger:active {
  transform: translateY(0) scale(.97);
}
.trigger:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
}
.trigger svg {
  width: 20px;
  height: 20px;
}
`;
