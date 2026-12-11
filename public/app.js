'use strict';
/* ===== 상수 / 기본값 ===== */
const PAGE_W = 1500, PAGE_H = 2121;
const LS_SETTINGS = 'naiComic.settings.v1';
const LS_PROJECT = 'naiComic.project.v1';
const MAX_AREA = 1048576;

const DEFAULT_SETTINGS = () => ({
  naiKey: '', naiModel: 'nai-diffusion-5-full', steps: 23, scale: 5, sampler: 'k_euler_ancestral',
  naiMode: 'proxy', cfgRescale: 0, seed: '', noiseSchedule: 'karras', reasoning: '',
  llmProvider: 'gemini',
  llm: {
    anthropic: { key: '', model: 'claude-sonnet-4-5' },
    openai: { key: '', model: 'gpt-4.1' },
    gemini: { key: '', model: 'gemini-3.8-flash' },
    openrouter: { key: '', model: 'openrouter/auto' },
    custom: { key: '', model: '', base: '' },
  },
  style: '',
  neg: '',
  chars: [],
  stylePresets: [],   // [{ name, positive, negative }]
  localFonts: [],     // 이 PC에 설치된 폰트 패밀리 이름 (이름만 저장)
  demo: false,
  delayMin: 2, delayMax: 10,
});

/* ===== 페이지 템플릿 (1500x2121, 바깥 여백 90, 간격 30) ===== */
function colsLayout(cols) {
  const X0 = 90, X1 = 1410, Y0 = 90, Y1 = 2031, G = 30;
  const totalW = (X1 - X0) - G * (cols.length - 1), sumW = cols.reduce((a, c) => a + c.w, 0);
  const boxes = []; let x = X0;
  cols.forEach((c, ci) => {
    const w = ci === cols.length - 1 ? X1 - x : Math.round(totalW * c.w / sumW);
    const totalH = (Y1 - Y0) - G * (c.rows.length - 1), sumH = c.rows.reduce((a, r) => a + r, 0);
    let y = Y0;
    c.rows.forEach((r, ri) => { const h = ri === c.rows.length - 1 ? Y1 - y : Math.round(totalH * r / sumH); boxes.push([x, y, x + w, y + h]); y += h + G; });
    x += w + G;
  });
  return boxes;
}
function rowsLayout(rows) {
  const X0 = 90, X1 = 1410, Y0 = 90, Y1 = 2031, G = 30;
  const totalH = (Y1 - Y0) - G * (rows.length - 1);
  const sumH = rows.reduce((a, r) => a + r.h, 0);
  const boxes = [];
  let y = Y0;
  rows.forEach((r, ri) => {
    const h = ri === rows.length - 1 ? Y1 - y : Math.round(totalH * r.h / sumH);
    const totalW = (X1 - X0) - G * (r.cols.length - 1);
    const sumW = r.cols.reduce((a, c) => a + c, 0);
    let x = X0;
    r.cols.forEach((c, ci) => {
      const w = ci === r.cols.length - 1 ? X1 - x : Math.round(totalW * c / sumW);
      boxes.push([x, y, x + w, y + h]);
      x += w + G;
    });
    y += h + G;
  });
  return boxes;
}
const TEMPLATES = {
  p6a: { name: '6컷 (와이드-2-2-와이드)', boxes: [[90,110,1410,560],[90,590,900,1110],[930,590,1410,1110],[90,1140,620,1560],[650,1140,1410,1560],[90,1590,1410,2030]] },
  p5a: { name: '5컷 (큰 컷 + 3 + 와이드)', boxes: [[90,110,1410,1000],[90,1030,560,1500],[590,1030,1000,1500],[1030,1030,1410,1500],[90,1530,1410,2030]] },
  p5b: { name: '5컷 (와이드-3-와이드 세트)', boxes: rowsLayout([{h:1,cols:[1]},{h:1.15,cols:[1,1,1]},{h:1,cols:[1]}]) },
  p4a: { name: '4컷 (와이드-2-와이드)', boxes: rowsLayout([{h:1,cols:[1]},{h:1.25,cols:[1,1]},{h:1,cols:[1]}]) },
  p4b: { name: '4컷 (2x2 격자)', boxes: rowsLayout([{h:1,cols:[1,1]},{h:1,cols:[1,1]}]) },
  s4:  { name: '4컷 (절반 페이지 스플래시 + 3)', boxes: rowsLayout([{h:2.4,cols:[1]},{h:1,cols:[1,1,1]}]) },
  p3a: { name: '3컷 (가로 3단)', boxes: rowsLayout([{h:1,cols:[1]},{h:1,cols:[1]},{h:1,cols:[1]}]) },
  p3b: { name: '3컷 (큰 컷 + 2)', boxes: rowsLayout([{h:1.6,cols:[1]},{h:1,cols:[1,1]}]) },
  p2a: { name: '2컷 (위아래)', boxes: rowsLayout([{h:1,cols:[1]},{h:1,cols:[1]}]) },
  p6b: { name: '6컷 (엇갈린 계단)', boxes: rowsLayout([{h:1,cols:[2,1]},{h:1.1,cols:[1,2]},{h:0.9,cols:[1,1]}]) },
  p5c: { name: '5컷 (2 + 큰 와이드 + 2)', boxes: rowsLayout([{h:0.8,cols:[1,1.4]},{h:1.4,cols:[1]},{h:0.8,cols:[1.4,1]}]) },
  p4c: { name: '4컷 (왼쪽 세로 큰 컷 + 오른쪽 3)', boxes: colsLayout([{w:1.25,rows:[1]},{w:1,rows:[1,1,1]}]) },
  p4d: { name: '4컷 (와이드 + 세로 3)', boxes: rowsLayout([{h:0.75,cols:[1]},{h:1.5,cols:[1,1,1]}]) },
  p3c: { name: '3컷 (왼쪽 세로 + 오른쪽 2)', boxes: colsLayout([{w:1,rows:[1]},{w:1,rows:[1,1.3]}]) },
  p2b: { name: '2컷 (좌우 세로)', boxes: colsLayout([{w:1,rows:[1]},{w:1,rows:[1]}]) },
  p1a: { name: '1컷 (전면 스플래시)', boxes: [[60,60,1440,2061]] },
};
const boxW = b => b[2] - b[0], boxH = b => b[3] - b[1];

/* ===== 웹툰 스트립 레이아웃 ===== */
const WT = { H: { s: 0.55, m: 0.8, l: 1.1, xl: 1.5 }, GAP: { tight: 40, normal: 120, long: 400 }, PAD: 120, MARGIN: 40, BORDER: 4 };
const isWT = pg => !!pg && pg.layout === 'webtoon';
const wtWidth = pg => clamp(Math.round(Number(pg && pg.width) || Number(project.webtoonW) || 800), 690, 1080);
function wtGeom(pg) {
  const W = wtWidth(pg), boxes = [], borders = [];
  let y = WT.PAD;
  pg.panels.forEach((p, i) => {
    const bd = p.border !== false, m = bd ? WT.MARGIN : 0;
    const h = Math.round(W * (WT.H[p.height] || WT.H.m));
    boxes.push([m, y, W - m, y + h]); borders.push(bd);
    y += h + (i < pg.panels.length - 1 ? (WT.GAP[p.gap_after] ?? WT.GAP.normal) : 0);
  });
  return { W, H: y + WT.PAD, boxes, borders };
}
function pageGeom(pg) {
  if (isWT(pg)) return wtGeom(pg);
  const t = TEMPLATES[pg.layout] || TEMPLATES.p6a;
  return { W: PAGE_W, H: PAGE_H, boxes: t.boxes, borders: t.boxes.map(() => true) };
}
function panelSize(pg, idx) {
  const boxes = pageGeom(pg).boxes;
  const b = boxes[idx] || boxes[0];
  const ar = boxW(b) / boxH(b);
  let w = Math.sqrt(MAX_AREA * ar), h = w / ar;
  w = Math.max(64, Math.round(w / 64) * 64);
  h = Math.max(64, Math.round(h / 64) * 64);
  while (w * h > MAX_AREA) { if (w / h >= ar) w -= 64; else h -= 64; }
  return { w, h };
}

/* ===== 유틸 ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const reducedMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

/* ===== 대화상자 (confirm/alert/prompt 대체) ===== */
const dlgQueue = []; let dlgOpen = false, dlgSeq = 0;
function uiDialog(kind, o) { return new Promise(res => { dlgQueue.push({ kind, o: o || {}, res }); dlgPump(); }); }
const uiConfirm = o => uiDialog('confirm', o);
const uiAlert = o => uiDialog('alert', o);
const uiPrompt = o => uiDialog('prompt', o);
function dlgPump() {
  if (dlgOpen || !dlgQueue.length) return;
  dlgOpen = true;
  const { kind, o, res } = dlgQueue.shift();
  const id = 'dlg' + (++dlgSeq), opener = document.activeElement;
  const back = document.createElement('div'); back.className = 'modal-back';
  back.innerHTML = `<div class="modal" role="${kind === 'confirm' && o.danger ? 'alertdialog' : kind === 'alert' ? 'alertdialog' : 'dialog'}" aria-modal="true" aria-labelledby="${id}-t" ${o.message ? `aria-describedby="${id}-m"` : ''}>
    <h2 id="${id}-t" class="modal-title"></h2>
    ${o.message ? `<p id="${id}-m" class="modal-msg"></p>` : ''}
    ${kind === 'prompt' ? `<label class="modal-field"><span></span><input type="text" autocomplete="off" spellcheck="false"></label>` : ''}
    <div class="modal-btns">${kind === 'alert' ? '' : '<button type="button" data-m="cancel"></button>'}<button type="button" data-m="ok" class="${o.danger ? 'danger' : 'primary'}"></button></div></div>`;
  const box = back.firstElementChild;
  back.querySelector('.modal-title').textContent = o.title || (kind === 'alert' ? '알림' : '확인');
  if (o.message) back.querySelector('.modal-msg').textContent = o.message;
  const input = back.querySelector('input');
  if (input) { back.querySelector('.modal-field span').textContent = o.label || ''; input.value = o.value || ''; }
  const okB = back.querySelector('[data-m=ok]'), cancelB = back.querySelector('[data-m=cancel]');
  okB.textContent = o.okText || '확인'; if (cancelB) cancelB.textContent = o.cancelText || '취소';
  document.body.appendChild(back); document.body.classList.add('modal-open');
  let closed = false;
  const close = val => {
    if (closed) return; closed = true;
    document.removeEventListener('keydown', onKey, true);
    document.body.classList.remove('modal-open');
    back.classList.add('closing');
    const done = () => { back.remove(); };
    if (reducedMotion()) done(); else setTimeout(done, 180);
    try { if (opener && opener.focus && document.contains(opener)) opener.focus(); } catch (e) { /* ignore */ }
    dlgOpen = false; res(val); dlgPump();
  };
  const result = ok => kind === 'confirm' ? ok : kind === 'prompt' ? (ok ? input.value : null) : undefined;
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(result(false)); return; }
    if (e.key === 'Enter' && !(e.target.tagName === 'BUTTON') ) { e.preventDefault(); e.stopPropagation(); close(result(true)); return; }
    if (e.key === 'Tab') {
      const f = Array.from(box.querySelectorAll('input,button')).filter(x => !x.disabled);
      const first = f[0], last = f[f.length - 1];
      if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  document.addEventListener('keydown', onKey, true);
  okB.addEventListener('click', () => close(result(true)));
  if (cancelB) cancelB.addEventListener('click', () => close(result(false)));
  back.addEventListener('pointerdown', e => { if (e.target === back && !(kind === 'confirm' && o.danger)) close(result(false)); });
  requestAnimationFrame(() => {
    if (input) { input.focus(); input.select(); }
    else if (kind === 'confirm' && o.danger && cancelB) cancelB.focus();
    else okB.focus();
  });
}

/* ===== 상태 ===== */
let settings = loadSettings();
let project = loadProject();
const imgCache = new Map();   // panelId -> {img, url, seed}
let sel = null;               // {pi, id}
let running = false, abortFlag = false;
const genState = new Map();   // panelId -> "run" | "fail"

function validDelay(a, b) { a = Number(a); b = Number(b); return Number.isFinite(a) && Number.isFinite(b) && a >= 1 && b >= a && b <= 120; }
function loadSettings() {
  const d = DEFAULT_SETTINGS();
  try {
    const s = JSON.parse(localStorage.getItem(LS_SETTINGS) || 'null');
    if (s) {
      const m = Object.assign(d, s);
      m.llm = Object.assign(d.llm, s.llm || {});
      Object.keys(d.llm).forEach(k => { m.llm[k] = Object.assign(DEFAULT_SETTINGS().llm[k], (s.llm || {})[k] || {}); });
      if (!Array.isArray(m.chars)) m.chars = [];
      if (!Array.isArray(m.stylePresets)) m.stylePresets = [];
      if (!Array.isArray(m.localFonts)) m.localFonts = [];
      if (!validDelay(m.delayMin, m.delayMax)) { m.delayMin = 2; m.delayMax = 10; }
      return m;
    }
  } catch (e) { /* ignore */ }
  return d;
}
const saveSettings = () => { try { localStorage.setItem(LS_SETTINGS, JSON.stringify(settings)); } catch (e) { console.warn(e); } try { scheduleAutoSync(); } catch (e) { /* not ready */ } try { updateStatusSoon(); } catch (e) { /* not ready */ } };

function newProject() {
  return { id: uid(), format: 'page', script: '', pageCount: 2, webtoonW: 800, panelCount: 12, sliceH: 1280, range: '', extra: '', folder: '', sfxFont: '', pages: [] };
}
function normProject(p) {
  const d = newProject();
  Object.keys(d).forEach(k => { if (p[k] === undefined) p[k] = d[k]; });
  if (p.pages.length) p.format = isWT(p.pages[0]) ? 'webtoon' : 'page';   // format 없는 옛 프로젝트 = 페이지 만화
  if (p.format !== 'webtoon') p.format = 'page';
  
  return p;
}
function loadProject() {
  try { const p = JSON.parse(localStorage.getItem(LS_PROJECT) || 'null'); if (p && Array.isArray(p.pages)) return normProject(p); } catch (e) { /* ignore */ }
  return newProject();
}
const saveProjectNow = () => { try { localStorage.setItem(LS_PROJECT, JSON.stringify(project)); } catch (e) { console.warn(e); } };
const saveProject = debounce(saveProjectNow, 300);

/* ===== IndexedDB ===== */
let dbp = null;
function idb() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open('nai-comic', 2);
    r.onupgradeneeded = () => {
      const db = r.result;   // 없는 저장소만 만든다 (기존 images는 그대로)
      if (!db.objectStoreNames.contains('images')) db.createObjectStore('images');
      if (!db.objectStoreNames.contains('fonts')) db.createObjectStore('fonts');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function idbOp(mode, fn, store = 'images') {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => res(req && req.result);
    tx.onerror = () => rej(tx.error);
  });
}
const idbPut = (k, v) => idbOp('readwrite', s => s.put(v, k));
const idbGet = k => idbOp('readonly', s => s.get(k));
const idbDel = k => idbOp('readwrite', s => s.delete(k));
async function idbClearAll() { await idbOp('readwrite', s => s.clear()); return idbOp('readwrite', s => s.clear(), 'fonts'); }
const fontPut = (k, v) => idbOp('readwrite', s => s.put(v, k), 'fonts');
const fontGetAll = () => idbOp('readonly', s => s.getAll(), 'fonts');
const fontDel = k => idbOp('readwrite', s => s.delete(k), 'fonts');
const imgKey = pid => project.id + ':' + pid;

async function setPanelImage(panel, blob, seed) {
  const old = imgCache.get(panel.id);
  if (old) URL.revokeObjectURL(old.url);
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  await img.decode();
  imgCache.set(panel.id, { img, url, seed });
  panel.seed = seed;
}
async function loadStoredImages() {
  for (const pg of project.pages) for (const p of pg.panels) {
    try {
      const rec = await idbGet(imgKey(p.id));
      if (rec && rec.blob) await setPanelImage(p, rec.blob, rec.seed);
    } catch (e) { console.warn(e); }
  }
}
async function clearProjectImages() {
  for (const pg of project.pages) for (const p of pg.panels) { try { await idbDel(imgKey(p.id)); } catch (e) { /* ignore */ } }
  imgCache.forEach(v => URL.revokeObjectURL(v.url));
  imgCache.clear();
}

/* ===== 폰트 ===== */
const fontLoaded = new Set();
async function ensureFonts(text) {
  const chars = Array.from(new Set(Array.from(text || ''))).filter(c => !fontLoaded.has(c)).join('');
  if (!chars) return false;
  Array.from(chars).forEach(c => fontLoaded.add(c));
  try {
    await Promise.all([document.fonts.load('400 32px "Noto Sans KR"', chars), document.fonts.load('900 80px "Noto Sans KR"', chars)]);
  } catch (e) { /* offline fallback */ }
  return true;
}
/* 효과음/말풍선/캡션용 선택 폰트 (모두 상업적 이용 가능, jsDelivr 로드, 고르면 그때 로드) */
const FP = n => `https://cdn.jsdelivr.net/npm/@fontsource/${n}/index.css`;
const CAFE = n => `https://cdn.jsdelivr.net/gh/fonts-archive/${n}/${n}.css`;
const OV_FONTS = {
  blackhan: { family: 'Black Han Sans', label: '블랙한산스', css: FP('black-han-sans'), w: 400 },
  dohyeon: { family: 'Do Hyeon', label: '도현', css: FP('do-hyeon'), w: 400 },
  jua: { family: 'Jua', label: '주아', css: FP('jua'), w: 400 },
  dokdo: { family: 'Dokdo', label: '독도', css: FP('dokdo'), w: 400 },
  eastsea: { family: 'East Sea Dokdo', label: '동해독도', css: FP('east-sea-dokdo'), w: 400 },
  gugi: { family: 'Gugi', label: '구기', css: FP('gugi'), w: 400 },
  yeonsung: { family: 'Yeon Sung', label: '연성', css: FP('yeon-sung'), w: 400 },
  ssurround: { family: 'Cafe24 Ssurround', label: '카페24 쑥쑥', css: CAFE('Cafe24Ssurround'), w: 400 },
  dangdang: { family: 'Cafe24 Dangdanghae', label: '카페24 당당해', css: CAFE('Cafe24Dangdanghae'), w: 400 },
};
/* 내 폰트: 'local:이름' = 이 PC에 설치된 폰트, 'up:이름' = 올린 파일(IndexedDB) */
let upFonts = [];   // [{ name, size }]
function fontDef(id) {
  if (OV_FONTS[id]) return OV_FONTS[id];
  if (typeof id === 'string' && id.startsWith('local:')) { const n = id.slice(6); return { family: n, label: n + ' (내 PC)', css: null, w: 400 }; }
  if (typeof id === 'string' && id.startsWith('up:')) { const n = id.slice(3); return { family: n, label: n + ' (올린 파일)', css: null, w: 400 }; }
  return null;
}
function customFontIds() {
  return [...(settings.localFonts || []).map(n => 'local:' + n), ...upFonts.map(f => 'up:' + f.name)];
}
const fontCss = new Map();      // id -> Promise<boolean>
function loadFontCss(id) {
  const f = OV_FONTS[id]; if (!f || !f.css) return Promise.resolve(false);
  if (!fontCss.has(id)) fontCss.set(id, new Promise(res => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = f.css;
    l.onload = () => res(true); l.onerror = () => res(false);
    document.head.appendChild(l);
    setTimeout(() => res(false), 8000);
  }));
  return fontCss.get(id);
}
const ovFontChars = {};         // id -> Set(이미 로드 요청한 글자)
async function ensureOvFonts(ovs, extra) {
  let changed = false;
  const need = {};
  (ovs || []).forEach(o => { if (fontDef(o.font)) need[o.font] = (need[o.font] || '') + (o.text || ''); });
  if (fontDef(extra)) need[extra] = (need[extra] || '') + '가나다';
  for (const id of Object.keys(need)) {
    const set = ovFontChars[id] || (ovFontChars[id] = new Set());
    const chars = Array.from(new Set(Array.from(need[id]))).filter(c => !set.has(c)).join('');
    if (!chars) continue;
    Array.from(chars).forEach(c => set.add(c));
    const f = fontDef(id);
    await loadFontCss(id);
    try { await document.fonts.load(`${f.w} 64px "${f.family}"`, chars); } catch (e) { /* fallback font */ }
    changed = true;
  }
  return changed;
}
/* 폰트 선택창 미리보기용: 선택창을 처음 열 때 모든 폰트 CSS를 불러온다 */
function loadAllFontCss() { Object.keys(OV_FONTS).forEach(loadFontCss); }
const fontOptionsHtml = (cur, defLabel) => `<option value="">${defLabel}</option>` +
  [...Object.keys(OV_FONTS), ...customFontIds()].map(id => { const f = fontDef(id);
    return `<option value="${esc(id)}" style="font-family:'${esc(f.family)}','Noto Sans KR',sans-serif" ${id === cur ? 'selected' : ''}>${esc(f.label)}</option>`; }).join('');
function ovFontStr(ov, defW, size) {
  const f = fontDef(ov.font);
  return f ? `${f.w} ${Math.round(size)}px "${f.family}", "Noto Sans KR", "Malgun Gothic", sans-serif` : fontStr(defW, size);
}
const sfxStrokeW = ov => clamp(Number.isFinite(Number(ov.strokeW)) && ov.strokeW !== undefined && ov.strokeW !== null ? Number(ov.strokeW) : Math.max(6, (ov.size || 80) * 0.11), 0, 16);

const FONT = w => `${w} SIZEpx "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
const fontStr = (w, size) => FONT(w).replace('SIZE', Math.round(size));

/* ===== 오버레이 레이아웃 계산 ===== */
const meas = document.createElement('canvas').getContext('2d');
function wrapText(text, font, maxW) {
  meas.font = font;
  const out = [];
  String(text).split('\n').forEach(para => {
    let cur = '';
    for (const ch of Array.from(para)) {
      if (cur && meas.measureText(cur + ch).width > maxW) { out.push(cur); cur = ch.trim() === '' ? '' : ch; } else cur += ch;
    }
    out.push(cur);
  });
  return out;
}
/* 말풍선: 줄 길이를 고르게 나눠 너무 납작하거나 길쭉하지 않게 한다 */
const BUBBLE_STYLES = { normal: '보통', shout: '외침', thought: '생각', whisper: '속삭임', box: '사각(독백)', radio: '전화·무전', wobbly: '떨림', dark: '속마음(검정)', none: '글자만' };
const CAPTION_STYLES = { box: '기본 상자', dark: '검은 띠', soft: '반투명', paper: '메모지', label: '둥근 라벨', place: '장소 자막', plain: '글자만(검정)', white: '글자만(흰색)' };
/* 띄어쓰기 단위로 줄을 나눈다. 한 단어가 너무 길 때만 글자 단위로 자른다 */
function wordWrap(words, maxW) {
  const out = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (!cur || meas.measureText(t).width <= maxW) { cur = t; continue; }
    out.push(cur); cur = w;
  }
  if (cur) out.push(cur);
  return out;
}
/* 단어들을 k줄 이하로, 줄 길이가 가장 고르게 나눈다 */
function balanceWords(words, k) {
  const full = meas.measureText(words.join(' ')).width;
  if (k <= 1 || words.length <= 1) return [words.join(' ')];
  const widest = Math.max(...words.map(w => meas.measureText(w).width));
  let lo = Math.max(widest, full / k), hi = full;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; wordWrap(words, mid).length <= k ? hi = mid : lo = mid; }
  return wordWrap(words, hi + 0.5);
}
function balancedLines(text, font, fs) {
  const raw = String(text || '').trim();
  meas.font = font;
  if (raw.includes('\n')) return raw.split('\n').flatMap(p => balancedLines(p, font, fs));
  const words = raw.split(/\s+/).filter(Boolean);
  const full = meas.measureText(raw).width;
  // 문장이 둘 이상이면 문장 끝에서 먼저 끊는다 (한 문장이 두 줄에 걸치지 않게)
  const sents = raw.split(/(?<=[.!?…~])\s+/).filter(Boolean);
  // 목표 줄 수: 글자 덩어리가 대략 가로:세로 2.4:1 정도의 타원에 들어가게
  let n = Math.max(1, Math.round(Math.sqrt(full / (fs * 2.4))));
  if (words.length <= 1) return n <= 1 ? [raw] : wrapText(raw, font, Math.max(fs * 3, full / n * 1.05));
  n = Math.min(n, words.length);
  if (n <= 1) return [raw];
  // n줄 이하로 들어가는 가장 좁은 폭을 찾는다 (줄 길이를 고르게)
  const widest = Math.max(...words.map(w => meas.measureText(w).width));
  let lo = Math.max(widest, full / n), hi = full;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; wordWrap(words, mid).length <= n ? hi = mid : lo = mid; }
  let lines = wordWrap(words, hi + 0.5);
  if (sents.length > 1 && n > 1) {
    // 문장 끝에서 줄을 바꾸고, 같은 폭(조금 넉넉히) 안에서 다시 나눈다
    const W = Math.max(hi, fs * 8.5, ...sents.map(t => Math.min(meas.measureText(t).width, hi * 1.25)));
    lines = sents.flatMap(t => { const ws = t.split(/\s+/); return balanceWords(ws, Math.ceil(meas.measureText(t).width / (W * 1.08))); });
    return lines;
  }
  // 마지막 줄에 짧은 단어 하나만 남으면 앞줄과 다시 나눈다
  if (lines.length >= 2) {
    const last = lines[lines.length - 1];
    if (!last.includes(' ') && meas.measureText(last).width < hi * 0.3) {
      const merged = lines.slice(-2).join(' ').split(' ');
      if (merged.length >= 3) { const k = Math.ceil(merged.length / 2); lines.splice(-2, 2, merged.slice(0, k).join(' '), merged.slice(k).join(' ')); }
    }
  }
  // 문장부호로 시작하는 줄은 앞줄에 붙인다
  for (let i = lines.length - 1; i > 0; i--) if (/^[.,!?…~)」』\]]/.test(lines[i])) { lines[i - 1] += lines[i]; lines.splice(i, 1); }
  return lines;
}
function bubbleLayout(ov) {
  const fs = ov.size || 32, lh = fs * 1.32, st = ov.style || 'normal';
  const font = ovFontStr(ov, st === 'shout' ? 900 : 400, fs);
  const lines = balancedLines(ov.text, font, fs);
  meas.font = font;
  const tw = Math.max(fs, ...lines.map(l => meas.measureText(l).width));
  const th = lines.length * lh;
  let a, b;
  if (st === 'box' || st === 'radio') { a = tw / 2 + fs * 0.85; b = th / 2 + fs * 0.6; }
  else if (st === 'none') { a = tw / 2 + 6; b = th / 2 + 4; }
  else {
    const k = st === 'shout' ? 1.34 : st === 'thought' ? 1.3 : 1.2;
    a = (tw / 2 + fs * 0.55) * k; b = (th / 2 + fs * 0.45) * (k + 0.06);
    a = Math.max(a, b * 1.15);            // 세로로 길쭉한 원은 피한다
  }
  // 세부 설정의 가로 폭·세로 높이 (글자가 넘치지 않게 최소는 글자 크기)
  const sx = clamp(Number(ov.sx) || 1, 0.6, 2.5), sy = clamp(Number(ov.sy) || 1, 0.6, 2.5);
  if (st !== 'none') { a = Math.max(a * sx, tw / 2 + fs * 0.3); b = Math.max(b * sy, th / 2 + fs * 0.2); }
  return { lines, fs, lh, font, bw: a * 2, bh: b * 2, a, b, th, tw };
}
function sfxLayout(ov) {
  const fs = ov.size || 80, font = ovFontStr(ov, 900, fs);
  const lines = String(ov.text).split('\n');
  meas.font = font;
  const tw = Math.max(10, ...lines.map(l => meas.measureText(l).width));
  return { lines, fs, font, lh: fs * 1.15, w: tw + fs * 0.2, h: lines.length * fs * 1.15 };
}
function capLayout(ov) {
  const fs = ov.size || 26, st = ov.style || 'box';
  const font = ovFontStr(ov, st === 'place' ? 900 : 400, st === 'place' ? fs * 1.15 : fs);
  const lines = wrapText(ov.text, font, fs * 16);
  meas.font = font;
  const tw = Math.max(10, ...lines.map(l => meas.measureText(l).width));
  const lh = fs * (st === 'place' ? 1.5 : 1.38);
  const px = st === 'plain' || st === 'white' ? 4 : st === 'label' ? fs * 0.9 : st === 'place' ? fs * 0.9 : fs * 0.65, py = st === 'plain' || st === 'white' ? 4 : st === 'place' ? fs * 0.7 : fs * 0.42;
  return { lines, fs, font, lh, px, py, w: tw + px * 2, h: lines.length * lh + py * 2 + (st === 'place' ? fs * 0.5 : 0) };
}

function overlayBBox(ov) {
  if (ov.type === 'bubble') {
    const L = bubbleLayout(ov), a = L.bw / 2, b = L.bh / 2;
    return [Math.min(ov.x - a, ov.tx), Math.min(ov.y - b, ov.ty), Math.max(ov.x + a, ov.tx), Math.max(ov.y + b, ov.ty)];
  }
  if (ov.type === 'sfx') {
    const L = sfxLayout(ov), r = (ov.rot || 0) * Math.PI / 180;
    const hx = Math.abs(L.w / 2 * Math.cos(r)) + Math.abs(L.h / 2 * Math.sin(r)), hy = Math.abs(L.w / 2 * Math.sin(r)) + Math.abs(L.h / 2 * Math.cos(r));
    return [ov.x - hx, ov.y - hy, ov.x + hx, ov.y + hy];
  }
  const L = capLayout(ov);
  return [ov.x, ov.y, ov.x + L.w, ov.y + L.h];
}

/* ===== 오버레이 생성 / 동기화 ===== */
function panelBox(pg, i) { return pageGeom(pg).boxes[i]; }

/* 한 컷의 말풍선을 한꺼번에 배치한다.
   - 화자 위치(char_pos)나 등장 순서로 왼쪽/오른쪽을 정하고, 읽는 순서대로 위에서 아래로 계단식으로 놓는다
   - 컷 안에 다 들어갈 때까지 글자 크기를 줄인다
   - 꼬리는 화자 쪽 아래를 가리키되 컷 밖으로 나가지 않게 */
function layoutPanelBubbles(pg, qi, panel, hasCap) {
  const b = panelBox(pg, qi); if (!b) return {};
  const items = panel.dialogue.map((d, di) => ({ d, di })).filter(o => o.d.text && o.d.text.trim());
  if (!items.length) return {};
  const m = Math.max(16, Math.min(boxW(b), boxH(b)) * 0.035);
  const x0 = b[0] + m, x1 = b[2] - m, y0 = b[1] + m + (hasCap ? 56 : 0), y1 = b[3] - m;
  const pw = x1 - x0, ph = y1 - y0;
  // 화자 → 좌우
  const sideOf = {}; let order = 0;
  const posMap = panel.char_pos || {};
  items.forEach(({ d }) => {
    const sp = d.speaker || '';
    if (sideOf[sp] !== undefined) return;
    const cp = String(posMap[sp] || '').toLowerCase();
    sideOf[sp] = cp.includes('left') ? 0 : cp.includes('right') ? 1 : cp.includes('center') ? 0.5 : (order % 2);
    order++;
  });
  const speakers = Object.keys(sideOf);
  if (speakers.length === 1 && !posMap[speakers[0]]) sideOf[speakers[0]] = 0.25;
  let Ls, step, sz;
  for (sz of [32, 30, 28, 26, 24, 22, 20]) {
    Ls = items.map(({ d }) => {
      const st = d.style || 'normal', L = bubbleLayout({ text: d.text, size: sz, style: st });
      const k = st === 'shout' ? 1.28 : st === 'thought' ? 1.12 : st === 'wobbly' ? 1.05 : 1;   // 가시·구름이 나가는 만큼
      return Object.assign({}, L, { bw: L.bw * k + 6, bh: L.bh * k + 6, ry: L.b * k });
    });
    if (Ls.some(L => L.bw > pw * 0.98)) continue;
    const tail = Math.min(70, ph * 0.12);
    const need = Ls.reduce((a, L) => a + L.bh, 0);
    step = 0.9;                                     // 다음 풍선은 앞 풍선 높이의 90% 아래부터 (살짝 겹쳐 이어지게)
    if (need * step - Ls[Ls.length - 1].bh * (step - 1) + tail <= ph) break;
    // 좌우가 번갈아 놓이면 더 많이 겹쳐도 된다
    const alt = items.every((o, i) => i === 0 || sideOf[o.d.speaker || ''] !== sideOf[items[i - 1].d.speaker || '']);
    if (alt) { step = Math.max(0.55, (ph - tail - Ls[Ls.length - 1].bh) / Math.max(1, need - Ls[Ls.length - 1].bh)); if (step >= 0.55 && sz <= 28) break; }
  }
  const out = {};
  let cur = y0, prevSide = null, sameRun = 0;
  items.forEach(({ d, di }, i) => {
    const L = Ls[i], side = sideOf[d.speaker || ''];
    sameRun = side === prevSide ? sameRun + 1 : 0; prevSide = side;
    const minX = x0 + L.bw / 2, maxX = Math.max(minX, x1 - L.bw / 2);
    // 같은 화자가 이어 말하면 조금씩 안쪽으로 비껴 놓는다
    const f = clamp(side + (side <= 0.5 ? 1 : -1) * sameRun * 0.12, 0, 1);
    const x = minX + (maxX - minX) * f;
    const y = Math.min(cur + L.bh / 2, y1 - L.bh / 2);
    cur += L.bh * (step || 0.9);
    // 꼬리: 화자 쪽 아래로, 컷 안쪽에서 끝나게
    const spX = x0 + pw * (0.2 + 0.6 * side);
    const tx = clamp(x + (spX - x) * 0.45, x0 + 10, x1 - 10);
    const ty = clamp(y + L.ry + Math.min(80, Math.max(36, ph * 0.12)), y0, y1);
    out[di] = { x: Math.round(x), y: Math.round(y), tx: Math.round(tx), ty: Math.round(ty), size: sz };
  });
  return out;
}
function placeBubble(pg, pi, panel, di, k, hasCap) {
  return layoutPanelBubbles(pg, pi, panel, hasCap)[di] || { x: 300, y: 300, tx: 300, ty: 400, size: 32 };
}

function syncOverlays(pi) {
  const pg = project.pages[pi]; if (!pg) return;
  pg.overlays = pg.overlays || [];
  const want = new Set();
  const gone = new Set(pg.deletedKeys || []);
  pg.panels.forEach((p, qi) => {
    const hasCap = !!(p.caption && p.caption.trim());
    const dl = p.dialogue.filter(d => d.text && d.text.trim());
    p.dialogue.forEach((d, di) => {
      if (!d.text || !d.text.trim()) return;
      const key = `${p.id}|d|${di}`; if (gone.has(key)) return; want.add(key);
      let ov = pg.overlays.find(o => o.key === key);
      if (ov) { ov.text = d.text; ov.speaker = d.speaker || ''; ov.style = d.style || 'normal'; }
      else {
        const pos = placeBubble(pg, qi, p, di, p.dialogue.length, hasCap);
        pg.overlays.push({ id: uid(), key, type: 'bubble', text: d.text, speaker: d.speaker || '', style: d.style || 'normal', ...pos });
      }
    });
    (p.sfx || []).forEach((s, si) => {
      if (!s.text || !s.text.trim()) return;
      const key = `${p.id}|s|${si}`; if (gone.has(key)) return; want.add(key);
      let ov = pg.overlays.find(o => o.key === key);
      if (ov) ov.text = s.text;
      else {
        const b = panelBox(pg, qi) || [100, 100, 600, 600], r = rng(hashStr(key));
        const size = Math.round(clamp(Math.min(boxW(b), boxH(b)) * 0.16, 50, 120));
        pg.overlays.push({ id: uid(), key, type: 'sfx', text: s.text, size,
          x: Math.round(b[0] + boxW(b) * (0.25 + 0.5 * r())), y: Math.round(b[3] - boxH(b) * (0.18 + 0.12 * si)),
          rot: Math.round((r() * 16 - 8) * 10) / 10,
          font: project.sfxFont || '', strokeW: clamp(Math.round(size * 0.11), 6, 16), fill: '#000', stroke: '#fff' });
      }
    });
    if (hasCap && !gone.has(`${p.id}|c`)) {
      const key = `${p.id}|c`; want.add(key);
      let ov = pg.overlays.find(o => o.key === key);
      const cst = p.caption_style || (p.kind === 'text' ? ((p.bg || 'black') === 'white' ? 'plain' : 'white') : 'box');
      if (ov) { ov.text = p.caption; ov.style = cst; }
      else {
        const b = panelBox(pg, qi) || [100, 100, 600, 600];
        const nov = { id: uid(), key, type: 'caption', text: p.caption, size: p.kind === 'text' ? 44 : 26, style: cst, x: b[0] + (cst === 'place' ? 12 : 3), y: b[1] + (cst === 'place' ? 12 : 3) };
        if (p.kind === 'text') { const L = capLayout(nov); nov.x = Math.round((b[0] + b[2]) / 2 - L.w / 2); nov.y = Math.round((b[1] + b[3]) / 2 - L.h / 2); }
        pg.overlays.push(nov);
      }
    }
  });
  pg.overlays = pg.overlays.filter(o => !o.key || want.has(o.key));
  if (sel && sel.pi === pi && !pg.overlays.find(o => o.id === sel.id)) sel = null;
}
function resetOverlays(pi) {
  const pg = project.pages[pi];
  pg.overlays = (pg.overlays || []).filter(o => !o.key);
  pg.deletedKeys = [];
  syncOverlays(pi);
}

/* ===== 페이지 렌더링 ===== */
function handleR() { return Math.max(14, (coarse() ? 13 : 9) * uiK); }
const PANEL_SHAPES = { rect: '사각', slant: '사선', slant2: '사선(반대)', round: '둥근', none: '테두리 없음' };
const PANEL_KINDS = { scene: '장면', background: '배경 컷', insert: '인서트', effect: '연출 컷', text: '글자 컷(그림 없음)' };
const PANEL_FX = { fadeBottom: '아래로 흐려짐', fadeTop: '위로 흐려짐', vignette: '비네트', focus: '집중선', speed: '속도선', flash: '섬광', dark: '어둡게', memory: '회상(세피아)', soft: '부드러운 테두리' };
const TEXT_BG = { black: '검정', white: '흰색', fadeDown: '검정→흰 그라데이션', fadeUp: '흰→검정 그라데이션' };
function panelPath(ctx, p, b, wt) {
  const [x0, y0, x1, y1] = b, w = x1 - x0, h = y1 - y0, sh = p.shape || 'rect';
  ctx.beginPath();
  if (sh === 'slant' || sh === 'slant2') {
    const d = Math.min(wt ? 90 : 70, h * 0.14), s = sh === 'slant' ? 1 : -1;
    // 위아래 변을 기울인다 (웹툰은 둘 다, 페이지는 아래만)
    const tl = wt ? (s > 0 ? d : 0) : 0, tr = wt ? (s > 0 ? 0 : d) : 0;
    const br = s > 0 ? d : 0, bl = s > 0 ? 0 : d;
    ctx.moveTo(x0, y0 + tl); ctx.lineTo(x1, y0 + tr); ctx.lineTo(x1, y1 - br); ctx.lineTo(x0, y1 - bl); ctx.closePath();
  } else if (sh === 'round') {
    const r = Math.min(36, w * 0.08, h * 0.08);
    if (ctx.roundRect) ctx.roundRect(x0, y0, w, h, r); else ctx.rect(x0, y0, w, h);
  } else ctx.rect(x0, y0, w, h);
}
/* 연출 효과 세기: 0~1, 기본 1 */
/* 효과별 추가 조절: x·y = 중심 위치(0~1), s = 크기·범위(0~1, 0.5가 기본), a = 속도선 각도(-60~60도) */
const FX_OPTS = {
  focus: ['x', 'y', 's'], flash: ['x', 'y', 's'], vignette: ['x', 'y', 's'], soft: ['x', 'y', 's'],
  speed: ['a', 'y', 's'], fadeBottom: ['s'], fadeTop: ['s'],
};
const FX_OPT_LABEL = { x: '가로 위치', y: '세로 위치', s: '크기', a: '각도' };
const fxOpt = (p, f, k) => { const v = Number(((p.fxOpt || {})[f] || {})[k]); return Number.isFinite(v) ? v : (k === 'a' ? 0 : 0.5); };
const fxAmt = (p, f) => { const v = Number((p.fxAmt || {})[f]); return Number.isFinite(v) ? clamp(v, 0, 1) : 1; };
function drawPanelFx(ctx, p, b) {
  const fx = p.fx || []; if (!fx.length) return;
  const [x0, y0, x1, y1] = b, w = x1 - x0, h = y1 - y0, cx = x0 + w / 2, cy = y0 + h / 2, R = Math.hypot(w, h) / 2;
  const r = rng(hashStr(p.id + 'fx'));
  const cornerR = (px, py) => Math.max(Math.hypot(px - x0, py - y0), Math.hypot(px - x1, py - y0), Math.hypot(px - x0, py - y1), Math.hypot(px - x1, py - y1));
  for (const f of fx) {
    if (f === 'memory') continue;
    // 중심·크기 (기본값이면 예전과 같은 모양)
    const ox = x0 + w * fxOpt(p, f, 'x'), oy = y0 + h * fxOpt(p, f, 'y'), k = 0.4 + 1.2 * fxOpt(p, f, 's'), RR = cornerR(ox, oy);
    const amt = fxAmt(p, f); if (amt <= 0.001) continue;
    const dens = 0.35 + 0.65 * amt;      // 선 효과는 세기가 낮을수록 개수도 줄인다
    ctx.save();
    ctx.globalAlpha = f === 'focus' || f === 'speed' || f === 'flash' ? 0.12 + 0.88 * amt : amt;
    if (f === 'fadeBottom' || f === 'fadeTop') {
      const ext = clamp(0.15 + 0.8 * fxOpt(p, f, 's'), 0.08, 1);   // 흐려지는 범위 (기본 0.55)
      const g = f === 'fadeBottom' ? ctx.createLinearGradient(0, y1 - h * ext, 0, y1) : ctx.createLinearGradient(0, y0 + h * ext, 0, y0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(255,255,255,.9)'); g.addColorStop(1, '#fff');
      ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
    } else if (f === 'vignette') {
      const g = ctx.createRadialGradient(ox, oy, Math.min(w, h) * 0.28 * k, ox, oy, Math.max(RR, Math.min(w, h) * 0.3 * k + 1));
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.62)'); ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
    } else if (f === 'soft') {
      const g = ctx.createRadialGradient(ox, oy, Math.min(w, h) * 0.32 * k, ox, oy, Math.max(RR, Math.min(w, h) * 0.34 * k + 1));
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.95)'); ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
    } else if (f === 'dark') {
      ctx.fillStyle = 'rgba(8,10,20,.48)'; ctx.fillRect(x0, y0, w, h);
    } else if (f === 'focus') {
      // 집중선: 바깥에서 가운데로 모이는 가는 쐐기들, 가운데는 비운다
      const inner = Math.min(w, h) * (0.3 + (1 - amt) * 0.3) * k, n = Math.round(clamp((w + h) / 9, 90, 260) * dens);
      ctx.fillStyle = 'rgba(0,0,0,.86)';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.02, wd = 0.004 + r() * 0.012, ri = inner * (1 + r() * 0.55);
        ctx.beginPath();
        ctx.moveTo(ox + Math.cos(a) * ri, oy + Math.sin(a) * ri);
        ctx.lineTo(ox + Math.cos(a - wd) * RR * 1.1, oy + Math.sin(a - wd) * RR * 1.1);
        ctx.lineTo(ox + Math.cos(a + wd) * RR * 1.1, oy + Math.sin(a + wd) * RR * 1.1);
        ctx.closePath(); ctx.fill();
      }
    } else if (f === 'speed') {
      // 각도만큼 돌린 좌표계에서 가로줄을 긋는다. 크기 = 줄이 퍼지는 띠의 두께
      const ang = clamp(fxOpt(p, f, 'a'), -60, 60) * Math.PI / 180, D = Math.hypot(w, h);
      const band = D * clamp(0.12 + 0.88 * fxOpt(p, f, 's'), 0.1, 1);
      ctx.translate(cx, oy); ctx.rotate(ang);
      const n = Math.round(clamp(band / 7, 20, 200) * dens);
      for (let i = 0; i < n; i++) {
        const y = -band / 2 + r() * band, len = D * (0.2 + r() * 0.5), xs = -D / 2 + r() * (D - len * 0.4) - len * 0.2, t = 1 + r() * 3.5;
        const g = ctx.createLinearGradient(xs, 0, xs + len, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, `rgba(0,0,0,${0.45 + r() * 0.4})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(xs, y, len, t);
      }
    } else if (f === 'flash') {
      const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, R * 0.9 * k);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      const n = Math.round(48 * dens);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.05, wd = 0.01 + r() * 0.03;
        const L = RR * Math.min(1, 0.55 + 0.45 * k);
        ctx.beginPath(); ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(a - wd) * L, oy + Math.sin(a - wd) * L); ctx.lineTo(ox + Math.cos(a + wd) * L, oy + Math.sin(a + wd) * L); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
}
function drawPage(ctx, pi, edit) {
  const pg = project.pages[pi];
  ctx.save();
  const geo = pageGeom(pg), wt = isWT(pg);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, geo.W, geo.H);
  pg.panels.forEach((p, i) => {
    const b = geo.boxes[i]; if (!b) return;
    const w = boxW(b), h = boxH(b);
    const im = imgCache.get(p.id);
    ctx.save();
    panelPath(ctx, p, b, wt); ctx.clip();
    if (p.kind === 'text') {
      // 글자 컷: 그림 없이 바탕만
      const bg = p.bg || 'black';
      if (bg === 'fadeDown' || bg === 'fadeUp') {
        const g = ctx.createLinearGradient(0, b[1], 0, b[3]);
        g.addColorStop(0, bg === 'fadeDown' ? '#000' : '#fff'); g.addColorStop(1, bg === 'fadeDown' ? '#fff' : '#000');
        ctx.fillStyle = g;
      } else ctx.fillStyle = bg === 'white' ? '#fff' : '#000';
      ctx.fillRect(b[0], b[1], w, h);
    } else if (im) {
      const iw = im.img.naturalWidth, ih = im.img.naturalHeight;
      const s = Math.max(w / iw, h / ih);
      const dw = iw * s, dh = ih * s;
      const ox = (dw - w) * clamp(p.cropX ?? 0.5, 0, 1), oy = (dh - h) * clamp(p.cropY ?? 0.5, 0, 1);
      const mem = (p.fx || []).includes('memory');
      if (mem && 'filter' in ctx) { const m = fxAmt(p, 'memory'); ctx.filter = `grayscale(${m}) sepia(${(0.55 * m).toFixed(2)}) contrast(${(1 - 0.08 * m).toFixed(2)}) brightness(${(1 + 0.06 * m).toFixed(2)})`; }
      ctx.drawImage(im.img, b[0] - ox, b[1] - oy, dw, dh);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = '#e6e6e2'; ctx.fillRect(b[0], b[1], w, h);
      if (edit) {
        ctx.fillStyle = '#999'; ctx.font = fontStr(400, 40); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`${i + 1}컷 (이미지 없음)`, b[0] + w / 2, b[1] + h / 2);
      }
    }
    drawPanelFx(ctx, p, b);
    ctx.restore();
    const noBorder = p.shape === 'none' || !geo.borders[i] || (pg.layout === 'webtoon' && (p.fx || []).some(f => f === 'fadeBottom' || f === 'fadeTop' || f === 'soft'));
    if (!noBorder) {
      const lw = wt ? WT.BORDER + 1 : 6;
      ctx.save(); panelPath(ctx, p, b, wt); ctx.clip();
      ctx.strokeStyle = '#000'; ctx.lineWidth = lw * 2; ctx.lineJoin = 'miter';
      panelPath(ctx, p, b, wt); ctx.stroke(); ctx.restore();
    }
  });
  const rank = { sfx: 0, caption: 1, bubble: 2 };
  const ovs = (pg.overlays || []).slice().sort((a, b) => rank[a.type] - rank[b.type]);
  const G = bubbleGroups(ovs), done = new Set();
  ovs.forEach(ov => {
    const isSel = !!(sel && sel.pi === pi && sel.id === ov.id);
    const root = ov.type === 'bubble' ? G.rootOf(ov.id) : null, grp = root ? G.groups.get(root) : null;
    if (grp && grp.length > 1) {
      if (!done.has(root)) { done.add(root); drawBubbleGroup(ctx, grp); }
      drawOverlay(ctx, ov, edit, isSel, true);   // 편집 표시(화자, 선택 상자)만
    } else drawOverlay(ctx, ov, edit, isSel);
  });
  ctx.restore();
}

/* 선택된 오버레이의 점선 테두리가 천천히 흐른다. 선택이 있을 때만 rAF를 돌리고, 큰 캔버스에서는 쉰다. */
let antsOff = 0, antsRaf = 0, antsLast = 0;
function startAnts() {
  if (antsRaf || reducedMotion()) return;
  const loop = t => {
    antsRaf = 0;
    if (!sel || document.hidden || curTab !== 'generate' || !project.pages[sel.pi]) return;
    antsRaf = requestAnimationFrame(loop);
    if (t - antsLast < 70) return;
    antsLast = t;
    const g = pageGeom(project.pages[sel.pi]);
    if (g.W * g.H > 9e6) return;   // 긴 웹툰은 정지 (전체 다시 그리기가 무거움)
    antsOff = (t / 45) % 14; drawCanvas(sel.pi);
  };
  antsRaf = requestAnimationFrame(loop);
}

/* 말풍선 몸통 경로 */
function bubbleBodyPath(ctx, ov, L) {
  const st = ov.style || 'normal', cx = ov.x, cy = ov.y, a = L.a, b = L.b;
  ctx.beginPath();
  if (st === 'box' || st === 'radio') {
    const r = Math.min(L.fs * 0.55, b);
    if (ctx.roundRect) ctx.roundRect(cx - a, cy - b, a * 2, b * 2, r); else ctx.rect(cx - a, cy - b, a * 2, b * 2);
    return;
  }
  if (st === 'shout') {
    const r = rng(hashStr(ov.id || ov.text)), n = Math.round(clamp((a + b) / 13, 14, 30));
    for (let i = 0; i <= n * 2; i++) {
      const t = (i / (n * 2)) * Math.PI * 2, out = i % 2 === 0;
      const k = out ? 1.13 + r() * 0.14 : 0.93 + r() * 0.04;
      const x = cx + Math.cos(t) * a * k, y = cy + Math.sin(t) * b * k;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); return;
  }
  if (st === 'thought') {
    const per = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
    const n = Math.round(clamp(per / (L.fs * 2.2), 9, 22));
    const pt = t => [cx + Math.cos(t) * a, cy + Math.sin(t) * b];
    let [px, py] = pt(0); ctx.moveTo(px, py);
    for (let i = 1; i <= n; i++) {
      const t0 = ((i - 1) / n) * Math.PI * 2, t1 = (i / n) * Math.PI * 2, tm = (t0 + t1) / 2;
      const [x1, y1] = pt(t1), mx = cx + Math.cos(tm) * a * 1.2, my = cy + Math.sin(tm) * b * 1.2;
      ctx.quadraticCurveTo(mx, my, x1, y1);
    }
    ctx.closePath(); return;
  }
  if (st === 'wobbly') {
    const n = 90, ph = (hashStr(ov.id || '') % 100) / 10;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2, k = 1 + 0.035 * Math.sin(t * 11 + ph) + 0.015 * Math.sin(t * 23);
      const x = cx + Math.cos(t) * a * k, y = cy + Math.sin(t) * b * k;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); return;
  }
  ctx.ellipse(cx, cy, a, b, 0, 0, Math.PI * 2);
}
/* 말풍선 꼬리: 몸통 가장자리에서 살짝 휘어 끝으로 가늘어지는 쐐기 */
function bubbleTailPath(ctx, ov, L) {
  const st = ov.style || 'normal', cx = ov.x, cy = ov.y, a = L.a, b = L.b;
  const dx = ov.tx - cx, dy = ov.ty - cy, D = Math.hypot(dx, dy);
  if (D < 2) return false;
  const t0 = Math.atan2(dy / b, dx / a);
  const ex = cx + Math.cos(t0) * a, ey = cy + Math.sin(t0) * b;
  if (Math.hypot(ov.tx - cx, ov.ty - cy) <= Math.hypot(ex - cx, ey - cy) + 6) return false;
  const half = clamp(Math.min(a, b) * 0.17, 6, 20) * clamp(Number(ov.tailW) || 1, 0.3, 2);   // 꼬리 뿌리 반폭
  const dt = half / ((a + b) / 2);
  const inset = 0.82;                                  // 몸통 안쪽에서 시작해야 이음새가 안 보인다
  const p1 = [cx + Math.cos(t0 - dt) * a * inset, cy + Math.sin(t0 - dt) * b * inset];
  const p2 = [cx + Math.cos(t0 + dt) * a * inset, cy + Math.sin(t0 + dt) * b * inset];
  const ux = dx / D, uy = dy / D;
  // 꼬리는 항상 몸통 바깥쪽(좌우 대칭)으로 살짝 휘게: 왼쪽 꼬리는 거울상
  const side = ux < 0 ? -1 : 1, nx = -uy * side, ny = ux * side;
  const bend = (ov.bend ?? 0.07) * (D - Math.hypot(ex - cx, ey - cy)) * -1;
  ctx.beginPath();
  if (st === 'radio') {
    // 번개 모양 꼬리
    const mx = (ex + ov.tx) / 2, my = (ey + ov.ty) / 2, z = half * 0.9;
    ctx.moveTo(p1[0], p1[1]); ctx.lineTo(mx + nx * z, my + ny * z); ctx.lineTo(mx - nx * z * 0.2, my - ny * z * 0.2); ctx.lineTo(ov.tx, ov.ty);
    ctx.lineTo(mx - nx * z * 0.9, my - ny * z * 0.9); ctx.lineTo(mx + nx * z * 0.15, my + ny * z * 0.15); ctx.lineTo(p2[0], p2[1]); ctx.closePath();
    return true;
  }
  // 두 변이 같은 방향으로 휘어 끝이 가늘어지는 쐐기 (좌우 꼬리가 서로 거울상)
  const m1x = (p1[0] + ov.tx) / 2 + nx * bend, m1y = (p1[1] + ov.ty) / 2 + ny * bend;
  const m2x = (p2[0] + ov.tx) / 2 + nx * bend, m2y = (p2[1] + ov.ty) / 2 + ny * bend;
  // 곧은 삼각형 꼬리 (bend 값을 직접 준 경우에만 휘게)
  if (!ov.bend) { ctx.moveTo(p1[0], p1[1]); ctx.lineTo(ov.tx, ov.ty); ctx.lineTo(p2[0], p2[1]); ctx.closePath(); return true; }
  ctx.moveTo(p1[0], p1[1]); ctx.quadraticCurveTo(m1x, m1y, ov.tx, ov.ty); ctx.quadraticCurveTo(m2x, m2y, p2[0], p2[1]); ctx.closePath();
  return true;
}
function drawBubble(ctx, ov, L, phase) {
  const st = ov.style || 'normal', lw = Math.max(3, L.fs * 0.11);
  const doS = !phase || phase === 'stroke', doF = !phase || phase === 'fill', doT = !phase || phase === 'text';
  const fill = st === 'dark' ? '#121212' : '#fff', ink = st === 'dark' ? '#fff' : '#000', line = st === 'dark' ? '#fff' : '#000';
  if (st === 'none') {
    ctx.font = L.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const y0 = ov.y - (L.lines.length - 1) * L.lh / 2;
    ctx.lineWidth = L.fs * 0.28; ctx.strokeStyle = '#fff';
    L.lines.forEach((l, i) => ctx.strokeText(l, ov.x, y0 + i * L.lh));
    ctx.fillStyle = '#000'; L.lines.forEach((l, i) => ctx.fillText(l, ov.x, y0 + i * L.lh));
    return;
  }
  if (st === 'none' && phase) return;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // 1) 바깥선: 꼬리와 몸통을 두 배 두께로 긋고 2) 안을 채우면, 겹친 안쪽 선이 지워져 하나로 이어진 외곽선이 된다
  const tailFn = st === 'thought' || ov.noTail ? null : () => bubbleTailPath(ctx, ov, L);
  if (doS) {
    if (st === 'whisper') ctx.setLineDash([L.fs * 0.35, L.fs * 0.28]);
    ctx.strokeStyle = line; ctx.lineWidth = lw * 2;
    const hasTail = tailFn ? tailFn() : false;
    if (hasTail) ctx.stroke();
    bubbleBodyPath(ctx, ov, L); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (doF) {
    ctx.fillStyle = fill;
    if (tailFn && tailFn()) ctx.fill();
    bubbleBodyPath(ctx, ov, L); ctx.fill();
    if (st === 'whisper') {   // 점선 사이 틈이 비치도록 안쪽만 다시 채움
      ctx.save(); bubbleBodyPath(ctx, ov, L); ctx.clip(); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
    }
  }
  if (doF && st === 'thought' && !ov.noTail) {
    // 생각 풍선: 끝으로 작아지는 동그라미 셋
    const dx = ov.tx - ov.x, dy = ov.ty - ov.y, D0 = Math.hypot(dx, dy) || 1;
    {
      const ux = dx / D0, uy = dy / D0, start = (L.a * L.b) / Math.sqrt((L.b * ux) ** 2 + (L.a * uy) ** 2) + L.fs * 0.25;
      [0.2, 0.55, 0.9].forEach((f, k) => {
        const D = Math.max(D0, start + L.fs * 1.6), d = start + (D - start) * f, rr = L.fs * (0.42 - k * 0.11);
        ctx.beginPath(); ctx.arc(ov.x + ux * d, ov.y + uy * d, rr, 0, Math.PI * 2);
        ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.fillStyle = fill; ctx.fill(); ctx.stroke();
      });
    }
  }
  if (!doT) return;
  ctx.fillStyle = ink; ctx.font = L.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const y0 = ov.y - (L.lines.length - 1) * L.lh / 2 + L.fs * 0.04;
  L.lines.forEach((l, i) => ctx.fillText(l, ov.x, y0 + i * L.lh));
}
/* ===== 이어진 말풍선 =====
   ov.link = 이어진 다른 말풍선 id, ov.linkMode = 'fuse'(겹쳐 붙임) | 'bridge'(다리로 이음).
   한 묶음은 바깥선을 모두 먼저 긋고 안을 모두 채워서, 겹친 곳의 선이 지워진 하나의 풍선이 된다. */
function bubbleGroups(ovs) {
  const byId = new Map(ovs.filter(o => o.type === 'bubble').map(o => [o.id, o]));
  const parent = new Map([...byId.keys()].map(k => [k, k]));
  const find = k => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
  for (const o of byId.values()) if (o.link && byId.has(o.link)) parent.set(find(o.id), find(o.link));
  const groups = new Map();
  for (const o of byId.values()) { const r = find(o.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(o); }
  return { groups, rootOf: id => byId.has(id) ? find(id) : null, byId };
}
/* 중심에서 (ux,uy) 방향으로 타원 가장자리까지 거리 */
function ellR(L, ux, uy) { return (L.a * L.b) / Math.sqrt((L.b * ux) ** 2 + (L.a * uy) ** 2); }
function bridgePath(ctx, A, LA, B, LB) {
  const dx = B.x - A.x, dy = B.y - A.y, D = Math.hypot(dx, dy) || 1, ux = dx / D, uy = dy / D, nx = -uy, ny = ux;
  const ra = ellR(LA, ux, uy) * 0.8, rb = ellR(LB, -ux, -uy) * 0.8;
  const hw = Math.max(7, Math.min(LA.fs, LB.fs) * 0.42);
  const p1 = [A.x + ux * ra, A.y + uy * ra], p2 = [B.x - ux * rb, B.y - uy * rb];
  // 가운데가 살짝 잘록한 띠
  const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2, w2 = hw * 0.8;
  ctx.beginPath();
  ctx.moveTo(p1[0] + nx * hw, p1[1] + ny * hw);
  ctx.quadraticCurveTo(mx + nx * w2, my + ny * w2, p2[0] + nx * hw, p2[1] + ny * hw);
  ctx.lineTo(p2[0] - nx * hw, p2[1] - ny * hw);
  ctx.quadraticCurveTo(mx - nx * w2, my - ny * w2, p1[0] - nx * hw, p1[1] - ny * hw);
  ctx.closePath();
}
function drawBubbleGroup(ctx, members) {
  const Ls = new Map(members.map(o => [o.id, bubbleLayout(o)]));
  const st0 = members[0].style || 'normal', line = st0 === 'dark' ? '#fff' : '#000', fill = st0 === 'dark' ? '#121212' : '#fff';
  const bridges = members.filter(o => o.linkMode === 'bridge' && members.some(m => m.id === o.link)).map(o => [o, members.find(m => m.id === o.link)]);
  const lw = Math.max(3, Math.min(...members.map(o => Ls.get(o.id).fs)) * 0.11);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  members.forEach(o => drawBubble(ctx, o, Ls.get(o.id), 'stroke'));
  ctx.strokeStyle = line; ctx.lineWidth = lw * 2;
  bridges.forEach(([a, b]) => { bridgePath(ctx, a, Ls.get(a.id), b, Ls.get(b.id)); ctx.stroke(); });
  members.forEach(o => drawBubble(ctx, o, Ls.get(o.id), 'fill'));
  ctx.fillStyle = fill;
  bridges.forEach(([a, b]) => { bridgePath(ctx, a, Ls.get(a.id), b, Ls.get(b.id)); ctx.fill(); });
  members.forEach(o => drawBubble(ctx, o, Ls.get(o.id), 'text'));
  ctx.restore();
}
function drawCaption(ctx, ov, L) {
  const st = ov.style || 'box', x = ov.x, y = ov.y;
  ctx.save();
  let ink = '#000';
  if (st === 'box') { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, L.w, L.h); ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, L.w - 3, L.h - 3); }
  else if (st === 'dark') { ctx.fillStyle = '#0d0d0d'; ctx.fillRect(x, y, L.w, L.h); ink = '#fff'; }
  else if (st === 'soft') { ctx.fillStyle = 'rgba(255,255,255,.82)'; if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, L.w, L.h, 8); ctx.fill(); } else ctx.fillRect(x, y, L.w, L.h); }
  else if (st === 'paper') {
    ctx.translate(x + L.w / 2, y + L.h / 2); ctx.rotate(-0.025); ctx.translate(-(x + L.w / 2), -(y + L.h / 2));
    ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#fbf3cf'; ctx.fillRect(x, y, L.w, L.h); ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(210,190,120,.55)'; ctx.fillRect(x + L.w / 2 - 34, y - 10, 68, 20);
  }
  else if (st === 'label') { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x + 1.5, y + 1.5, L.w - 3, L.h - 3, L.h / 2); else ctx.rect(x, y, L.w, L.h); ctx.fill(); ctx.stroke(); }
  ctx.font = L.font; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  L.lines.forEach((l, i) => {
    const tx = x + L.px, ty = y + L.py + L.lh / 2 + i * L.lh;
    if (st === 'plain' || st === 'place') { ctx.lineWidth = L.fs * 0.3; ctx.strokeStyle = '#fff'; ctx.strokeText(l, tx, ty); }
    if (st === 'white') { ctx.lineWidth = L.fs * 0.22; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(l, tx, ty); ink = '#fff'; }
    ctx.fillStyle = ink; ctx.fillText(l, tx, ty);
  });
  if (st === 'place') { ctx.fillStyle = '#000'; ctx.fillRect(x + L.px, y + L.h - L.fs * 0.32, Math.min(L.w - L.px * 2, L.fs * 5), Math.max(3, L.fs * 0.12)); }
  ctx.restore();
}
function drawOverlay(ctx, ov, edit, selected, marksOnly) {
  ctx.save();
  if (ov.type === 'bubble') {
    const L = bubbleLayout(ov);
    if (!marksOnly) drawBubble(ctx, ov, L);
    if (edit) {
      if (ov.speaker) { ctx.font = fontStr(400, 20); ctx.fillStyle = '#c33'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(ov.speaker, ov.x - L.a + 8, ov.y - L.b - 6); }
      if (selected) {
        ctx.setLineDash([8, 6]); ctx.lineDashOffset = antsOff; ctx.strokeStyle = '#2a6fdb'; ctx.lineWidth = 3; ctx.strokeRect(ov.x - L.a - 6, ov.y - L.b - 6, L.a * 2 + 12, L.b * 2 + 12); ctx.setLineDash([]);
        if (ov.style !== 'none' && !ov.noTail && (isDesk() || tailMode)) {
          const hr = handleR(); ctx.beginPath(); ctx.arc(ov.tx, ov.ty, hr, 0, Math.PI * 2); ctx.fillStyle = tailMode ? '#e2533c' : '#2a6fdb'; ctx.fill(); ctx.lineWidth = Math.max(3, hr / 5); ctx.strokeStyle = '#fff'; ctx.stroke();
          if (tailMode) { ctx.beginPath(); ctx.arc(ov.tx, ov.ty, hr * 1.7, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(226,83,60,.55)'; ctx.lineWidth = Math.max(2, hr / 6); ctx.stroke(); }
        }
      }
    }
  } else if (ov.type === 'sfx') {
    const L = sfxLayout(ov);
    ctx.translate(ov.x, ov.y); ctx.rotate((ov.rot || 0) * Math.PI / 180);
    ctx.font = L.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const sw = sfxStrokeW(ov);
    ctx.lineJoin = 'round'; ctx.lineWidth = sw; ctx.strokeStyle = ov.stroke || '#fff'; ctx.fillStyle = ov.fill || '#000';
    const y0 = -(L.lines.length - 1) * L.lh / 2;
    L.lines.forEach((l, i) => { if (sw > 0) ctx.strokeText(l, 0, y0 + i * L.lh); ctx.fillText(l, 0, y0 + i * L.lh); });
    if (edit && selected) { ctx.setLineDash([8, 6]); ctx.lineDashOffset = antsOff; ctx.strokeStyle = '#2a6fdb'; ctx.lineWidth = 3; ctx.strokeRect(-L.w / 2 - 8, -L.h / 2 - 8, L.w + 16, L.h + 16); }
  } else if (ov.type === 'caption') {
    const L = capLayout(ov);
    drawCaption(ctx, ov, L);
    if (edit && selected) { ctx.setLineDash([8, 6]); ctx.lineDashOffset = antsOff; ctx.strokeStyle = '#2a6fdb'; ctx.lineWidth = 3; ctx.strokeRect(ov.x - 6, ov.y - 6, L.w + 12, L.h + 12); }
  }
  ctx.restore();
}

let uiK = 1, tailMode = false;                       // uiK: 캔버스 픽셀 / 화면 픽셀
const coarse = () => matchMedia('(pointer:coarse)').matches;
function hitTest(pi, x, y, tol = 0) {
  const pg = project.pages[pi];
  // 선택된 말풍선의 꼬리 핸들 우선
  if (sel && sel.pi === pi) {
    const so = (pg.overlays || []).find(o => o.id === sel.id);
    if (so && so.type === 'bubble' && Math.hypot(x - so.tx, y - so.ty) <= Math.max(30, handleR() + tol)) return { ov: so, part: 'tail' };
  }
  const rank = { sfx: 0, caption: 1, bubble: 2 };
  const ovs = (pg.overlays || []).slice().sort((a, b) => rank[b.type] - rank[a.type]);
  for (const ov of ovs) {
    if (ov.type === 'bubble') {
      const L = bubbleLayout(ov);
      const nx = (x - ov.x) / (L.bw / 2 + 6 + tol), ny = (y - ov.y) / (L.bh / 2 + 6 + tol);
      if (nx * nx + ny * ny <= 1) return { ov, part: 'body' };
    } else if (ov.type === 'sfx') {
      const L = sfxLayout(ov), a = -(ov.rot || 0) * Math.PI / 180;
      const dx = x - ov.x, dy = y - ov.y;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= L.w / 2 + 10 + tol && Math.abs(ly) <= L.h / 2 + 10 + tol) return { ov, part: 'body' };
    } else {
      const L = capLayout(ov);
      if (x >= ov.x - 6 - tol && x <= ov.x + L.w + 6 + tol && y >= ov.y - 6 - tol && y <= ov.y + L.h + 6 + tol) return { ov, part: 'body' };
    }
  }
  return null;
}

/* ===== 설정 UI ===== */
function bindSettings() {
  const smp = $('#s-sampler');
  if (settings.sampler && !Array.from(smp.options).some(o => o.value === settings.sampler)) smp.insertAdjacentHTML('beforeend', `<option value="${esc(settings.sampler)}">${esc(settings.sampler)}</option>`);
  const simple = { naiKey: 's-naiKey', naiModel: 's-naiModel', steps: 's-steps', scale: 's-scale', sampler: 's-sampler', naiMode: 's-naiMode', style: 's-style', neg: 's-neg', cfgRescale: 's-cfgRescale', noiseSchedule: 's-noise' };
  Object.entries(simple).forEach(([k, id]) => {
    const el = $('#' + id); el.value = settings[k] ?? '';
    const ev = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(ev, () => { settings[k] = (el.type === 'number') ? Number(el.value) : el.value; saveSettings(); });
  });
  // 숫자 칸 <-> 슬라이더
  $$('input[type=range][data-link]').forEach(r => {
    const n = document.getElementById(r.dataset.link);
    r.value = n.value;
    r.addEventListener('input', () => { n.value = r.value; n.dispatchEvent(new Event('input')); });
    n.addEventListener('input', () => { r.value = n.value; });
  });
  const seedEl = $('#s-seed'); seedEl.value = settings.seed ?? '';
  const setSeed = v => { v = String(v).replace(/[^0-9]/g, '').slice(0, 10); if (v && Number(v) > 4294967295) v = '4294967295'; seedEl.value = v; settings.seed = v; saveSettings(); };
  seedEl.addEventListener('input', () => setSeed(seedEl.value));
  $('#btn-seed-rand').addEventListener('click', () => setSeed(Math.floor(Math.random() * 4294967295)));
  $('#btn-seed-clear').addEventListener('click', () => setSeed(''));
  const prov = $('#s-llmProvider');
  prov.value = settings.llmProvider;
  const fillLlm = () => {
    const c = settings.llm[settings.llmProvider];
    $('#s-llmKey').value = c.key || ''; $('#s-llmModel').value = c.model || ''; $('#s-llmBase').value = c.base || '';
    $('#lbl-llmBase').style.display = settings.llmProvider === 'custom' ? '' : 'none';
    $('#note-llmBase').style.display = settings.llmProvider === 'custom' ? '' : 'none';
    const help = {
      gemini: ['Google AI Studio에서 무료로 키를 받을 수 있어요.', 'https://aistudio.google.com/apikey', 'aistudio.google.com/apikey'],
      anthropic: ['Anthropic 콘솔에서 키를 만드세요.', 'https://console.anthropic.com/settings/keys', 'console.anthropic.com'],
      openai: ['OpenAI 플랫폼에서 키를 만드세요.', 'https://platform.openai.com/api-keys', 'platform.openai.com/api-keys'],
      openrouter: ['OpenRouter에서 키를 만드세요.', 'https://openrouter.ai/keys', 'openrouter.ai/keys'],
      custom: ['OpenAI 호환 서버의 Base URL과 키를 넣으세요.', '', ''],
    }[settings.llmProvider];
    const kh = $('#llm-keyhelp'); kh.textContent = help[1] ? '키 발급: ' : '';
    if (help[1]) { const a = document.createElement('a'); a.href = help[1]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = help[2]; kh.appendChild(a); }
    $('#dl-llm-models').innerHTML = ''; $('#lbl-llmPick').hidden = true; setStatus('#llm-status', '');
  };
  prov.addEventListener('change', () => { settings.llmProvider = prov.value; fillLlm(); saveSettings(); });
  $('#s-llmKey').addEventListener('input', e => { settings.llm[settings.llmProvider].key = e.target.value; saveSettings(); });
  $('#s-llmKey').addEventListener('change', e => { if (e.target.value.trim().length > 15) loadLlmModels(true); });
  $('#btn-llm-models').addEventListener('click', () => loadLlmModels(false));
  const rs = $('#s-reasoning'); rs.value = settings.reasoning || '';
  const rsNote = () => {
    const p = settings.llmProvider, eff = reasoningFor(p), r = settings.reasoning || '';
    const name = { anthropic: 'Claude', gemini: 'Gemini', openai: 'OpenAI', openrouter: 'OpenRouter', custom: '호환 서버' }[p];
    $('#reasoning-note').textContent = r && eff !== r ? `${name}에는 "${eff}"로 보내요.` : '';
  };
  rs.addEventListener('change', () => { settings.reasoning = rs.value; saveSettings(); rsNote(); });
  $('#s-llmProvider').addEventListener('change', rsNote); rsNote();
  $('#s-llmPick').addEventListener('change', e => { if (!e.target.value) return; settings.llm[settings.llmProvider].model = e.target.value; $('#s-llmModel').value = e.target.value; saveSettings(); setStatus('#llm-status', `모델: ${e.target.value}`); });
  $('#s-llmModel').addEventListener('input', e => { settings.llm[settings.llmProvider].model = e.target.value; saveSettings(); });
  $('#s-llmBase').addEventListener('input', e => { settings.llm[settings.llmProvider].base = e.target.value; saveSettings(); });
  fillLlm();
  renderCharSettings(); initMyFonts(); initStylePresets();
  $('#btn-clear-chars').addEventListener('click', async () => {
    if (!settings.chars.length || !(await uiConfirm({ title: '캐릭터 전체 삭제', message: '캐릭터 프리셋을 모두 삭제할까요?', okText: '모두 삭제', danger: true }))) return;
    settings.chars = []; saveSettings(); renderCharSettings(); renderStory(); refreshSpeakers();
  });
  $('#btn-add-char').addEventListener('click', () => { settings.chars.push({ name: '새 캐릭터', prompt: '' }); saveSettings(); renderCharSettings(); renderStory(); });
  $('#btn-clear-all').addEventListener('click', async () => {
    if (!(await uiConfirm({ title: '모두 지우기', message: '저장된 설정, API 키, 프로젝트, 생성 이미지를 이 브라우저에서 모두 지웁니다. 계속할까요?', okText: '모두 지우기', danger: true }))) return;
    localStorage.removeItem(LS_SETTINGS); localStorage.removeItem(LS_PROJECT);
    try { await idbClearAll(); } catch (e) { /* ignore */ }
    location.reload();
  });
  $('#btn-demo').addEventListener('click', () => loadDemo('page'));
  $('#btn-demo-wt').addEventListener('click', () => loadDemo('webtoon'));
  const dMin = $('#s-delayMin'), dMax = $('#s-delayMax');
  dMin.value = settings.delayMin; dMax.value = settings.delayMax;
  const checkDelay = () => {
    const ok = validDelay(dMin.value, dMax.value);
    setStatus('#delay-status', ok ? '' : '최소 1초 이상, 최대는 최소 이상 120초 이하로 입력하세요.', !ok);
    return ok;
  };
  [dMin, dMax].forEach(el => {
    el.addEventListener('input', () => { if (checkDelay()) { settings.delayMin = Number(dMin.value); settings.delayMax = Number(dMax.value); saveSettings(); } });
    el.addEventListener('change', () => { if (!checkDelay()) { dMin.value = settings.delayMin; dMax.value = settings.delayMax; setStatus('#delay-status', '잘못된 값이라 이전 값으로 되돌렸습니다.', true); } });
  });
  initBackup();
  initSync();
  const hasKey = settings.naiKey || Object.values(settings.llm).some(v => v.key);
  $('#settings-details').open = !hasKey;
}
/* ===== 클라우드 동기화 (브라우저에서 암호화) ===== */
const LS_SYNC_ID = 'naiComic.syncId';
const te = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
let syncCreds = null;   // {id, token, aesKey} 메모리에만 보관
async function deriveCreds(userId, pw) {
  const uid_ = userId.trim().toLowerCase();
  const id = hex(await crypto.subtle.digest('SHA-256', te.encode('nai-comic-id:' + uid_)));
  const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
  const pb = salt => ({ name: 'PBKDF2', salt: te.encode(salt + uid_), iterations: 310000, hash: 'SHA-256' });
  const token = hex(await crypto.subtle.deriveBits(pb('nai-comic-auth:'), base, 256));
  const aesKey = await crypto.subtle.deriveKey(pb('nai-comic-enc:'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { id, token, aesKey };
}
async function vaultCall(body) {
  const r = await fetch('/api/vault', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let j = {}; try { j = await r.json(); } catch (e) { /* ignore */ }
  if (!r.ok) throw new Error(j.message || `서버 오류 (${r.status})`);
  return j;
}
async function getCreds() {
  const userId = $('#sy-id').value, pw = $('#sy-pw').value;
  if (!userId.trim()) throw new Error('아이디를 입력하세요.');
  if (pw.length < 10) throw new Error('비밀번호는 10자 이상이어야 합니다.');
  if (!syncCreds || syncCreds.src !== userId + '\u0000' + pw) {
    syncCreds = Object.assign(await deriveCreds(userId, pw), { src: userId + '\u0000' + pw });
  }
  try { if ($('#sy-remember').checked) localStorage.setItem(LS_SYNC_ID, userId); else localStorage.removeItem(LS_SYNC_ID); } catch (e) { /* ignore */ }
  updateStatusSoon();
  return syncCreds;
}
async function syncSave(c) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, c.aesKey, te.encode(JSON.stringify(settings)));
  return vaultCall({ action: 'save', id: c.id, token: c.token, data: JSON.stringify({ v: 1, iv: b64(iv), ct: b64(ct) }) });
}
let autoSyncTimer = null;
function scheduleAutoSync() {
  if (!$('#sy-auto') || !$('#sy-auto').checked || !syncCreds) return;
  clearTimeout(autoSyncTimer);
  autoSyncTimer = setTimeout(async () => {
    try { const r = await syncSave(syncCreds); setStatus('#sy-status', '자동 저장됨 ' + new Date(r.updatedAt).toLocaleTimeString()); }
    catch (e) { setStatus('#sy-status', '자동 저장 실패: ' + e.message, true); }
  }, 2000);
}
function initSync() {
  const st = (t, err) => setStatus('#sy-status', t, err);
  try { const sid = localStorage.getItem(LS_SYNC_ID); if (sid) { $('#sy-id').value = sid; $('#sy-remember').checked = true; } } catch (e) { /* ignore */ }
  const busy = async (msg, fn) => {
    const btns = ['#btn-sy-save', '#btn-sy-load', '#btn-sy-del'].map(s => $(s));
    btns.forEach(b => b.disabled = true); st(msg);
    try { await fn(); } catch (e) { st(e.message, true); } finally { btns.forEach(b => b.disabled = false); }
  };
  $('#btn-sy-save').addEventListener('click', () => busy('암호화해서 저장하는 중…', async () => {
    const c = await getCreds(); const r = await syncSave(c);
    st('서버에 저장했습니다. ' + new Date(r.updatedAt).toLocaleString()); showToast('서버에 저장했어요.');
  }));
  $('#btn-sy-load').addEventListener('click', () => busy('불러오는 중…', async () => {
    const c = await getCreds();
    const r = await vaultCall({ action: 'load', id: c.id, token: c.token });
    const box = JSON.parse(r.data);
    let plain;
    try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, c.aesKey, unb64(box.ct)); }
    catch (e) { throw new Error('복호화에 실패했습니다. 비밀번호를 확인하세요.'); }
    localStorage.setItem(LS_SETTINGS, new TextDecoder().decode(plain));
    try { sessionStorage.setItem('naiComic.syncMsg', '서버에서 설정을 불러왔습니다. (' + new Date(r.updatedAt).toLocaleString() + ' 저장본)'); } catch (e) { /* ignore */ }
    location.reload();
  }));
  $('#btn-sy-del').addEventListener('click', () => busy('삭제하는 중…', async () => {
    if (!(await uiConfirm({ title: '서버 보관본 삭제', message: '서버에 보관된 설정을 지웁니다. 이 브라우저의 설정은 그대로 남습니다. 계속할까요?', okText: '삭제', danger: true }))) { st(''); return; }
    const c = await getCreds(); await vaultCall({ action: 'delete', id: c.id, token: c.token });
    st('서버 보관본을 삭제했습니다.'); showToast('서버 보관본을 삭제했어요.');
  }));
  $('#sy-auto').addEventListener('change', async e => {
    if (!e.target.checked) return;
    try { await getCreds(); st('자동 저장을 켰습니다. 새로고침하면 다시 켜야 합니다.'); scheduleAutoSync(); }
    catch (err) { e.target.checked = false; st(err.message, true); }
  });
  try { const m = sessionStorage.getItem('naiComic.syncMsg'); if (m) { st(m); sessionStorage.removeItem('naiComic.syncMsg'); $('#settings-details').open = true; } } catch (e) { /* ignore */ }
}

/* ===== 백업 ===== */
function settingsForBackup(withKeys) {
  const s = JSON.parse(JSON.stringify(settings));
  if (!withKeys) { s.naiKey = ''; Object.values(s.llm || {}).forEach(v => { v.key = ''; }); }
  return s;
}
const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };
function initBackup() {
  const st = (t, err) => setStatus('#bk-status', t, err);
  $('#btn-bk-settings').addEventListener('click', () => {
    const data = { kind: 'nai-comic-backup', version: 1, settings: settingsForBackup($('#bk-keys').checked) };
    download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `nai-comic-settings-${stamp()}.json`);
    st('설정 백업 파일을 저장했습니다.');
  });
  $('#btn-bk-project').addEventListener('click', async () => {
    st('이미지를 묶는 중…');
    const images = {};
    for (const pg of project.pages) for (const p of pg.panels) {
      try { const rec = await idbGet(imgKey(p.id)); if (rec && rec.blob) images[p.id] = { data: await blobToDataUrl(rec.blob), seed: rec.seed }; } catch (e) { /* ignore */ }
    }
    const data = { kind: 'nai-comic-backup', version: 1, settings: settingsForBackup($('#bk-keys').checked), project, images };
    if ($('#bk-fonts').checked) {
      data.fonts = [];
      try { for (const f of await fontGetAll()) data.fonts.push({ name: f.name, file: f.file, data: await blobToDataUrl(new Blob([f.buf])) }); } catch (e) { console.warn(e); }
    }
    download(new Blob([JSON.stringify(data)], { type: 'application/json' }), `nai-comic-project-${stamp()}.json`);
    st(`작업 백업 파일을 저장했습니다. (이미지 ${Object.keys(images).length}장${data.fonts ? ', 폰트 ' + data.fonts.length + '개' : ''})`);
  });
  $('#btn-bk-load').addEventListener('click', () => $('#bk-file').click());
  $('#bk-file').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let data;
    try { data = JSON.parse(await f.text()); } catch (err) { st('백업 파일을 읽지 못했습니다.', true); return; }
    if (!data || data.kind !== 'nai-comic-backup') { st('이 앱의 백업 파일이 아닙니다.', true); return; }
    if (data.project && project.pages.length && !(await uiConfirm({ title: '백업 불러오기', message: '지금 작업을 백업 파일의 작업으로 바꿉니다. 계속할까요?', okText: '바꾸기', danger: true }))) return;
    if (data.settings) {
      const keep = { nai: settings.naiKey, llm: Object.fromEntries(Object.entries(settings.llm).map(([k, v]) => [k, v.key])) };
      localStorage.setItem(LS_SETTINGS, JSON.stringify(data.settings));
      const ns = loadSettings();
      if (!ns.naiKey) ns.naiKey = keep.nai;
      Object.keys(ns.llm).forEach(k => { if (!ns.llm[k].key && keep.llm[k]) ns.llm[k].key = keep.llm[k]; });
      settings = ns; saveSettings();
    }
    for (const f of (data.fonts || [])) {
      try { const buf = await (await (await fetch(f.data)).blob()).arrayBuffer(); await fontPut(f.name, { name: f.name, buf, file: f.file }); } catch (err) { console.warn(err); }
    }
    if (data.project && Array.isArray(data.project.pages)) {
      project = normProject(data.project); saveProjectNow();
      for (const [pid, rec] of Object.entries(data.images || {})) {
        try { const blob = await (await fetch(rec.data)).blob(); await idbPut(imgKey(pid), { blob, seed: rec.seed }); } catch (err) { console.warn(err); }
      }
    }
    location.reload();
  });
}
/* ===== 내 폰트 (설치된 폰트 / 파일 올리기) ===== */
/* 폰트 파일은 이 브라우저(IndexedDB)에만 저장되고 어디로도 전송되지 않는다. */
function isFontInstalled(name) {
  const c = document.createElement('canvas').getContext('2d');
  const txt = 'mWiI1가나다라마바사 한글 ABC', q = n => n.replace(/"/g, '');
  return ['monospace', 'serif', 'sans-serif'].some(base => {
    c.font = `64px ${base}`; const a = c.measureText(txt).width;
    c.font = `64px "${q(name)}", ${base}`; return c.measureText(txt).width !== a;
  });
}
async function registerUpFont(rec) {
  const ff = new FontFace(rec.name, rec.buf);
  await ff.load(); document.fonts.add(ff);
}
async function loadUploadedFonts() {
  upFonts = [];
  try {
    for (const rec of await fontGetAll()) {
      try { await registerUpFont(rec); upFonts.push({ name: rec.name, size: rec.buf.byteLength }); } catch (e) { console.warn('폰트 로드 실패', rec.name, e); }
    }
  } catch (e) { console.warn(e); }
}
function refreshFontSelects() {
  const sf = $('#s-sfxFont'); if (sf) sf.innerHTML = fontOptionsHtml(project.sfxFont || '', '기본 (Noto Sans KR 굵게)');
  project.pages.forEach((_, pi) => { if (sel && sel.pi === pi) refreshSelBox(pi); });
  renderMyFonts();
}
function renderMyFonts() {
  const box = $('#myfont-list'); if (!box) return;
  const rows = [
    ...(settings.localFonts || []).map((n, i) => `<li><span class="mf-name" style="font-family:'${esc(n)}','Noto Sans KR',sans-serif">${esc(n)}</span><span class="mf-tag">내 PC</span><button type="button" class="small danger" data-mf="local" data-i="${i}">삭제</button></li>`),
    ...upFonts.map((f, i) => `<li><span class="mf-name" style="font-family:'${esc(f.name)}','Noto Sans KR',sans-serif">${esc(f.name)}</span><span class="mf-tag">파일 ${(f.size / 1024).toFixed(0)}KB</span><button type="button" class="small danger" data-mf="up" data-i="${i}">삭제</button></li>`),
  ];
  box.innerHTML = rows.join('') || '<li class="note">추가한 폰트가 없습니다.</li>';
}
function initMyFonts() {
  const st = (t, err) => setStatus('#myfont-status', t, err);
  renderMyFonts();
  const input = $('#myfont-name');
  const check = () => {
    const n = input.value.trim(); if (!n) { st('폰트 이름을 입력하세요.', true); return null; }
    const ok = isFontInstalled(n); st(ok ? `"${n}": 사용 가능` : `"${n}": 찾을 수 없음 (이 PC에 설치·활성화되어 있어야 합니다)`, !ok); return ok ? n : null;
  };
  $('#btn-myfont-check').addEventListener('click', check);
  $('#btn-myfont-add').addEventListener('click', () => {
    const n = check(); if (!n) return;
    if (!settings.localFonts.includes(n)) { settings.localFonts.push(n); saveSettings(); }
    input.value = ''; refreshFontSelects(); st(`"${n}"을(를) 글꼴 목록에 추가했습니다.`);
  });
  $('#myfont-file').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!/\.(ttf|otf|woff2?)$/i.test(f.name)) { st('.ttf .otf .woff .woff2 파일만 올릴 수 있습니다.', true); return; }
    if (f.size > 30 * 1024 * 1024) { st('파일이 너무 큽니다 (30MB 이하).', true); return; }
    const name = (f.name.replace(/\.[^.]+$/, '').replace(/["'\\<>]/g, '').trim() || 'MyFont').slice(0, 60);
    try {
      const buf = await f.arrayBuffer();
      const rec = { name, buf, file: f.name };
      await registerUpFont(rec);   // 깨진 파일이면 여기서 실패
      await fontPut(name, rec);
      upFonts = upFonts.filter(u => u.name !== name); upFonts.push({ name, size: buf.byteLength });
      refreshFontSelects(); drawAll(); st(`"${name}" 폰트를 올렸습니다. 이 브라우저에만 저장됩니다.`);
    } catch (err) { console.error(err); st('폰트를 읽지 못했습니다: ' + err.message, true); }
  });
  $('#myfont-list').addEventListener('click', async e => {
    const b = e.target.closest('[data-mf]'); if (!b) return;
    const i = Number(b.dataset.i);
    if (b.dataset.mf === 'local') settings.localFonts.splice(i, 1), saveSettings();
    else {
      const f = upFonts[i]; if (!f) return;
      try { await fontDel(f.name); } catch (err) { console.warn(err); }
      for (const ff of Array.from(document.fonts)) if (ff.family.replace(/["']/g, '') === f.name) document.fonts.delete(ff);
      upFonts.splice(i, 1);
    }
    refreshFontSelects(); drawAll();
  });
}

/* ===== 스타일 프리셋 ===== */
function initStylePresets() {
  const sel_ = $('#sp-list'), st = (t, err) => setStatus('#sp-status', t, err);
  const render = (keep) => {
    sel_.innerHTML = settings.stylePresets.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('') || '<option value="">(저장된 프리셋 없음)</option>';
    if (keep !== undefined && settings.stylePresets[keep]) sel_.value = String(keep);
    $$('[data-sp]').forEach(b => { if (b.dataset.sp !== 'save' && b.dataset.sp !== 'clear') b.disabled = !settings.stylePresets.length; });
  };
  const cur = () => settings.stylePresets[Number(sel_.value)];
  render();
  $('#sp-box').addEventListener('click', async e => {
    const act = e.target.dataset.sp; if (!act) return;
    if (act === 'save') {
      const name = ((await uiPrompt({ title: '스타일 프리셋 저장', label: '프리셋 이름', value: '스타일 ' + (settings.stylePresets.length + 1), okText: '저장' })) || '').trim(); if (!name) return;
      settings.stylePresets.push({ name, positive: settings.style, negative: settings.neg }); saveSettings(); render(settings.stylePresets.length - 1); st(`"${name}" 저장됨`);
    } else if (act === 'apply') {
      const p = cur(); if (!p) return;
      settings.style = p.positive || ''; settings.neg = p.negative || ''; $('#s-style').value = settings.style; $('#s-neg').value = settings.neg; saveSettings(); st(`"${p.name}" 적용됨`);
    } else if (act === 'rename') {
      const p = cur(); if (!p) return;
      const name = ((await uiPrompt({ title: '이름 변경', label: '새 이름', value: p.name, okText: '변경' })) || '').trim(); if (!name) return;
      p.name = name; saveSettings(); render(Number(sel_.value)); st('이름을 바꿨습니다.');
    } else if (act === 'delete') {
      const p = cur(); if (!p || !(await uiConfirm({ title: '프리셋 삭제', message: `"${p.name}" 프리셋을 삭제할까요?`, okText: '삭제', danger: true }))) return;
      settings.stylePresets.splice(Number(sel_.value), 1); saveSettings(); render(); st('삭제했습니다.');
    } else if (act === 'clear') {
      if (!(await uiConfirm({ title: '프롬프트 비우기', message: '현재 스타일/네거티브 프롬프트를 비웁니다. (저장된 프리셋은 그대로) 계속할까요?', okText: '비우기', danger: true }))) return;
      settings.style = ''; settings.neg = ''; $('#s-style').value = ''; $('#s-neg').value = ''; saveSettings(); st('비웠습니다.');
    }
  });
}

function renderCharSettings() {
  const box = $('#char-list');
  box.innerHTML = settings.chars.map((c, i) => `
    <div class="char-item" data-i="${i}">
      <div class="head"><label>이름<input type="text" data-cf="name" value="${esc(c.name)}"></label>
      <button type="button" class="small danger" data-cdel="${i}">삭제</button></div>
      <label>외형 프롬프트<textarea data-cf="prompt" rows="4">${esc(c.prompt)}</textarea></label>
    </div>`).join('') || '<p class="note">아직 캐릭터 프리셋이 없습니다. "캐릭터 추가"를 눌러 이름과 외형 프롬프트를 등록하면 컷마다 고를 수 있어요. (없어도 쓸 수 있습니다.)</p>';
}
function bindCharEvents() {
  const box = $('#char-list');
  box.addEventListener('input', e => {
    const f = e.target.dataset.cf; if (!f) return;
    const i = Number(e.target.closest('.char-item').dataset.i);
    const old = settings.chars[i].name;
    settings.chars[i][f] = e.target.value;
    if (f === 'name') {
      project.pages.forEach(pg => pg.panels.forEach(p => { p.characters = p.characters.map(n => n === old ? e.target.value : n); }));
      saveProject();
    }
    saveSettings();
  });
  box.addEventListener('change', e => { if (e.target.dataset.cf === 'name') renderStory(); });
  box.addEventListener('click', async e => {
    const i = e.target.dataset.cdel; if (i === undefined) return;
    if (!(await uiConfirm({ title: '캐릭터 삭제', message: '이 캐릭터 프리셋을 삭제할까요?', okText: '삭제', danger: true }))) return;
    settings.chars.splice(Number(i), 1); saveSettings(); renderCharSettings(); renderStory();
  });
}

/* ===== 대본 분량 추정 =====
   장면 묘사 줄, [배경], [인서트] 줄을 한 컷으로 센다. 대사·효과음·캡션·연출 메모는 컷에 붙는다. */
function estimateBeats(script) {
  const lines = String(script || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let beats = 0, scenes = 0, dlg = 0, inCast = false;
  for (const l of lines) {
    if (/^\[(인물|등장인물|캐릭터)\]/.test(l)) { inCast = true; continue; }
    if (inCast) { if (/^#/.test(l)) inCast = false; else continue; }
    if (/^#\s*\d|^#{1,3}\s/.test(l)) { scenes++; continue; }
    if (/^---+$/.test(l)) continue;
    if (/^[—–-]{1,2}\s*.+\s*[—–-]{1,2}$/.test(l)) continue;           // — 효과음 —
    if (/^\[(캡션|연출)/.test(l)) continue;
    if (/^\[\s*\d+\s*(페이지|p|P)(?![A-Za-z])/.test(l)) continue;          // [1페이지 / 1~5컷] 같은 구분 줄
    if (/^\[(배경|인서트)/.test(l)) { beats++; continue; }
    if (/^[^"“:：]{1,20}(\([^)]*\))?\s*[:：]\s*["“]/.test(l)) { dlg++; continue; }   // 이름 (행동) : "대사"
    beats++;
  }
  return { beats, scenes, dlg };
}
function pagesFor(beats) { return { lo: Math.max(1, Math.ceil(beats / 6)), hi: Math.max(1, Math.ceil(beats / 4.5)), rec: clamp(Math.ceil(beats / 5), 1, 20) }; }
function recFor(beats, wt) { return wt ? clamp(beats, 1, 60) : pagesFor(beats).rec; }
function updateBeatHint() {
  const el = $('#beat-hint'); if (!el) return;
  const e = estimateBeats(project.script), wt0 = project.format === 'webtoon';
  document.querySelectorAll('.rec-btn').forEach(bn => {
    const isWt = bn.dataset.rec === 'panels', cur = Number(isWt ? project.panelCount : project.pageCount) || 0, r = recFor(e.beats, isWt);
    bn.hidden = !e.beats || isWt !== wt0;
    bn.textContent = `추천 ${r}${isWt ? '컷' : '페이지'}`;
    bn.classList.toggle('on', cur === r);
    bn.setAttribute('aria-label', `추천 ${isWt ? '컷' : '페이지'} 수 ${r}로 설정`);
  });
  if (!e.beats) { el.hidden = true; return; }
  el.hidden = false; el.classList.remove('warn');
  if (project.format === 'webtoon') {
    el.textContent = `대본 기준 약 ${e.beats}컷${e.scenes ? ` · 장면 ${e.scenes}개` : ''} · 대사 ${e.dlg}줄.`;
    if ((Number(project.panelCount) || 12) < e.beats * 0.85) el.classList.add('warn');
  } else {
    const r = pagesFor(e.beats);
    el.textContent = `대본 기준 약 ${e.beats}컷${e.scenes ? ` · 장면 ${e.scenes}개` : ''} · 대사 ${e.dlg}줄 → 페이지당 4~6컷이면 ${r.lo === r.hi ? r.lo : `${r.lo}~${r.hi}`}페이지예요.`;
    if ((Number(project.pageCount) || 2) < r.lo) el.classList.add('warn');
  }
}

/* 숫자 입력: 브라우저 기본 화살표 대신 − 값 + 스테퍼 */
function initSteppers() {
  document.querySelectorAll('input[type=number][data-stepper]').forEach(inp => {
    if (inp.parentElement.classList.contains('stepper')) return;
    const wrap = document.createElement('span'); wrap.className = 'stepper';
    const mk = (d, label, path) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'st-btn'; b.dataset.d = d; b.setAttribute('aria-label', label);
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`; return b; };
    const minus = mk(-1, '줄이기', 'M6 12h12'), plus = mk(1, '늘리기', 'M6 12h12M12 6v12');
    inp.parentNode.insertBefore(wrap, inp); wrap.append(minus, inp, plus);
    const step = () => Number(inp.step) || 1;
    const sync = () => { const v = Number(inp.value), mn = inp.min === '' ? -Infinity : Number(inp.min), mx = inp.max === '' ? Infinity : Number(inp.max); minus.disabled = v <= mn; plus.disabled = v >= mx; };
    const bump = d => {
      const mn = inp.min === '' ? -Infinity : Number(inp.min), mx = inp.max === '' ? Infinity : Number(inp.max);
      inp.value = clamp((Number(inp.value) || 0) + d * step(), mn, mx);
      inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); sync();
    };
    let timer = null;
    const stop = () => { clearTimeout(timer); clearInterval(timer); timer = null; };
    [minus, plus].forEach(b => {
      b.addEventListener('click', e => { e.preventDefault(); if (b._held) { b._held = false; return; } bump(Number(b.dataset.d)); });
      b.addEventListener('pointerdown', () => { stop(); timer = setTimeout(() => { b._held = true; timer = setInterval(() => bump(Number(b.dataset.d)), 90); }, 450); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => { if (timer) { const held = b._held; stop(); if (held) setTimeout(() => { b._held = false; }, 0); } }));
    });
    inp.addEventListener('input', sync); inp.addEventListener('change', sync);
    // 값을 코드에서 바꿔도 버튼 상태가 맞게
    const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    Object.defineProperty(inp, 'value', { get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); sync(); } });
    sync();
  });
}

/* ===== 대본 입력 ===== */
function bindInput() {
  initSteppers();
  // 대본 비우기 (내용이 있을 때만 보임)
  const clr = $('#btn-clear-script'), sc0 = $('#in-script');
  const syncClr = () => { clr.hidden = !sc0.value.trim(); };
  sc0.addEventListener('input', syncClr);
  clr.addEventListener('click', async () => {
    const prev = sc0.value;
    sc0.value = ''; sc0.dispatchEvent(new Event('input', { bubbles: true })); sc0.focus();
    showToast('대본을 비웠어요.', '되돌리기', () => { sc0.value = prev; sc0.dispatchEvent(new Event('input', { bubbles: true })); });
  });
  setTimeout(syncClr, 0);
  const map = { 'in-script': 'script', 'in-pages': 'pageCount', 'in-panels': 'panelCount', 'in-range': 'range', 'in-extra': 'extra' };
  Object.entries(map).forEach(([id, k]) => {
    const el = $('#' + id); el.value = project[k] ?? '';
    el.addEventListener('input', () => { project[k] = el.type === 'number' ? Number(el.value) : el.value; saveProject(); updateBeatHint(); });
  });
  const fmt = $('#in-format'); fmt.value = project.format;
  fmt.addEventListener('change', () => { project.format = fmt.value; saveProject(); applyFormatUI(); updateBeatHint(); });
  updateBeatHint();
  document.querySelectorAll('.rec-btn').forEach(bn => bn.addEventListener('click', e => {
    e.preventDefault();
    const isWt = bn.dataset.rec === 'panels', r = recFor(estimateBeats(project.script).beats, isWt);
    if (isWt) { project.panelCount = r; $('#in-panels').value = r; } else { project.pageCount = r; $('#in-pages').value = r; }
    saveProject(); updateBeatHint();
  }));
  const ww = $('#in-wwidth'); ww.value = project.webtoonW;
  ww.addEventListener('change', async () => {
    const v = clamp(Math.round(Number(ww.value) || 800), 690, 1080); ww.value = v; project.webtoonW = v; saveProject();
    const pg = project.pages[0];
    if (isWT(pg) && pg.width !== v) {
      if (!(await uiConfirm({ title: '캔버스 너비 변경', message: '이미 만든 웹툰의 캔버스 너비를 바꾸면 말풍선 위치가 초기화됩니다. 계속할까요?', okText: '바꾸기', danger: true }))) { ww.value = pg.width; project.webtoonW = pg.width; saveProject(); return; }
      pg.width = v; resetOverlays(0); saveProjectNow(); renderStory(); renderCompose();
    }
  });
  const sl = $('#ex-slice'); sl.value = String(project.sliceH || 1280);
  sl.addEventListener('change', () => { project.sliceH = Number(sl.value); saveProject(); });
  applyFormatUI();
  const sf = $('#s-sfxFont');
  sf.innerHTML = fontOptionsHtml(project.sfxFont || '', '기본 (Noto Sans KR 굵게)');
  const loadPrev = () => loadAllFontCss();
  sf.addEventListener('pointerdown', loadPrev); sf.addEventListener('focus', loadPrev);
  sf.addEventListener('change', () => { project.sfxFont = sf.value; saveProject(); ensureOvFonts([], sf.value); });
  $('#ex-folder').value = project.folder || '';
  $('#ex-folder').addEventListener('input', e => { project.folder = e.target.value; saveProject(); });
  // 파일 형식 (WebP / PNG / JPG)
  const syncExFmt = () => $$('[data-exfmt]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.exfmt === exFmt())));
  $$('[data-exfmt]').forEach(b => b.addEventListener('click', () => {
    project.exFmt = b.dataset.exfmt; saveProject(); syncExFmt(); updateExportUI();
    if (curPage >= 0 && project.pages[curPage]) $('#btn-page-jpg').textContent = isWT(project.pages[curPage]) ? `긴 ${EXT_UP()}로 저장` : `이 페이지 ${EXT_UP()}`;
    $$('#ex-preview figcaption').forEach((f, i) => { if (!isWT(project.pages[i])) f.textContent = `p${pad2(i + 1)}.${exExt()}`; });
  }));
  syncExFmt();
  $('#in-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; loadScriptFile(f); });
  $('#btn-split').addEventListener('click', splitScript);
}
function applyFormatUI() {
  const wt = project.format === 'webtoon';
  $$('.fmt-page').forEach(e => { e.hidden = wt; });
  $$('.fmt-wt').forEach(e => { e.hidden = !wt; });
  updateExportUI();
}
function updateExportUI() {
  const wt = isWT(project.pages[0]);
  $$('.exp-wt').forEach(e => { e.hidden = !wt; });
  $('#btn-zip').textContent = wt ? `ZIP 다운로드 (조각 ${EXT_UP()})` : 'ZIP 다운로드';
}
function setStatus(sel_, msg, err) { const el = $(sel_); el.textContent = msg; el.classList.toggle('err', !!err); }

/* ===== LLM 모델 목록 불러오기 ===== */
async function loadLlmModels(quiet) {
  const p = settings.llmProvider, c = settings.llm[p], st = (t, err) => setStatus('#llm-status', t, err);
  if (!c.key) { if (!quiet) st('먼저 API 키를 넣으세요.', true); return; }
  const btn = $('#btn-llm-models'); btn.disabled = true; st('모델 목록을 불러오는 중...');
  try {
    let ids = [];
    if (p === 'gemini') {
      let token = '', n = 0;
      do {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200${token ? '&pageToken=' + encodeURIComponent(token) : ''}`, { headers: { 'x-goog-api-key': c.key } });
        if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 160)}`);
        const j = await r.json();
        ids.push(...(j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, '')));
        token = j.nextPageToken || ''; n++;
      } while (token && n < 5);
      ids = ids.filter(id => /gemini|gemma/i.test(id) && !/embedding|tts|image|audio|live|robotics/i.test(id));
    } else if (p === 'anthropic') {
      const r = await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 160)}`);
      ids = ((await r.json()).data || []).map(m => m.id);
    } else {
      let base = { openai: 'https://api.openai.com/v1', openrouter: 'https://openrouter.ai/api/v1' }[p];
      if (p === 'custom') base = (c.base || '').replace(/\/+$/, '');
      if (!base) throw new Error('Base URL을 먼저 넣으세요.');
      const r = await fetch(base + '/models', { headers: { Authorization: 'Bearer ' + c.key } });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 160)}`);
      ids = ((await r.json()).data || []).map(m => m.id);
      if (p === 'openai') ids = ids.filter(id => /^(gpt|o\d|chatgpt)/i.test(id) && !/audio|realtime|transcribe|tts|image|search|embedding/i.test(id));
    }
    ids = [...new Set(ids)].sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
    if (!ids.length) throw new Error('쓸 수 있는 모델이 없어요.');
    $('#dl-llm-models').innerHTML = ids.map(id => `<option value="${esc(id)}">`).join('');
    const pick = $('#s-llmPick');
    pick.innerHTML = `<option value="">모델 ${ids.length}개</option>` + ids.map(id => `<option value="${esc(id)}" ${id === c.model ? 'selected' : ''}>${esc(id)}</option>`).join('');
    $('#lbl-llmPick').hidden = false;
    st(`모델 ${ids.length}개를 불러왔어요.` + (ids.includes(c.model) ? '' : ` 지금 모델(${c.model || '없음'})은 목록에 없어요.`), !ids.includes(c.model));
  } catch (e) {
    st('모델을 불러오지 못했어요: ' + e.message + (/401|403|API key|permission/i.test(e.message) ? ' (키를 확인하세요)' : ''), true);
  } finally { btn.disabled = false; }
}

/* ===== 콘티 작성 가이드 ===== */
const GUIDE_EXAMPLE = `[인물]
하늘: 여자, 17살, 어깨까지 오는 검은 단발, 갈색 눈, 여름 교복(흰 블라우스, 남색 리본, 남색 치마), 손목에 하늘색 머리끈
도윤: 남자, 17살, 살짝 뻗친 밤색 머리, 졸린 눈매, 교복 셔츠 소매를 걷음, 넥타이 느슨하게, 이어폰 한쪽

#1. 학교 옥상 / 방과 후

[배경] 장마가 끝난 하늘. 젖은 옥상 바닥에 하늘이 비친다.

[캡션] 장마가 끝난 첫날.

바람에 걸린 현수막이 펄럭인다. 하늘이 난간에 기대 운동장을 내려다본다.

— 끼익 —

옥상 철문이 열린다. 숨을 몰아쉬는 도윤이 문틀을 붙잡는다.

도윤 (헉헉대며) : "너… 또 여기 있었냐."

하늘 (돌아보지 않고) : "늦었잖아."

[인서트] 도윤의 손에 들린 우유 두 개.

하늘 : "딸기 아니면 안 먹는다니까."

도윤 (속으로) : "……바나나다."

[연출: 흐려지며 전환]

#2. 운동장 / 같은 시각

축구공이 철망에 부딪혀 튀어 오른다.

— 철컹 —

공을 쫓던 1학년이 옥상을 올려다본다. 난간 위로 두 사람의 그림자가 겹친다.`;
const GUIDE_PROMPT = `너는 만화·웹툰 콘티 작가이자 연출가야. 아래 정보로 [페이지 만화 2페이지 / 세로 웹툰 15컷] 분량의 콘티를 써 줘.

[작품 정보]
- 제목: [제목]
- 장르와 분위기: [예: 학원 로맨스, 밝고 잔잔함]
- 시대·배경: [예: 현대 한국의 고등학교]
- 등장인물: [이름 - 나이, 성격, 말투, 외형과 옷차림] (여러 명이면 줄을 나눠서)
- 이번 화 줄거리: [3~5문장]

[형식 규칙 - 꼭 지켜 줘]
0. 맨 위에 [인물] 줄을 두고, 그 아래에 인물마다 "이름: 성별, 나이대, 머리 모양과 색, 눈 색, 체형, 옷차림, 장신구나 특징" 한 줄씩 쓴다. 이번 화에서 입는 옷 기준으로, 그림으로 그릴 수 있는 것만 쓴다 (성격은 빼고).
1. 장면마다 "#번호. 장소 / 시간" 한 줄로 시작한다. 장소나 시간이 바뀌면 새 장면이다.
2. 장면 첫머리에는 공간을 보여 주는 "[배경] 묘사" 줄을 둔다.
3. 지문은 눈에 보이는 행동과 구도만 짧게 쓴다. 한 줄이 한 컷 분량이다. 클로즈업, 부감, 뒷모습 같은 카메라 표현을 섞는다.
4. 물건이나 손처럼 강조할 부분은 "[인서트] 묘사"로 따로 쓴다.
5. 효과음은 "— 효과음 —" 형식으로 따로 한 줄에 쓴다.
6. 대사는 이름 (행동) : "대사" 형식. 한 컷에 대사는 1~2개만. 외침·속마음·속삭임·전화는 (외치며) (속으로) (속삭이며) (전화로)처럼 행동에 적는다.
7. 시간이나 장소 안내는 "[캡션] 문장", 회상·암전·집중선·흐려지며 전환 같은 연출은 "[연출: 내용]"으로 쓴다.
8. 인물 이름은 위 등장인물 이름을 그대로 쓴다.
9. 장면 전환과 시간 흐름이 자연스럽고, 감정이 커지는 순간에는 반응 컷과 여백(침묵)을 둔다. 마지막 컷은 다음 화가 궁금해지게 끝낸다.
10. 맞춤법과 문장 부호를 지키되, 인물의 말투(사투리, 아기 말투 등)는 일부러 살린다.
11. 콘티 말고 다른 설명이나 해설은 쓰지 않는다.`;
/* RP OOC: {{user}}(PC)를 어떻게 보여 줄지에 따라 세 가지 */
const RP_FMT = `형식은 이렇게 맞춰 줘.
[인물]
이름: 성별, 나이대, 머리, 눈, 체형, 이 장면의 옷차림, 특징 ({PCLINE}근거 없는 건 빼고)

#1. 장소 / 시간
[배경] 공간을 보여 주는 첫 컷
보이는 것만 쓴 지문 한 줄 = 한 컷 (클로즈업, 부감, 뒷모습 같은 카메라 표현 섞어서)
[인서트] 손이나 물건처럼 강조할 부분
— 효과음 —
이름 (행동) : "대사"   ← 한 컷에 대사 1~2개. 외침·속마음·속삭임은 (외치며) (속으로) (속삭이며)
[캡션] 시간이나 장소 안내
[연출: 회상 / 암전 / 집중선 / 흐려지며 전환]]`;
const RP_HEAD = `[OOC: RP를 잠시 멈추고, 지금까지의 이야기를 만화 콘티로 옮겨 줘. 확인 멘트나 해설 없이 콘티만 써 주고, 다 쓰면 RP는 이어 가지 마.

다룰 범위는 [가장 최근 장면], 분량은 [세로 웹툰 15컷 / 페이지 만화 3페이지]로 해 줘.

로그에 있었던 일만 옮겨. 분량이 남는다고 사건이나 대사를 새로 만들지 말고, 사건이 넘치면 덜 중요한 부분은 줄이고 건너뛴 시간은 캡션으로 알려 줘.`;
const RP_STYLE = `소설처럼 쓴 문장(속마음, 비유, 분위기)은 그대로 옮기지 말고 그림으로 보이게 바꿔 줘. 표정, 몸짓, 구도, 빛으로 보여 주거나 짧은 캡션으로. 대사는 원래 말투를 살리되 길면 뜻을 해치지 않게 한두 문장으로 줄여. 한 컷에는 인물 둘까지, 동작은 하나만 담아 줘. 감정이 크게 흔들리는 대사 뒤에는 말 없는 반응 컷을 하나 두고, 비슷한 구도가 계속 이어지지 않게 해 줘. 노골적이거나 잔인한 장면은 손, 그림자, 뒷모습, 암전처럼 돌려서 보여 줘.`;
const RP_VARIANTS = {
  appear: {
    label: '등장',
    note: '{{user}}도 다른 인물처럼 컷에 나와요.',
    body: `{{user}}도 한 명의 인물로 컷에 그려 줘. {{user}}의 말과 행동은 로그에 나온 것만 쓰고, 속마음은 로그에 적힌 경우에만 (속으로)로 써. 대사에서 {{user}}의 이름은 {{user}} 그대로 써.`,
    pc: '{{user}} 포함, ',
  },
  pov: {
    label: '1인칭',
    note: '{{user}}의 눈으로 본 장면이에요. 얼굴은 안 나오고 손이나 발 정도만 보여요.',
    body: `모든 컷을 {{user}}의 눈으로 본 1인칭 시점으로 그려 줘. {{user}}의 얼굴과 몸은 화면에 나오지 않고, 필요하면 화면 아래쪽에 손이나 발, 들고 있는 물건만 보이게 해. 다른 인물은 {{user}}를 바라보니까 화면(독자) 쪽을 보게 하고, 지문에 "1인칭 시점"을 적어 줘. {{user}}의 대사는 {{user}} (화면 밖) : "대사" 로 쓰고, 로그에 나온 말만 써. {{user}}의 속마음은 로그에 적힌 경우에만 [캡션]으로 짧게 넣어.`,
    pc: '{{user}}는 빼고, ',
  },
  absent: {
    label: '미등장',
    note: '{{user}}는 화면에도 대사에도 나오지 않고, 다른 인물만 보여 줘요.',
    body: `{{user}}는 컷에 그리지 말고 대사도 넣지 마. 다른 인물의 행동과 반응만으로 장면을 보여 줘. {{user}}가 한 말이나 행동이 꼭 필요하면 그걸 듣고 보는 인물의 표정, 시선, 대답으로 드러내고, 그래도 부족하면 짧은 [캡션]으로만 알려 줘. {{user}}가 있던 자리는 빈 의자, 내민 손을 잡는 다른 인물의 손처럼 화면 밖에 있는 걸로 처리해.`,
    pc: '{{user}}는 빼고, ',
  },
};
const rpPrompt = k => [RP_HEAD, RP_VARIANTS[k].body, RP_STYLE, RP_FMT.replace('{PCLINE}', RP_VARIANTS[k].pc)].join('\n\n');

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { /* ignore */ } ta.remove(); return ok;
  }
}
function bindGuide() {
  $('#guide-example').textContent = GUIDE_EXAMPLE;
  $('#guide-prompt').textContent = GUIDE_PROMPT;
  const setRp = k => {
    $('#guide-rp').textContent = rpPrompt(k);
    $$('[data-rpv]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.rpv === k)));
  };
  $$('[data-rpv]').forEach(b => b.addEventListener('click', () => setRp(b.dataset.rpv)));
  setRp('appear');
  const g = $('#guide');
  let opener = null;
  const close = () => {
    if (g.hidden) return;
    document.removeEventListener('keydown', onKey, true);
    const done = () => { g.hidden = true; g.classList.remove('closing'); document.body.classList.remove('modal-open'); };
    if (reducedMotion()) done(); else { g.classList.add('closing'); setTimeout(done, 180); }
    try { opener && opener.focus(); } catch (e) { /* ignore */ }
  };
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') {
      const f = $$('button,a[href]', g).filter(x => !x.disabled && x.offsetParent !== null), a = f[0], b = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); }
      else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
    }
  }
  const open = () => { opener = document.activeElement; g.hidden = false; document.body.classList.add('modal-open'); document.addEventListener('keydown', onKey, true); requestAnimationFrame(() => $('#guide-close').focus()); };
  $('#btn-guide').addEventListener('click', open);
  $('#guide-close').addEventListener('click', close);
  g.addEventListener('pointerdown', e => { if (e.target === g) close(); });
  window.__openGuide = open;
  g.addEventListener('click', async e => {
    const t = e.target.closest('[data-gtab]');
    if (t) {
      $$('[data-gtab]', g).forEach(b => b.setAttribute('aria-selected', b === t ? 'true' : 'false'));
      $$('.gpanel', g).forEach(pn => { pn.hidden = pn.dataset.gp !== t.dataset.gtab; });
      return;
    }
    const c = e.target.closest('[data-copy]');
    if (c) {
      const ok = await copyText(document.getElementById(c.dataset.copy).textContent);
      const old = c.textContent; c.textContent = ok ? '복사했어요' : '복사 실패'; setTimeout(() => { c.textContent = old; }, 1600);
      if (ok) showToast('클립보드에 복사했어요.');
      return;
    }
    if (e.target.closest('#btn-use-example')) {
      const sc = $('#in-script');
      if (sc.value.trim() && !(await uiConfirm({ title: '예시 넣기', message: '지금 대본을 예시로 바꿀까요?', okText: '바꾸기', danger: true }))) return;
      sc.value = GUIDE_EXAMPLE; project.script = GUIDE_EXAMPLE; saveProject(); sc.dispatchEvent(new Event('input'));
      close(); showToast('예시를 대본 칸에 넣었어요.');
    }
  });
}
async function loadScriptFile(f) {
  if (!f) return;
  if (!/\.(txt|md|docx)$/i.test(f.name)) { setStatus('#split-status', '.txt 또는 .docx 파일만 불러올 수 있어요.', true); return; }
  try {
    let text;
    if (/\.docx$/i.test(f.name)) {
      const r = await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() });
      text = r.value;
    } else text = await f.text();
    text = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    const sc = $('#in-script');
    if (sc.value.trim() && !(await uiConfirm({ title: '파일 불러오기', message: `지금 대본을 "${f.name}" 내용으로 바꿀까요?`, okText: '바꾸기' }))) return;
    sc.value = text; project.script = text; saveProject(); sc.dispatchEvent(new Event('input'));
    setStatus('#split-status', `${f.name} 불러옴 (${text.length.toLocaleString()}자)`);
    showToast(`${f.name}을(를) 불러왔어요.`);
  } catch (err) { setStatus('#split-status', '파일을 읽지 못했어요: ' + err.message, true); }
}
function bindDrop() {
  const z = $('#drop-zone'); let depth = 0;
  const has = e => Array.from((e.dataTransfer && e.dataTransfer.types) || []).includes('Files');
  z.addEventListener('dragenter', e => { if (!has(e)) return; e.preventDefault(); depth++; z.classList.add('dragging'); });
  z.addEventListener('dragover', e => { if (!has(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  z.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) z.classList.remove('dragging'); });
  z.addEventListener('drop', e => { if (!has(e)) return; e.preventDefault(); depth = 0; z.classList.remove('dragging'); loadScriptFile(e.dataTransfer.files[0]); });
  // 입력 탭 아무 데나 떨어뜨려도 받는다 (브라우저가 파일을 열어 버리는 것 방지)
  window.addEventListener('dragover', e => { if (has(e)) e.preventDefault(); });
  window.addEventListener('drop', e => { if (!has(e)) return; e.preventDefault(); if (curTab === 'input' && !z.contains(e.target)) loadScriptFile(e.dataTransfer.files[0]); });
}

/* ===== LLM ===== */
function templateDescription() {
  return Object.entries(TEMPLATES).map(([id, t]) => {
    const ps = t.boxes.map((b, i) => {
      const ar = boxW(b) / boxH(b);
      return `${i + 1}:${boxW(b)}x${boxH(b)} ${ar > 2 ? 'very wide' : ar > 1.25 ? 'wide' : ar > 0.85 ? 'square' : 'tall'}`;
    }).join(', ');
    return `- "${id}" (${t.boxes.length} panels): ${ps}`;
  }).join('\n');
}
const LLM_COMMON = `Output STRICT JSON only: no markdown fences, no commentary, no trailing commas.

Script format: scene headers "#1. place / time"; narration lines (what is seen); sfx lines "— sfx —"; dialogue "Name (action): "line""; optional tags: [캡션] caption text, [배경] establishing/background shot, [인서트] object close-up, [연출: ...] direction note (e.g. 회상, 슬로모션, 암전, 집중선). Parenthesized actions are acting directions: use them in "prompt"/"note", never in dialogue text.

Language: "note", "shot", "caption", dialogue "text", sfx "text" MUST be Korean. "prompt", "negative_extra" MUST be English.

DIRECTING (think like a pro comic/webtoon director, not a transcriber):
- Open each new location/time with an establishing "background" panel (no characters or tiny figures) unless the script says otherwise.
- Vary shot size and angle every panel: ELS/LS/FS/MS/BS/CU/ECU, eye level / high / low / dutch / POV / OTS. Avoid 3 similar shots in a row.
- Use "insert" panels for meaningful objects/hands/details, "effect" panels for emotional or symbolic beats (silhouette, flashback image, abstract mood), reaction close-ups after important lines.
- Use "text" panels (no image) for silence, time skips, inner monologue or blackout: caption only.
- Leave breathing room: keep plain areas (sky, wall, floor) in the composition and write them as scenery only, e.g. "negative space, plain sky in upper area". NEVER write the words bubble, speech, text, caption, dialogue, letters or sfx in "prompt": NovelAI will draw them.
- Effects: pick only when they serve the beat. fadeBottom/fadeTop = soft transition (webtoon scene change, dream), vignette = tension/intimacy, focus = shock/realization, speed = fast motion, flash = impact/revelation, dark = dread/night/despair, memory = flashback (sepia), soft = dreamy/memory edge.
- Shapes: rect default; slant/slant2 = action, instability, chase; round = memory/dream/cute; none = borderless bleed for mood or big moments.

FIELDS per panel:
- "kind": scene | background | insert | effect | text.
- "characters": names visibly present: preset names {NAMES}, or names defined in the script's [인물] block / new named characters (also listed in top-level "cast"). Extras are described inside "prompt" ("1boy, young scholar"). background/insert/text usually [].
- POV / off-screen: if the script says "1인칭 시점" (first-person view), use "pov" in "prompt" (hands or feet at the bottom edge at most), keep the viewer character out of "characters", and give the others gaze "viewer". A speaker marked (화면 밖) is off-panel: never list them in "characters".
- Top-level "cast": [{"name","prompt"}] for every named character who appears and is NOT a preset ({NAMES}). "prompt" = NovelAI appearance + outfit tags in English, from the [인물] block if present, else inferred from the script (gender tag first: 1boy/1girl/1other, then age look, hair length/style/color, eye color, body, outfit top to bottom, accessories, signature features like horns/tail/wings). No pose, expression, background or lighting. Omit "cast" or use [] if nothing new.
- "char_pos": {"Name":"left|center|right|far-left|far-right"} for 2+ characters, consistent with gaze and blocking.
- "char_act": {"Name":"tags for THIS character only: specific expression (not just smiling: e.g. pouting, teary eyes, smirk, wide-eyed), pose with movement, hand position, held prop"} for every listed character. Per-character details go here, not in "prompt", so NovelAI applies them to the right person (e.g. "pouting, holding crayon, lying on stomach").
- "gaze": {"Name":"at:<Other>|viewer|away|down|up|side|closed|back"} for every listed character. GAZE DIRECTION RULES: the listener looks at the speaker; two people talking look at each other (both at:); gaze must match char_pos (left character looking at right character faces right); keep the 180-degree line across consecutive panels; "viewer" only for direct address, cute eye-catch or a deliberate stare at the reader, never by default; emotion: shame/guilt -> away or down, awe -> up, calm/peace -> closed; OTS foreground character = back. Characters gazing at an object: "down" or "side" plus the object in char_act.
- "prompt": NovelAI V5 scene prompt = booru tags mixed with short English sentences. Order: people tag (solo / duo / 1boy 1girl / no humans / multiple people) -> framing (portrait / upper body / cowboy shot / full body / wide shot) -> angle (from below, from above, from side, dutch angle, pov, over the shoulder) -> what is happening between characters -> props and where hands/objects are -> setting/background -> weather/time -> LIGHTING -> composition (where the plain negative space is, described as scenery) -> palette and mood tags at the very end (e.g. "high contrast, teal-orange palette, quiet rainy evening").
  - Lighting is never generic: name a source and direction (window light, lantern, candle, moonlight, headlights, neon, sunset backlight) plus rim light / backlight / underlight / cast shadows and contrast. Keep the same light color and palette for every panel of one scene; change it only when time or place changes. Match the script's tone (bright and soft for warm daily scenes, hard and dark only when the script is tense).
  - Avoid static, centered, stiff poses: give movement or tilt (leaning, mid-step, turning, reaching, hair/clothes moving, diagonal composition).
  - Weight 1-3 key elements with 1.4::...:: or 1.5::...:: (mostly the key pose/action and the lighting).
  - Never restate outfits or appearance (presets supply them). background: "no humans, scenery" + detailed place. insert: "close-up, still life" + object, shallow depth of field. text: "".
- Do NOT describe preset characters' looks (hair, eyes, outfit): injected from presets. "prompt" holds people count, shot/angle, setting, lighting, composition and the interaction between characters; each character's own expression/pose/gaze goes in "char_act"/"gaze". NO text, letters, speech bubbles or sfx lettering in images.
- Keep continuity: same place = same setting/props/weather/lighting restated in every prompt of that scene (panels are generated independently).
- "negative_extra": extra negative tags, usually "".
- "dialogue": [{"speaker","text","style"}]. "text" copied EXACTLY (never fix spelling, keep baby talk/dialect/ellipses). One entry per line. "style": normal | shout (yelling, panic) | thought (inner thoughts, "(속으로)") | whisper | box (calm monologue/narration in a character's voice) | radio (phone, TV, speaker, machine) | wobbly (fear, cold, crying, shaky) | dark (dark inner voice, menace) | none (soft text without bubble). Default normal.
- "sfx": [{"text"}] copied from sfx lines without dashes, on the panel where the sound happens.
- "caption": place/time box, time skips, narration; "" if none. "caption_style": box | dark | soft | paper | label | place (scene-opening location title) | plain | white. Use "place" for the first caption of a scene.
- "fx": [] or up to 2 of fadeBottom, fadeTop, vignette, focus, speed, flash, dark, memory, soft.
- "shape": rect | slant | slant2 | round | none.
- "bg" (only for kind text): black | white | fadeDown | fadeUp.
- "shot": short label like "ELS·부감", "CU·로우앵글", "ECU·인서트". "note": Korean direction memo (composition, gaze, panel's role).`;
function buildSystemPrompt() {
  const names = settings.chars.map(c => c.name).join(', ') || '(none)';
  return `Convert a Korean comic script into PRINT COMIC PAGES (read left to right, top to bottom), panels and NovelAI image prompts.

JSON schema:
{"cast":[{"name":"C","prompt":"1girl, teenage, short black bob, brown eyes, white school blouse, navy ribbon, navy pleated skirt"}],"pages":[{"layout":"<template id>","panels":[{"kind":"scene","shot":"MS·아이레벨","note":"...","characters":["A","B"],"char_pos":{"A":"left","B":"right"},"char_act":{"A":"frowning, hand on door","B":"smiling, sitting"},"gaze":{"A":"at:B","B":"at:A"},"prompt":"...","negative_extra":"","dialogue":[{"speaker":"A","text":"……누구지.","style":"normal"}],"sfx":[{"text":"쏴아아"}],"caption":"","caption_style":"box","fx":[],"shape":"rect"}]}]}

${LLM_COMMON.replace('{NAMES}', names)}

PAGE RULES:
- Pick each page's layout so its panel count EXACTLY equals its panels. Vary layouts between pages; do not repeat the same template on consecutive pages unless needed.
- Match content to box shape: very wide = establishing/panorama/two-shot/speed; tall = full figure, falling, door, vertical tension; big box = key moment; small box = reaction/insert.
- End each page on a hook (question, reaction, reveal) so the reader turns the page. Big reveals go at the top of a new page.
- Split into roughly the requested page count. Every dialogue line in the requested range appears exactly once.
- NEVER cram: each narration line, [배경] and [인서트] is its own panel. Never merge beats from different scenes into one panel, never put more than 3 dialogue lines in one panel, and never drop the last scene's beats to fit. If the beats do not fit the requested pages, ADD pages; the page count is a guide, panel integrity wins.
- Spread panels evenly: 4-6 panels per page, the last page no more crowded than the others. Start a new scene at the top of a page or a new row when possible.

Layouts (page 1500x2121; panel: WxH, shape):
${templateDescription()}`;
}
function buildWebtoonSystemPrompt() {
  const names = settings.chars.map(c => c.name).join(', ') || '(none)';
  return `Convert a Korean comic script into ONE long VERTICAL-SCROLL WEBTOON strip: panels top to bottom plus NovelAI image prompts.

JSON schema:
{"format":"webtoon","cast":[],"panels":[{"kind":"scene","shot":"MS·아이레벨","note":"...","characters":["A"],"char_pos":{},"char_act":{"A":"narrowed eyes, leaning forward"},"gaze":{"A":"side"},"prompt":"...","negative_extra":"","dialogue":[{"speaker":"A","text":"……누구지.","style":"normal"}],"sfx":[],"caption":"","caption_style":"box","fx":[],"shape":"rect","height":"m","gap_after":"normal","border":true}]}

${LLM_COMMON.replace('{NAMES}', names)}

WEBTOON RULES:
- One beat per panel; scrolling is time. Each narration line, [배경] and [인서트] is its own panel; never merge beats from different scenes or drop later beats to hit the target count (it is a guide; add panels instead). Max 3 dialogue lines per panel. Pace: short panels and tight gaps for fast exchanges, tall panels and long gaps for weight.
- "height" (ratio to width): s 0.55 quick reaction/insert, m 0.8 default, l 1.1 important moment, xl 1.5 reveal/big action/establishing (sparingly).
- "gap_after": tight 40px continuous action, normal 120px default, long 400px time passing/tension/scene change/pause before reveal.
- "border": true framed (ordinary beats); false borderless full-bleed (establishing, mood, emotion, effect panels). Use fadeBottom on the last panel of a scene before a long gap, or fadeTop on the first panel of the next scene, for smooth transitions.
- Max 2-3 bubbles per panel; split long exchanges across panels. Use text panels (black or white) for inner monologue and time skips.
- Compose each prompt for a full-width panel of its height (s wide, m slightly wide, l near square, xl tall).
- Write roughly the requested panel count. Every dialogue line in the requested range appears exactly once.`;
}
function buildUserPrompt() {
  const opt = (project.range || '').trim(), ex = (project.extra || '').trim();
  let s = project.format === 'webtoon'
    ? `[Target panels] ${project.panelCount || 12}\n[Canvas width] ${project.webtoonW || 800}px (vertical-scroll webtoon)\n`
    : `[Target pages] ${project.pageCount || 2}\n`;
  const eb = estimateBeats(project.script);
  if (eb.beats && !opt) s += `[Estimated beats in script] about ${eb.beats} panels, ${eb.scenes} scenes\n`;
  if (opt) s += `[Scene range] ${opt} (use only these scenes)\n`;
  if (ex) s += `[Extra instructions]\n${ex}\n`;
  return s + `\n[Script]\n${project.script}`;
}
/* 추론(생각) 강도: '' = 모델 기본값. 제공자마다 쓰는 이름과 지원 단계가 달라서 맞춰 보낸다. */
const REASONING = ['', 'minimal', 'low', 'medium', 'high', 'max'];
function reasoningFor(p) {
  const r = settings.reasoning || ''; if (!r) return '';
  if (p === 'anthropic') return r === 'minimal' ? 'low' : r;                 // low/medium/high/max
  if (p === 'gemini') return r === 'max' ? 'high' : r;                       // minimal/low/medium/high (모델마다 다름)
  if (p === 'openrouter') return r === 'minimal' ? 'low' : r === 'max' ? 'high' : r;
  return r === 'max' ? 'high' : r;                                            // OpenAI 호환: minimal/low/medium/high
}
/* ===== 컷 하나만 AI로 프롬프트 다시 짜기 ===== */
function buildRepromptSystem() {
  const names = settings.chars.map(c => c.name).filter(Boolean).join(', ') || '(none)';
  return `You are a comic/webtoon director rewriting the NovelAI prompt for ONE panel.
Return ONLY this JSON object: {"prompt","negative_extra","char_act","gaze","char_pos","shot","note"}.
Keep the panel's story beat, kind, characters and dialogue as given; improve the image prompt. If the user gives a request, follow it.
Use the neighbouring panels only for continuity (same place, lighting, palette, 180-degree line).
${LLM_COMMON.replace('{NAMES}', names).replace(/^Output STRICT JSON[^\n]*\n/, '').replace(/^- Top-level "cast".*$/m, '')}
Only output the fields listed above; "char_act", "gaze", "char_pos" cover exactly the panel's characters.`;
}
function panelBrief(p) {
  return { kind: p.kind, shot: p.shot, note: p.note, characters: p.characters, char_pos: p.char_pos, char_act: p.char_act, gaze: p.gaze,
    dialogue: p.dialogue.map(d => `${d.speaker || '?'}: ${d.text}`), sfx: p.sfx.map(x => x.text), caption: p.caption, prompt: p.prompt };
}
async function repromptPanel(pi, qi, req, btn) {
  const pg = project.pages[pi], p = pg && pg.panels[qi]; if (!p) return;
  const all = project.pages.flatMap(g => g.panels), gi = all.indexOf(p);
  const near = [all[gi - 1], all[gi + 1]].filter(Boolean).map(x => ({ shot: x.shot, note: x.note, prompt: x.prompt }));
  const user = `[Panel ${qi + 1}${isWT(pg) ? '' : ` of page ${pi + 1}`}]\n${JSON.stringify(panelBrief(p))}\n\n[Neighbouring panels]\n${JSON.stringify(near)}\n\n[Character presets]\n${settings.chars.map(c => c.name).join(', ') || '(none)'}\n\n[User request]\n${req || '(none: just make it a better, more cinematic prompt)'}`;
  const old = { prompt: p.prompt, negative_extra: p.negative_extra, char_act: p.char_act, gaze: p.gaze, char_pos: p.char_pos, shot: p.shot, note: p.note };
  const label = btn.textContent; btn.disabled = true; btn.textContent = '짜는 중...';
  try {
    llmTruncated = false;
    const out = await callLLM(buildRepromptSystem(), user);
    const v = extractJsonValues(out).find(x => x && typeof x === 'object' && typeof x.prompt === 'string');
    if (!v || !v.prompt.trim()) throw new Error('AI 응답에서 프롬프트를 찾지 못했어요.');
    p.prompt = v.prompt.trim();
    if (typeof v.negative_extra === 'string') p.negative_extra = v.negative_extra;
    const pick = o => o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k, x]) => p.characters.includes(k) && typeof x === 'string')) : null;
    const ca = pick(v.char_act), gz = pick(v.gaze), cp = pick(v.char_pos);
    if (ca) p.char_act = { ...p.char_act, ...ca };
    if (gz) p.gaze = { ...p.gaze, ...Object.fromEntries(Object.entries(gz).filter(([, x]) => GAZE[x] !== undefined || x.startsWith('at:'))) };
    if (cp) p.char_pos = { ...p.char_pos, ...cp };
    if (typeof v.shot === 'string' && v.shot.trim()) p.shot = v.shot.trim();
    if (typeof v.note === 'string' && v.note.trim()) p.note = v.note.trim();
    saveProject(); openPanels.add(p.id); renderStory();
    showToast(`${qi + 1}컷 프롬프트를 다시 짰어요.`, '되돌리기', () => { Object.assign(p, old); saveProject(); renderStory(); });
  } catch (e) {
    console.error(e); showToast('프롬프트 다시 짜기 실패: ' + (e.message || e));
    btn.disabled = false; btn.textContent = label;
  }
}
async function callLLM(system, user) {
  const p = settings.llmProvider, c = settings.llm[p];
  if (!c.key) throw new Error('LLM API 키를 설정에서 입력하세요.');
  if (!c.model) throw new Error('LLM 모델명을 입력하세요.');
  const eff = reasoningFor(p);
  const errOf = async r => { let t = ''; try { t = await r.text(); } catch (e) { /* ignore */ } const e = new Error(`LLM 오류 ${r.status}: ${t.slice(0, 300)}`); e.status = r.status; e.body = t; return e; };
  // 추론 옵션을 모델이 받지 않으면(400) 한 번은 옵션 없이 다시 보낸다
  const send = async withEff => {
    if (p === 'anthropic') {
      const body = { model: c.model, max_tokens: 32000, system, messages: [{ role: 'user', content: user }] };
      if (withEff && eff) body.output_config = { effort: eff };
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw await errOf(r);
      const j = await r.json();
      if (j.stop_reason === 'max_tokens') llmTruncated = true;
      return (j.content || []).filter(x => x.type === 'text').map(x => x.text || '').join('');
    }
    if (p === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(c.model.replace(/^models\//, ''))}:generateContent`;
      const gc = { responseMimeType: 'application/json', maxOutputTokens: 65536 };
      if (withEff && eff) gc.thinkingConfig = { thinkingLevel: eff.toUpperCase() };
      const r = await fetch(url, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': c.key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: gc }),
      });
      if (!r.ok) throw await errOf(r);
      const j = await r.json();
      const cand = (j.candidates || [])[0];
      if (!cand) throw new Error('Gemini가 응답을 주지 않았어요' + (j.promptFeedback?.blockReason ? ` (차단: ${j.promptFeedback.blockReason})` : '.'));
      if (cand.finishReason === 'MAX_TOKENS') llmTruncated = true;
      return (cand.content?.parts || []).filter(x => !x.thought).map(x => x.text || '').join('');
    }
    let base = { openai: 'https://api.openai.com/v1', openrouter: 'https://openrouter.ai/api/v1' }[p];
    if (p === 'custom') { base = (c.base || '').replace(/\/+$/, ''); if (!base) throw new Error('Base URL을 입력하세요.'); }
    const body = { model: c.model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] };
    if (withEff && eff) { if (p === 'openrouter') body.reasoning = { effort: eff }; else body.reasoning_effort = eff; }
    const r = await fetch(base + '/chat/completions', {
      method: 'POST', headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + c.key },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw await errOf(r);
    const j = await r.json();
    if (j.choices?.[0]?.finish_reason === 'length') llmTruncated = true;
    return j.choices?.[0]?.message?.content || '';
  };
  try { return await send(true); }
  catch (e) {
    if (eff && e.status === 400 && /effort|reasoning|thinking|output_config|unknown|unrecognized|not supported|invalid/i.test(e.body || '')) {
      console.warn('추론 설정을 이 모델이 받지 않아 기본값으로 다시 요청해요.', e.body);
      setStatus('#split-status', `이 모델은 추론 "${eff}" 설정을 지원하지 않아 기본값으로 다시 요청하는 중...`);
      return await send(false);
    }
    throw e;
  }
}
/* LLM 응답에서 JSON 값을 모두 꺼낸다. 앞뒤 설명, 코드블록, 여러 개로 나뉜 JSON, 끝의 쉼표를 견딘다. */
function extractJsonValues(text) {
  const t = String(text).replace(/```(?:json)?/gi, '');
  const out = [];
  let i = 0;
  while (i < t.length) {
    const a = t.slice(i).search(/[{[]/); if (a < 0) break;
    const start = i + a;
    let depth = 0, inStr = false, esc_ = false, end = -1;
    for (let k = start; k < t.length; k++) {
      const ch = t[k];
      if (inStr) { if (esc_) esc_ = false; else if (ch === '\\') esc_ = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true;
      else if (ch === '{' || ch === '[') depth++;
      else if (ch === '}' || ch === ']') { depth--; if (depth === 0) { end = k; break; } }
    }
    if (end < 0) {   // 잘린 응답: 마지막 완성된 값까지 거슬러 올라가며 닫아 본다
      const v = repairTruncated(t.slice(start));
      if (v !== undefined) { out.push(v); llmTruncated = true; }
      break;
    }
    const chunk = t.slice(start, end + 1);
    try { out.push(JSON.parse(chunk)); }
    catch (e) { try { out.push(JSON.parse(chunk.replace(/,\s*([}\]])/g, '$1'))); } catch (e2) { /* 설명 속 괄호 등은 건너뜀 */ } }
    i = end + 1;
  }
  return out;
}
let llmTruncated = false;
function repairTruncated(frag) {
  try { return JSON.parse(closeJson(frag)); } catch (e) { /* 다음 방법 */ }
  // 문자열 밖의 쉼표·여는 괄호 위치를 뒤에서부터 잘라 본다
  const cuts = []; let inStr = false, esc_ = false;
  for (let k = 0; k < frag.length; k++) {
    const ch = frag[k];
    if (inStr) { if (esc_) esc_ = false; else if (ch === '\\') esc_ = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true; else if (ch === ',') cuts.push(k); else if (ch === '{' || ch === '[') cuts.push(k + 1);
  }
  for (let i = cuts.length - 1, n = 0; i >= 0 && n < 400; i--, n++) {
    try { return JSON.parse(closeJson(frag.slice(0, cuts[i]))); } catch (e) { /* 더 앞으로 */ }
  }
  return undefined;
}
function closeJson(frag) {
  let inStr = false, esc_ = false; const st = [];
  for (const ch of frag) {
    if (inStr) { if (esc_) esc_ = false; else if (ch === '\\') esc_ = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true; else if (ch === '{') st.push('}'); else if (ch === '[') st.push(']'); else if (ch === '}' || ch === ']') st.pop();
  }
  let f = frag.replace(/,\s*$/, '');
  if (inStr) f += '"';
  return f.replace(/,\s*$/, '') + st.reverse().join('');
}
function parseJsonLoose(text) {
  const vals = extractJsonValues(text).filter(v => v && typeof v === 'object');
  if (!vals.length) { const e = new Error('AI 응답에서 JSON을 찾지 못했어요.'); e.raw = text; throw e; }
  // 여러 덩어리로 왔으면 pages / panels를 이어 붙인다
  const pages = [], panels = [], cast = []; let fmt = null;
  for (const v of vals) {
    if (Array.isArray(v)) { if (v.length && v[0] && (v[0].panels || v[0].layout)) pages.push(...v); else panels.push(...v); continue; }
    if (v.format) fmt = v.format;
    if (Array.isArray(v.cast)) cast.push(...v.cast.filter(c => c && typeof c.name === 'string' && typeof c.prompt === 'string'));
    if (Array.isArray(v.pages)) pages.push(...v.pages);
    if (Array.isArray(v.panels)) panels.push(...v.panels);
    if (!v.pages && !v.panels && (v.layout || v.prompt)) (v.layout ? pages : panels).push(v);
  }
  if (!pages.length && !panels.length) { const e = new Error('AI 응답에 컷 정보(pages/panels)가 없어요.'); e.raw = text; throw e; }
  // 잘린 응답이면 마지막 컷은 쓰다 만 것이라 버린다
  if (llmTruncated) {
    if (panels.length > 1) panels.pop();
    else if (pages.length) { const lp = pages[pages.length - 1]; if (Array.isArray(lp.panels) && lp.panels.length > 1) lp.panels.pop(); else if (pages.length > 1) pages.pop(); }
  }
  const r = { cast }; if (fmt) r.format = fmt; if (pages.length) r.pages = pages; if (panels.length) r.panels = panels;
  return r;
}
function normPanel(p, wt) {
  const o = {
    id: uid(), shot: p.shot || '', note: p.note || '',
    characters: (p.characters || []).filter(n => typeof n === 'string'),
    prompt: p.prompt || '', negative_extra: p.negative_extra || '',
    dialogue: (p.dialogue || []).map(d => ({ speaker: d.speaker || '', text: d.text || '' })),
    sfx: (p.sfx || []).map(s => ({ text: typeof s === 'string' ? s : (s.text || '') })),
    caption: p.caption || '', cropX: 0.5, cropY: 0.5, seed: null,
    kind: PANEL_KINDS[p.kind] ? p.kind : 'scene',
    shape: PANEL_SHAPES[p.shape] ? p.shape : 'rect',
    fx: (Array.isArray(p.fx) ? p.fx : typeof p.fx === 'string' && p.fx ? [p.fx] : []).filter(f => PANEL_FX[f]).slice(0, 3),
    bg: TEXT_BG[p.bg] ? p.bg : 'black',
    fxOpt: p.fxOpt && typeof p.fxOpt === 'object' ? p.fxOpt : {},
    fxAmt: p.fxAmt && typeof p.fxAmt === 'object' ? Object.fromEntries(Object.entries(p.fxAmt).filter(([k, v]) => PANEL_FX[k] && Number.isFinite(Number(v))).map(([k, v]) => [k, clamp(Number(v), 0, 1)])) : {},
    caption_style: CAPTION_STYLES[p.caption_style] ? p.caption_style : '',
    char_pos: p.char_pos && typeof p.char_pos === 'object' ? p.char_pos : {},
    char_act: p.char_act && typeof p.char_act === 'object' ? Object.fromEntries(Object.entries(p.char_act).filter(([, v]) => typeof v === 'string')) : {},
    gaze: p.gaze && typeof p.gaze === 'object' ? Object.fromEntries(Object.entries(p.gaze).map(([k, v]) => [k, String(v || '').trim()]).filter(([, v]) => GAZE[v] !== undefined || v.startsWith('at:'))) : {},
  };
  o.dialogue.forEach((d, k) => { const st = ((p.dialogue || [])[k] || {}).style; if (BUBBLE_STYLES[st] && st !== 'normal') d.style = st; });
  if (o.kind === 'text') o.characters = [];
  if (wt) {
    o.height = WT.H[p.height] ? p.height : 'm';
    o.gap_after = WT.GAP[p.gap_after] !== undefined ? p.gap_after : 'normal';
    o.border = p.border !== false && p.border !== 'false';
  }
  return o;
}
function normalizeWebtoon(data) {
  let src = Array.isArray(data.panels) ? data.panels : (data.pages || []).flatMap(pg => pg.panels || []);
  if (!src.length) throw new Error('panels 배열이 비어 있습니다.');
  return [{ layout: 'webtoon', width: wtWidth({ width: project.webtoonW }), panels: src.map(p => normPanel(p, true)), overlays: [] }];
}
function normalizePages(data) {
  if (project.format === 'webtoon') {
    if (!(data.panels || []).length && (data.pages || []).length) data = { panels: data.pages.flatMap(pg => pg.panels || []) };
    return normalizeWebtoon(data);
  }
  if (!(data.pages || []).length && (data.panels || []).length) {   // 페이지 없이 컷만 왔으면 목표 페이지 수로 나눈다
    const all = data.panels, n = Math.max(1, Math.min(Math.max(Number(project.pageCount) || 1, Math.ceil(all.length / 6)), all.length)), per = Math.ceil(all.length / n);
    data = { pages: Array.from({ length: Math.ceil(all.length / per) }, (_, k) => ({ panels: all.slice(k * per, k * per + Math.min(per, 6)) })) };
  }
  const pages = (data.pages || []).map(pg => {
    const panels = (pg.panels || []).map(p => normPanel(p, false));
    let layout = pg.layout;
    const n = panels.length;
    if (!TEMPLATES[layout] || TEMPLATES[layout].boxes.length !== n) {
      const exact = Object.keys(TEMPLATES).find(k => TEMPLATES[k].boxes.length === n);
      if (exact) layout = exact;
      else {
        const sorted = Object.keys(TEMPLATES).sort((a, b) => Math.abs(TEMPLATES[a].boxes.length - n) - Math.abs(TEMPLATES[b].boxes.length - n));
        layout = sorted[0];
        const cap = TEMPLATES[layout].boxes.length;
        if (n > cap) panels.length = cap;
      }
    }
    return { layout, panels, overlays: [] };
  });
  if (!pages.length) throw new Error('pages 배열이 비어 있습니다.');
  return pages;
}
/* AI가 준 외형(cast)을 캐릭터 프리셋에 넣는다. 이미 있는 캐릭터는 외형이 비어 있을 때만 채운다. */
function mergeCast(cast) {
  const added = [];
  for (const c of cast) {
    // "령(담 령)"처럼 괄호로 붙은 본명·별칭은 떼고, 대사에서 부르는 이름으로 맞춘다
    const name = c.name.replace(/\s*[(（][^)）]*[)）]\s*/g, '').trim() || c.name.trim(), prompt = c.prompt.trim();
    if (!name || !prompt) continue;
    const ex = settings.chars.find(x => x.name.trim() === name);
    if (ex) { if (!String(ex.prompt || '').trim()) { ex.prompt = prompt; added.push(name); } }
    else { settings.chars.push({ name, prompt }); added.push(name); }
  }
  if (added.length) { saveSettings(); renderCharSettings(); if (typeof refreshSpeakers === 'function') refreshSpeakers(); }
  return added;
}
async function splitScript() {
  if (!(project.script || '').trim()) { setStatus('#split-status', '대본을 입력하세요.', true); return; }
  if (project.pages.length && !(await uiConfirm({ title: '새로 나누기', message: '기존 콘티와 생성된 이미지를 지우고 새로 나눕니다. 계속할까요?', okText: '새로 나누기', danger: true }))) return;
  {
    const e = estimateBeats(project.script), wt = project.format === 'webtoon';
    const cur = wt ? (Number(project.panelCount) || 12) : (Number(project.pageCount) || 2);
    const need = recFor(e.beats, wt);
    if (e.beats && cur < (wt ? Math.floor(e.beats * 0.85) : pagesFor(e.beats).lo)) {
      const ok = await uiConfirm({ title: '분량이 모자라요', message: `대본이 약 ${e.beats}컷 분량인데 목표가 ${cur}${wt ? '컷' : '페이지'}이에요. 이대로면 뒤쪽 장면이 한 컷에 몰려 들어가요.\n\n${need}${wt ? '컷' : '페이지'}으로 늘려서 나눌까요?`, okText: `${need}${wt ? '컷' : '페이지'}으로 늘리기`, cancelText: '그대로 나누기' });
      if (ok) { if (wt) { project.panelCount = need; $('#in-panels').value = need; } else { project.pageCount = need; $('#in-pages').value = need; } saveProject(); updateBeatHint(); }
    }
  }
  const btn = $('#btn-split'); btn.disabled = true;
  setStatus('#split-status', 'LLM에 요청 중... (최대 1~2분)');
  try {
    llmTruncated = false;
    const out = await callLLM(project.format === 'webtoon' ? buildWebtoonSystemPrompt() : buildSystemPrompt(), buildUserPrompt());
    let parsed;
    try { parsed = parseJsonLoose(out); } catch (pe) { pe.raw = pe.raw || out; throw pe; }
    const pages = normalizePages(parsed);
    await clearProjectImages();
    project.id = uid(); project.pages = pages; undoStack.length = 0; redoStack.length = 0; curPage = 0; zoom = 1; sel = null; genState.clear(); applyFormatUI();
    const allText = pages.flatMap(pg => pg.panels.flatMap(p => [p.caption, ...p.dialogue.map(d => d.text), ...p.sfx.map(s => s.text)])).join('');
    await ensureFonts(allText);
    pages.forEach((_, i) => syncOverlays(i));
    saveProjectNow(); renderStory(); renderCompose();
    const added = mergeCast(parsed.cast || []);
    const nCut = pages.reduce((a, p) => a + p.panels.length, 0);
    setStatus('#split-status', project.format === 'webtoon' ? `완료: 웹툰 ${nCut}컷` : `완료: ${pages.length}페이지, ${nCut}컷`);
    if (added.length) showToast(`캐릭터 ${added.join(', ')}의 외형을 설정에 넣었어요.`, '보기', () => { showTab('settings'); const t = document.createElement('button'); t.dataset.setopen = 'chars'; t.hidden = true; document.body.appendChild(t); t.click(); t.remove(); });
    if (llmTruncated) {
      setStatus('#split-status', `AI 응답이 길이 제한으로 잘려서 앞의 ${nCut}컷만 가져왔어요.`, true);
      uiAlert({ title: '응답이 중간에 잘렸어요', message: `AI가 답을 끝까지 쓰지 못해서 완성된 앞부분 ${nCut}컷만 가져왔어요.\n\n· 대본을 나눠서 두 번에 걸쳐 나누거나\n· 페이지(컷) 수를 줄이거나\n· 추론 설정을 낮추면(생각에 쓰는 분량이 줄어요) 끝까지 나올 가능성이 커요.`, okText: '확인' });
    }
    showTab('edit', { scroll: true });
  } catch (e) {
    console.error(e); setStatus('#split-status', e.message, true);
    if (e.raw) { lastRaw = e.raw; uiAlert({ title: '컷 나누기 실패', message: e.message + '\n\nAI 응답 앞부분:\n' + String(e.raw).slice(0, 600) + (e.raw.length > 600 ? ' …' : ''), okText: '닫기' }); }
  }
  btn.disabled = false;
}
let lastRaw = '';

/* ===== 콘티 편집 UI ===== */
function emptyHtml(kind, msg, go, goLabel) {
  const art = kind === 'story'
    ? '<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="12" y="14" width="46" height="62" rx="14" class="e1"/><rect x="64" y="14" width="44" height="28" rx="12" class="e2"/><rect x="64" y="48" width="44" height="28" rx="12" class="e3"/></svg>'
    : '<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="22" y="10" width="62" height="72" rx="14" class="e1"/><path d="M70 30c0-8 6-14 14-14h14c8 0 14 6 14 14v8c0 8-6 14-14 14h-6l-10 9v-10c-7-1-12-7-12-14z" class="e2"/></svg>';
  return `<div class="empty">${art}<p>${msg}</p>${go ? `<button type="button" class="btn primary" data-go="${go}">${goLabel}</button>` : ''}</div>`;
}
const openPanels = new Set();
function renderStory() {
  const box = $('#story');
  if (!project.pages.length) { box.innerHTML = emptyHtml('story', '아직 콘티가 없어요. "콘티 입력"에서 대본을 넣고 컷으로 나눠 보세요.', 'input', '콘티 입력으로'); return; }
  box.innerHTML = project.pages.map((pg, pi) => isWT(pg) ? `
    <div class="page-card" data-pi="${pi}">
      <div class="ph"><h3>웹툰 스트립</h3><span class="count">${pg.panels.length}컷, ${pageGeom(pg).W}x${pageGeom(pg).H}px</span></div>
      <div class="pc-grid">${pg.panels.map((p, qi) => panelCardHtml(pg, pi, p, qi)).join('')}</div>
      <div class="row-btns add-row"><button type="button" class="btn sm" data-act="add-panel">맨 아래에 컷 추가</button></div>
    </div>` : `
    <div class="page-card" data-pi="${pi}">
      <div class="ph"><h3>${pi + 1}페이지</h3>
        <label>레이아웃
          <select data-act="layout">${Object.entries(TEMPLATES).map(([id, t]) => `<option value="${id}" ${id === pg.layout ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
        </label>
      </div>
      <div class="pc-grid">${pg.panels.map((p, qi) => panelCardHtml(pg, pi, p, qi)).join('')}</div>
      <div class="row-btns add-row"><button type="button" class="btn sm" data-act="add-panel">컷 추가</button></div>
    </div>`).join('');
  project.pages.forEach(pg => pg.panels.forEach(p => updateThumb(p.id)));
  updateExpandBtn();
  project.pages.forEach((pg, pi) => { if (pg.panels.some(p => openPanels.has(p.id))) drawCanvas(pi); });
  // 탭 전환 중처럼 아직 크기가 0일 때 그리지 못한 미리보기는 크기가 생기면 다시 그린다
  $$('#story .pc-prev').forEach(el => prevRO.observe(el));
}
const prevRO = new ResizeObserver(ents => {
  const pis = new Set();
  ents.forEach(en => { if (en.contentRect.width > 0) { const pgc = en.target.closest('.page-card'); if (pgc && en.target.closest('details[open]')) pis.add(Number(pgc.dataset.pi)); } });
  pis.forEach(pi => drawCanvas(pi));
});
function updateExpandBtn() {
  const b = $('#btn-expand-all'); if (!b) return;
  const cards = $$('#story .panel-card');
  b.hidden = !cards.length;
  b.textContent = cards.length && cards.every(c => c.open) ? '모두 접기' : '모두 펼치기';
}
/* 효과 한 줄: 이름 · 세기 · [조절] 버튼, 펼치면 위치·크기·각도 */
function fxRowHtml(p, f, qi, label) {
  const v = Math.round(fxAmt(p, f) * 100), opts = FX_OPTS[f] || [], q = qi === undefined ? '' : ` data-q="${qi}"`;
  const sub = opts.map(k => {
    const raw = fxOpt(p, f, k), val = k === 'a' ? Math.round(raw) : Math.round(raw * 100);
    const [mn, mx, st] = k === 'a' ? [-60, 60, 5] : [0, 100, 5];
    const out = k === 'a' ? `${val}°` : k === 's' ? `${val * 2}%` : `${val}%`;
    return `<label class="fx-amt fx-sub"><span>${FX_OPT_LABEL[k]}</span><input type="range" min="${mn}" max="${mx}" step="${st}" value="${val}" data-f="fxopt" data-k="${k}" aria-label="${esc(label)} ${FX_OPT_LABEL[k]}"><output>${out}</output></label>`;
  }).join('');
  return `<div class="fx-item" data-fx="${f}"${q}>
    <label class="fx-amt"><span>${esc(label)}</span><input type="range" min="0" max="100" step="5" value="${v}" data-f="fxamt" aria-label="${esc(label)} 세기"><output>${v}%</output></label>
    ${opts.length ? `<button type="button" class="fx-more" data-act="fx-more" aria-expanded="false" title="위치·크기 조절" aria-label="${esc(label)} 위치·크기 조절"><svg aria-hidden="true"><use href="#i-settings"/></svg></button>
    <div class="fx-subs" hidden>${sub}<button type="button" class="btn sm fx-reset" data-act="fx-reset">기본값</button></div>` : ''}
  </div>`;
}
function fxAmtHtml(p) {
  const fx = p.fx || [];
  if (!fx.length) return '<div class="fx-amts" hidden></div>';
  return `<div class="fx-amts">${fx.map(f => fxRowHtml(p, f, undefined, PANEL_FX[f])).join('')}</div>`;
}
/* 슬라이더 입력을 패널 값에 반영. 처리했으면 true */
function applyFxInput(p, t) {
  const item = t.closest('.fx-item'); if (!item) return false;
  const f = item.dataset.fx, out = t.nextElementSibling;
  if (t.dataset.f === 'fxamt') { p.fxAmt = { ...(p.fxAmt || {}), [f]: Number(t.value) / 100 }; out.textContent = t.value + '%'; return true; }
  if (t.dataset.f === 'fxopt') {
    const k = t.dataset.k, v = Number(t.value);
    p.fxOpt = { ...(p.fxOpt || {}), [f]: { ...((p.fxOpt || {})[f] || {}), [k]: k === 'a' ? v : v / 100 } };
    out.textContent = k === 'a' ? `${v}°` : k === 's' ? `${v * 2}%` : `${v}%`;
    return true;
  }
  return false;
}
/* [조절] 펼치기, [기본값] */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act="fx-more"],[data-act="fx-reset"]'); if (!b) return;
  const item = b.closest('.fx-item'); if (!item) return;
  e.preventDefault(); e.stopPropagation();
  if (b.dataset.act === 'fx-more') {
    const sub = item.querySelector('.fx-subs'), open = sub.hidden; sub.hidden = !open; b.setAttribute('aria-expanded', String(open)); b.classList.toggle('on', open);
    return;
  }
  // 기본값: 이 효과의 위치·크기·각도만 되돌린다
  const inCompose = !!item.closest('#fx-list');
  const pi = inCompose ? curPage : Number((item.closest('[data-pi]') || {}).dataset?.pi ?? curPage);
  let p = null;
  if (inCompose) p = project.pages[curPage] && project.pages[curPage].panels[Number(item.dataset.q)];
  else { const card = item.closest('.panel-card'); project.pages.forEach(pg => pg.panels.forEach(x => { if (x.id === card.dataset.id) p = x; })); }
  if (!p) return;
  const o = { ...(p.fxOpt || {}) }; delete o[item.dataset.fx]; p.fxOpt = o;
  item.querySelectorAll('[data-f="fxopt"]').forEach(inp => { const k = inp.dataset.k; inp.value = k === 'a' ? 0 : 50; inp.nextElementSibling.textContent = k === 'a' ? '0°' : k === 's' ? '100%' : '50%'; });
  saveProject();
  const idx = project.pages.findIndex(pg => pg.panels.includes(p)); if (idx >= 0) drawCanvas(idx);
});
function charRowsHtml(p) {
  const present = p.characters.filter(n => settings.chars.some(c => c.name === n));
  if (!present.length) return '';
  return `<div class="char-rows">${present.map(n => {
    const others = present.filter(o => o !== n);
    const g = (p.gaze || {})[n] || '';
    const gOpts = { ...GAZE }; others.forEach(o => { gOpts['at:' + o] = `${o} 봄`; });
    if (g.startsWith('at:') && !gOpts[g]) gOpts[g] = `${g.slice(3)} 봄`;
    return `<div class="char-row" data-name="${esc(n)}">
      <span class="cr-name">${esc(n)}</span>
      <label>위치<select data-f="cpos">${optHtml(CHAR_POS_OPTS, (p.char_pos || {})[n] || '')}</select></label>
      <label>시선<select data-f="gaze">${optHtml(gOpts, g)}</select></label>
      <label class="cr-act">행동·표정<input type="text" data-f="cact" value="${esc((p.char_act || {})[n] || '')}" placeholder="예: pouting, holding crayon" spellcheck="false"></label>
    </div>`; }).join('')}</div>`;
}
function panelCardHtml(pg, pi, p, qi) {
  const sz = panelSize(pg, qi), wt = isWT(pg);
  const charChips = settings.chars.map(c => `<label class="chip"><input type="checkbox" data-f="char" value="${esc(c.name)}" ${p.characters.includes(c.name) ? 'checked' : ''}>${esc(c.name)}</label>`).join('')
    || '<span class="note">설정의 "캐릭터"에서 프리셋을 추가하면 여기서 고를 수 있어요.</span>';
  const unknown = p.characters.filter(n => !settings.chars.some(c => c.name === n));
  const first = p.dialogue.find(d => d.text) || null;
  const preview = first ? `${first.speaker ? first.speaker + ': ' : ''}${first.text.replace(/\n/g, ' ')}` : (p.note || '');
  return `
  <details class="panel-card" data-q="${qi}" data-id="${p.id}" ${openPanels.has(p.id) ? 'open' : ''}>
    <summary>
      <span class="thumb-mini" id="tmini-${p.id}">없음</span>
      <span class="pc-text">
        <span class="pc-line1"><span class="pc-num">${qi + 1}컷</span>${p.kind && p.kind !== 'scene' ? `<span class="tag kind">${esc(PANEL_KINDS[p.kind].replace(/\(.*\)/, '').trim())}</span>` : ''}<span class="tag" id="tstate-${p.id}">이미지 없음</span>${p.characters.length ? `<span class="tag">${esc(p.characters.join(', '))}</span>` : ''}</span>
        <span class="pc-shot">${esc(p.shot || '샷 미정')}</span>
        <span class="pc-line2">${esc(preview)}</span>
      </span>
    </summary>
    <div class="pc-body">
      <div class="pc-img">
        <div class="ph-img" id="thumb-${p.id}" style="aspect-ratio:${sz.w}/${sz.h}">이미지 없음</div>
        <div class="pc-meta"><span>${sz.w}x${sz.h}<span id="seed-${p.id}"></span></span>
          <span class="pc-acts">
            <button type="button" class="small" data-act="regen">다시 뽑기</button>
            ${wt ? '<button type="button" class="small" data-act="add-below">아래에 추가</button>' : ''}
            <button type="button" class="small danger" data-act="del-panel">삭제</button>
          </span>
        </div>
      </div>
      <div class="pc-form">
        ${wt ? wtControlsHtml(pg, p, qi) : ''}
        <div class="grid2">
          <label>컷 종류<select data-f="kind">${optHtml(PANEL_KINDS, p.kind || 'scene')}</select></label>
          <label>컷 모양<select data-f="shape">${optHtml(PANEL_SHAPES, p.shape || 'rect')}</select></label>
          ${p.kind === 'text' ? `<label class="span2">바탕<select data-f="bg">${optHtml(TEXT_BG, p.bg || 'black')}</select></label>` : ''}
          <label>샷<input type="text" data-f="shot" value="${esc(p.shot)}"></label>
          <label>연출 메모<input type="text" data-f="note" value="${esc(p.note)}"></label>
        </div>
        <div class="pc-prev"><canvas data-prev="${p.id}" aria-label="${qi + 1}컷 미리보기"></canvas></div>
        <div class="sub">연출 효과 <span class="hint">(최대 2~3개)</span></div>
        <div class="chips">${Object.entries(PANEL_FX).map(([k, v]) => `<label class="chip"><input type="checkbox" data-f="fx" value="${k}" ${(p.fx || []).includes(k) ? 'checked' : ''}>${esc(v)}</label>`).join('')}</div>
        ${fxAmtHtml(p)}
        <div class="sub">등장 캐릭터${unknown.length ? ` (프리셋에 없음: ${esc(unknown.join(', '))})` : ''}</div>
        <div class="chips">${charChips}</div>
        ${charRowsHtml(p)}
        <label>장면 프롬프트 (NovelAI)<textarea data-f="prompt" rows="5" spellcheck="false">${esc(p.prompt)}</textarea></label>
        ${p.kind === 'text' ? '' : `<div class="reprompt">
          <input type="text" class="rp-req" placeholder="AI에게 요청 (선택) 예: 더 어둡게, 로우앵글로" aria-label="프롬프트 다시 짜기 요청">
          <button type="button" class="btn sm" data-act="reprompt">AI로 프롬 다시 짜기</button>
        </div>`}
        <label>추가 네거티브<input type="text" data-f="negative_extra" value="${esc(p.negative_extra)}" spellcheck="false"></label>
        <div class="sub">대사</div>
        ${p.dialogue.map((d, i) => dlgRow(d, i)).join('')}
        <button type="button" class="small add-line" data-act="add-dlg">대사 추가</button>
        <div class="sub">효과음</div>
        ${p.sfx.map((s, i) => `<div class="rowline" data-i="${i}"><input class="tx" type="text" data-f="sfx-text" value="${esc(s.text)}" aria-label="효과음"><button type="button" class="small danger" data-act="del-sfx">삭제</button></div>`).join('')}
        <button type="button" class="small add-line" data-act="add-sfx">효과음 추가</button>
        <div class="grid2">
          <label>캡션<input type="text" data-f="caption" value="${esc(p.caption)}"></label>
          <label>캡션 모양<select data-f="caption_style">${optHtml({ '': '자동', ...CAPTION_STYLES }, p.caption_style || '')}</select></label>
        </div>
      </div>
    </div>
  </details>`;
}
function wtControlsHtml(pg, p, qi) {
  const opt = (map, cur) => Object.keys(map).map(k => `<option value="${k}" ${k === cur ? 'selected' : ''}>${map[k]}</option>`).join('');
  return `<div class="wt-ctl">
    <label>높이<select data-f="wt-height">${opt({ s: 's 낮게 (0.55W)', m: 'm 보통 (0.8W)', l: 'l 크게 (1.1W)', xl: 'xl 아주 크게 (1.5W)' }, p.height || 'm')}</select></label>
    <label>아래 간격<select data-f="wt-gap">${opt({ tight: '좁게 (40px)', normal: '보통 (120px)', long: '길게 (400px)' }, p.gap_after || 'normal')}</select></label>
    <label class="chip"><input type="checkbox" data-f="wt-border" ${p.border !== false ? 'checked' : ''}>테두리</label>
    <span class="mv"><button type="button" class="small" data-act="up" ${qi === 0 ? 'disabled' : ''}>위로</button><button type="button" class="small" data-act="down" ${qi === pg.panels.length - 1 ? 'disabled' : ''}>아래로</button></span>
  </div>`;
}
function newPanel(pg) {
  const p = { id: uid(), shot: '', note: '', characters: [], prompt: '', negative_extra: '', dialogue: [], sfx: [], caption: '', cropX: .5, cropY: .5, seed: null };
  if (pg && isWT(pg)) { p.height = 'm'; p.gap_after = 'normal'; p.border = true; }
  return p;
}
/* 웹툰 스트립 변경: 컷에 붙은 오버레이는 컷과 함께 세로로 이동 */
function relayoutWT(pi, mutate) {
  const pg = project.pages[pi];
  const old = new Map(); pageGeom(pg).boxes.forEach((b, i) => old.set(pg.panels[i].id, b));
  mutate();
  const nb = new Map(); pageGeom(pg).boxes.forEach((b, i) => nb.set(pg.panels[i].id, b));
  (pg.overlays || []).forEach(o => {
    if (!o.key) return;
    const a = old.get(o.key.split('|')[0]), b = nb.get(o.key.split('|')[0]); if (!a || !b) return;
    const dy = b[1] - a[1]; if (!dy) return;
    o.y += dy; if (o.type === 'bubble') o.ty += dy;
  });
  syncOverlays(pi); saveProjectNow(); renderStory(); renderCompose();
}
const optHtml = (map, cur) => Object.entries(map).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
function dlgRow(d, i) {
  return `<div class="rowline" data-i="${i}"><input class="sp" type="text" list="dl-speakers" data-f="dlg-speaker" value="${esc(d.speaker)}" placeholder="화자" aria-label="화자"><input class="tx" type="text" data-f="dlg-text" value="${esc(d.text)}" placeholder="대사" aria-label="대사"><select class="st" data-f="dlg-style" aria-label="말풍선 모양">${optHtml(BUBBLE_STYLES, d.style || 'normal')}</select><button type="button" class="small danger" data-act="del-dlg">삭제</button></div>`;
}
function updateThumb(id) {
  updateBadges();
  const im = imgCache.get(id);
  const el = document.getElementById('thumb-' + id);
  if (el) { if (im) { el.innerHTML = `<img src="${im.url}" alt="">`; } else { el.textContent = '이미지 없음'; } }
  const mini = document.getElementById('tmini-' + id);
  if (mini) { if (im) mini.innerHTML = `<img src="${im.url}" alt="">`; else mini.textContent = '없음'; }
  const st = document.getElementById('tstate-' + id);
  if (st) { const g = genState.get(id); const [cls, txt] = g === 'run' ? ['run', '생성 중'] : g === 'fail' ? ['err', '실패'] : im ? ['ok', '완료'] : ['', '이미지 없음']; st.className = 'tag ' + cls; st.textContent = txt; }
  const s = document.getElementById('seed-' + id);
  if (s) s.textContent = im && im.seed != null ? `, seed ${im.seed}` : '';
}
function bindStory() {
  const box = $('#story');
  const ctxOf = e => {
    const pc = e.target.closest('.panel-card'), pgc = e.target.closest('.page-card');
    if (!pgc) return null;
    const pi = Number(pgc.dataset.pi);
    const qi = pc ? Number(pc.dataset.q) : -1;
    return { pi, qi, pg: project.pages[pi], p: pc ? project.pages[pi].panels[qi] : null, row: e.target.closest('.rowline') };
  };
  const refresh = debounce(pi => { syncOverlays(pi); saveProject(); drawCanvas(pi); refreshSelBox(pi); }, 250);
  box.addEventListener('toggle', e => {
    const d = e.target; if (!d.classList || !d.classList.contains('panel-card')) return;
    if (d.open) openPanels.add(d.dataset.id); else openPanels.delete(d.dataset.id);
    updateExpandBtn();
    if (d.open) { const pgc = d.closest('.page-card'); if (pgc) drawCanvas(Number(pgc.dataset.pi)); }
  }, true);
  $('#btn-expand-all').addEventListener('click', () => {
    const cards = $$('#story .panel-card'), open = !cards.every(c => c.open);
    cards.forEach(c => { c.open = open; if (open) openPanels.add(c.dataset.id); else openPanels.delete(c.dataset.id); });
    updateExpandBtn();
  });
  box.addEventListener('input', e => {
    const f = e.target.dataset.f; if (!f) return;
    const c = ctxOf(e); if (!c || !c.p) return;
    const v = e.target.value, i = c.row ? Number(c.row.dataset.i) : 0;
    if (f === 'shot' || f === 'note' || f === 'prompt' || f === 'negative_extra' || f === 'caption') c.p[f] = v;
    else if (f === 'dlg-speaker') c.p.dialogue[i].speaker = v;
    else if (f === 'dlg-text') c.p.dialogue[i].text = v;
    else if (f === 'sfx-text') c.p.sfx[i].text = v;
    else if (f === 'fxamt' || f === 'fxopt') { if (applyFxInput(c.p, e.target)) { saveProject(); drawCanvas(c.pi); } return; }
    else if (f === 'cact') { const n = e.target.closest('.char-row').dataset.name; c.p.char_act = { ...(c.p.char_act || {}), [n]: v }; }
    saveProject();
    if (['caption', 'dlg-speaker', 'dlg-text', 'sfx-text'].includes(f)) { ensureFonts(v).then(() => refresh(c.pi)); refresh(c.pi); }
  });
  box.addEventListener('change', e => {
    const c = ctxOf(e); if (!c) return;
    if (e.target.dataset.act === 'layout') {
      c.pg.layout = e.target.value; resetOverlays(c.pi); saveProject(); renderStory(); renderCompose();
    } else if (c.p && ['wt-height', 'wt-gap', 'wt-border'].includes(e.target.dataset.f)) {
      const f = e.target.dataset.f;
      relayoutWT(c.pi, () => {
        if (f === 'wt-height') c.p.height = e.target.value;
        else if (f === 'wt-gap') c.p.gap_after = e.target.value;
        else c.p.border = e.target.checked;
      });
    } else if (c.p && ['kind', 'shape', 'bg', 'caption_style', 'dlg-style', 'fx'].includes(e.target.dataset.f)) {
      const f = e.target.dataset.f, v = e.target.value;
      if (f === 'fx') {
        const set = new Set(c.p.fx || []); e.target.checked ? set.add(v) : set.delete(v); c.p.fx = [...set];
        const box_ = e.target.closest('.panel-card') && e.target.closest('.panel-card').querySelector('.fx-amts'); if (box_) box_.outerHTML = fxAmtHtml(c.p);
      } else if (f === 'dlg-style') { const i = Number(e.target.closest('.rowline').dataset.i); c.p.dialogue[i].style = v === 'normal' ? undefined : v; }
      else c.p[f] = v;
      if (f === 'kind' && v === 'text') c.p.characters = [];
      syncOverlays(c.pi); saveProject(); drawCanvas(c.pi); refreshSelBox(c.pi); updateBadges();
      if (f === 'kind') { openPanels.add(c.p.id); renderStory(); renderQueue(); }
    } else if (c.p && (e.target.dataset.f === 'cpos' || e.target.dataset.f === 'gaze')) {
      const n = e.target.closest('.char-row').dataset.name, k = e.target.dataset.f === 'cpos' ? 'char_pos' : 'gaze';
      const m = { ...(c.p[k] || {}) }; if (e.target.value) m[n] = e.target.value; else delete m[n]; c.p[k] = m;
      saveProject();
      if (k === 'char_pos') { syncOverlays(c.pi); drawCanvas(c.pi); }
    } else if (e.target.dataset.f === 'char' && c.p) {
      const n = e.target.value;
      c.p.characters = e.target.checked ? [...new Set([...c.p.characters, n])] : c.p.characters.filter(x => x !== n);
      saveProject();
      const card = e.target.closest('.panel-card'), old = card && card.querySelector('.char-rows');
      const html = charRowsHtml(c.p);
      if (old) old.outerHTML = html || '<div class="char-rows" hidden></div>';
      else if (html) e.target.closest('.chips').insertAdjacentHTML('afterend', html);
    }
  });
  box.addEventListener('click', async e => {
    const btn = e.target.closest('[data-act]'); if (!btn || btn.tagName === 'SELECT') return;
    const act = btn.dataset.act, c = ctxOf(e); if (!c) return;
    const redo = () => { syncOverlays(c.pi); saveProjectNow(); renderStory(); renderCompose(); };
    if (act === 'regen') { regenOne(c.pi, c.qi); }
    else if (act === 'reprompt') { const inp = btn.closest('.reprompt').querySelector('.rp-req'); repromptPanel(c.pi, c.qi, inp.value.trim(), btn); }
    else if (act === 'add-dlg') { c.p.dialogue.push({ speaker: '', text: '' }); openPanels.add(c.p.id); renderStory(); }
    else if (act === 'del-dlg') { c.p.dialogue.splice(Number(c.row.dataset.i), 1); redo(); }
    else if (act === 'add-sfx') { c.p.sfx.push({ text: '' }); openPanels.add(c.p.id); renderStory(); }
    else if (act === 'del-sfx') { c.p.sfx.splice(Number(c.row.dataset.i), 1); redo(); }
    else if (act === 'up' || act === 'down') {
      const j = c.qi + (act === 'up' ? -1 : 1); if (j < 0 || j >= c.pg.panels.length) return;
      relayoutWT(c.pi, () => { const a = c.pg.panels; [a[c.qi], a[j]] = [a[j], a[c.qi]]; });
    }
    else if (act === 'add-below') { relayoutWT(c.pi, () => c.pg.panels.splice(c.qi + 1, 0, newPanel(c.pg))); }
    else if (act === 'add-panel' && isWT(c.pg)) { relayoutWT(c.pi, () => c.pg.panels.push(newPanel(c.pg))); }
    else if (act === 'add-panel') {
      const cap = TEMPLATES[c.pg.layout].boxes.length;
      if (c.pg.panels.length >= cap) { await uiAlert({ title: '컷을 더 추가할 수 없어요', message: `이 레이아웃은 최대 ${cap}컷입니다. 다른 레이아웃을 고르세요.` }); return; }
      c.pg.panels.push(newPanel(c.pg));
      redo();
    } else if (act === 'del-panel') {
      if (!(await uiConfirm({ title: '컷 삭제', message: '이 컷을 삭제할까요?', okText: '삭제', danger: true }))) return;
      idbDel(imgKey(c.p.id)).catch(() => {});
      const im = imgCache.get(c.p.id); if (im) URL.revokeObjectURL(im.url); imgCache.delete(c.p.id);
      if (isWT(c.pg)) { relayoutWT(c.pi, () => c.pg.panels.splice(c.qi, 1)); return; }
      c.pg.panels.splice(c.qi, 1); resetOverlays(c.pi); saveProjectNow(); renderStory(); renderCompose();
    }
  });
  const dl = document.createElement('datalist'); dl.id = 'dl-speakers'; document.body.appendChild(dl);
}
function refreshSpeakers() { const dl = $('#dl-speakers'); if (dl) dl.innerHTML = settings.chars.map(c => `<option value="${esc(c.name)}">`).join(''); }

/* ===== NovelAI 생성 ===== */
/* 캐릭터 시선: 패널마다 캐릭터별로 정해 해당 캐릭터 프롬프트에 넣는다 */
const GAZE = { '': '자동', viewer: '독자(정면)', away: '시선 피함', down: '아래', up: '위', side: '옆', closed: '눈 감음', back: '뒷모습' };
const CHAR_POS_OPTS = { '': '자동', 'far-left': '맨 왼쪽', left: '왼쪽', center: '가운데', right: '오른쪽', 'far-right': '맨 오른쪽' };
function gazeTags(panel, name) {
  const g = String((panel.gaze || {})[name] || '').trim();
  if (!g) return '';
  if (g.startsWith('at:')) {
    const other = g.slice(3).trim();
    const back = String((panel.gaze || {})[other] || '') === 'at:' + name;
    return back ? 'looking at another, eye contact' : 'looking at another';
  }
  return { viewer: 'looking at viewer', away: 'looking away', down: 'looking down', up: 'looking up', side: 'looking to the side', closed: 'closed eyes', back: 'from behind, facing away' }[g] || '';
}
/* 프롬프트에 말풍선·글자 관련 말이 섞이면 NovelAI가 진짜 말풍선을 그린다. 보내기 전에 걸러 낸다. */
const TEXTY = /\b(speech|thought|text|dialogue|word|chat)\s*bubbles?\b|\b(for|where)\s+(the\s+)?bubbles?\b|^\s*bubbles?\s*$|\bword balloons?\b|\bspeech balloons?\b|\b(english |korean |japanese )?text\b|\bdialogue\b|\bcaptions?\b|\bonomatopoeia\b|\bsound effects?\b|\bsfx\b|\bletters\b|\blettering\b|\bsubtitles?\b|\bwatermark\b|\bsignature\b/i;
function stripTexty(prompt) {
  return String(prompt || '').split(/(,|\n)/).map(part => {
    if (part === ',' || part === '\n') return part;
    if (!TEXTY.test(part)) return part;
    // "empty space for speech bubbles" 같은 말은 "negative space"로, 나머지는 통째로 뺀다
    return /space|room|area/i.test(part) ? ' negative space' : '';
  }).join('').replace(/(,\s*){2,}/g, ', ').replace(/^\s*,\s*|\s*,\s*$/g, '').trim();
}
const NO_TEXT_NEG = 'speech bubble, text, english text, korean text, onomatopoeia, watermark, signature, multiple panels';
function buildNaiBody(pg, qi, panel, seed) {
  const { w, h } = panelSize(pg, qi);
  const base = [(settings.style || '').trim(), stripTexty(panel.prompt)].filter(Boolean).join(',\n\n');
  const negx = [(settings.neg || '').trim(), panel.negative_extra, NO_TEXT_NEG].filter(Boolean).join(', ');
  const chars = panel.characters.map(n => settings.chars.find(c => c.name === n)).filter(Boolean);
  const n = chars.length;
  // NovelAI 캐릭터 위치는 5x5 격자(0.1, 0.3, 0.5, 0.7, 0.9)
  const POS = { 'far-left': 0.1, left: 0.3, 'center-left': 0.3, center: 0.5, 'center-right': 0.7, right: 0.7, 'far-right': 0.9 };
  const snapG = v => [0.1, 0.3, 0.5, 0.7, 0.9].reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
  const centers = chars.map((c, i) => {
    const pos = String((panel.char_pos || {})[c.name] || '').toLowerCase();
    const x = POS[pos] ?? snapG(n === 1 ? 0.5 : 0.2 + 0.6 * i / (n - 1));
    return { x, y: 0.5 };
  });
  // 캐릭터별 프롬프트 = 프리셋 외형 + 이 컷의 행동·표정 + 시선
  const cap = chars.map(c => [c.prompt, stripTexty((panel.char_act || {})[c.name]), gazeTags(panel, c.name)].filter(Boolean).join(', '));
  const cc = chars.map((c, i) => ({ char_caption: cap[i], centers: [centers[i]] }));
  return {
    input: base, model: settings.naiModel, action: 'generate',
    parameters: {
      params_version: 3, width: w, height: h, scale: Number(settings.scale), sampler: settings.sampler,
      steps: Number(settings.steps), n_samples: 1, ucPreset: 0, qualityToggle: false, seed,
      noise_schedule: settings.noiseSchedule || 'karras', negative_prompt: negx, cfg_rescale: Number(settings.cfgRescale) || 0,
      characterPrompts: chars.map((c, i) => ({ prompt: cap[i], uc: '', center: centers[i], enabled: true })),
      v4_prompt: { caption: { base_caption: base, char_captions: cc }, use_coords: true, use_order: true },
      v4_negative_prompt: { caption: { base_caption: negx, char_captions: cc.map(d => ({ char_caption: '', centers: d.centers })) }, legacy_uc: false },
    },
  };
}
function naiError(status, text) {
  let m = (text || '').slice(0, 200);
  try { const j = JSON.parse(text); m = j.message || j.error || m; } catch (e) { /* ignore */ }
  let hint = '';
  if (status === 401) hint = 'API 키가 올바르지 않습니다 (401).';
  else if (status === 402) hint = 'Anlas가 부족하거나 구독이 필요합니다 (402).';
  else if (status === 429) hint = '요청이 너무 많습니다 (429).';
  else if (status === 403 || /1010/.test(text || '')) hint = '접근이 차단되었습니다 (403/1010). Cloudflare 프록시 IP가 막혔을 수 있습니다.';
  else if (status === 404 && settings.naiMode === 'proxy') hint = '/api/nai를 찾을 수 없습니다. Cloudflare Pages에 functions 폴더째 배포했는지 확인하세요 (404).';
  else hint = `오류 ${status}`;
  const e = new Error(`${hint} ${m}`.trim());
  e.status = status; e.fatal = status === 401 || status === 402;
  return e;
}
async function requestNai(body) {
  const url = settings.naiMode === 'direct' ? 'https://image.novelai.net/ai/generate-image' : '/api/nai';
  let r;
  try {
    r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + settings.naiKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch (e) {
    throw new Error(settings.naiMode === 'direct' ? '직접 호출 실패 (CORS 또는 네트워크). 프록시 모드를 사용해 보세요.' : '네트워크 오류: ' + e.message);
  }
  if (!r.ok) throw naiError(r.status, await r.text().catch(() => ''));
  const buf = await r.arrayBuffer();
  let zip;
  try { zip = await JSZip.loadAsync(buf); } catch (e) { throw new Error('응답이 ZIP이 아닙니다: ' + new TextDecoder().decode(buf.slice(0, 200))); }
  const name = Object.keys(zip.files).find(n => !zip.files[n].dir);
  if (!name) throw new Error('응답 ZIP에 이미지가 없습니다.');
  return new Blob([await zip.files[name].async('uint8array')], { type: 'image/png' });
}
async function makePlaceholder(w, h, label, shade) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = `rgb(${shade},${shade},${shade})`; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 6;
  for (let i = -h; i < w; i += 90) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + h, 0); x.stroke(); }
  x.strokeStyle = 'rgba(0,0,0,.35)'; x.strokeRect(w * .3, h * .2, w * .4, h * .6);
  x.fillStyle = '#333'; x.font = `700 ${Math.round(Math.min(w, h) / 6)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(label, w / 2, h / 2);
  x.font = `400 ${Math.round(Math.min(w, h) / 14)}px sans-serif`; x.fillText(`${w}x${h}`, w / 2, h / 2 + Math.min(w, h) / 6);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
async function generatePanel(pi, qi) {
  const pg = project.pages[pi], panel = pg.panels[qi];
  if (panel.kind === 'text') { showToast('글자 컷은 그림을 만들지 않아요.'); return; }
  genState.set(panel.id, 'run'); updateThumb(panel.id); renderQueue();
  try { await generatePanelInner(pi, qi, pg, panel); genState.delete(panel.id); }
  catch (e) { genState.set(panel.id, 'fail'); throw e; }
  finally { updateThumb(panel.id); renderQueue(); }
}
async function generatePanelInner(pi, qi, pg, panel) {
  const fixed = String(settings.seed ?? '').trim();
  const seed = /^\d+$/.test(fixed) ? Number(fixed) : Math.floor(Math.random() * 4294967295);
  let blob;
  if (settings.demo) {
    const { w, h } = panelSize(pg, qi);
    await sleep(150);
    blob = await makePlaceholder(w, h, `DEMO ${pi + 1}-${qi + 1}`, 150 + ((pi * 7 + qi * 23) % 80));
  } else {
    if (!settings.naiKey) { const e = new Error('NovelAI API 키를 설정에서 입력하세요.'); e.fatal = true; throw e; }
    if (!(panel.prompt || '').trim()) throw new Error('프롬프트가 비어 있습니다.');
    const body = buildNaiBody(pg, qi, panel, seed);
    try { blob = await requestNai(body); }
    catch (e) {
      if (e.status === 429) { setGenStatus('요청 제한(429). 15초 후 재시도합니다...'); await countdown(15, '429 재시도'); blob = await requestNai(body); }
      else throw e;
    }
  }
  await setPanelImage(panel, blob, seed);
  await idbPut(imgKey(panel.id), { blob, seed });
  saveProject(); updateThumb(panel.id); drawCanvas(pi);
  const th = document.getElementById('thumb-' + panel.id);
  if (th && !reducedMotion()) { th.classList.remove('pop'); void th.offsetWidth; th.classList.add('pop'); setTimeout(() => th.classList.remove('pop'), 700); }
}
function setGenStatus(msg, err) { setStatus('#gen-status', msg, err); }
async function countdown(sec, label) {
  const end = Date.now() + sec * 1000;
  const gs = $('#gen-status'); if (gs) gs.classList.add('pulse');
  while (!abortFlag) {
    const left = end - Date.now(); if (left <= 0) break;
    setGenStatus(`${label}: ${(left / 1000).toFixed(1)}초 대기`);
    await sleep(Math.min(200, left));
  }
  if (gs) gs.classList.remove('pulse');
}
function setRunning(v) {
  running = v;
  ['#btn-gen', '#btn-gen-all', '#btn-split'].forEach(s => $(s).disabled = v);
  $('#btn-stop').disabled = !v;
  $$('[data-act="regen"]').forEach(b => b.disabled = v);
}
async function runQueue(all) {
  if (running) return;
  const list = [];
  project.pages.forEach((pg, pi) => pg.panels.forEach((p, qi) => { if (p.kind !== 'text' && (all || !imgCache.has(p.id))) list.push([pi, qi]); }));
  if (!list.length) { setGenStatus('생성할 컷이 없습니다.'); return; }
  setRunning(true); abortFlag = false;
  let done = 0, errs = 0;
  const bar = $('#progress-bar'); bar.style.width = '0%';
  for (let k = 0; k < list.length; k++) {
    if (abortFlag) break;
    const [pi, qi] = list[k];
    setGenStatus(`생성 중 ${k + 1}/${list.length} (${isWT(project.pages[pi]) ? '' : (pi + 1) + '페이지 '}${qi + 1}컷)...`);
    try { await generatePanel(pi, qi); done++; }
    catch (e) {
      errs++; console.error(e);
      setGenStatus(`${pi + 1}페이지 ${qi + 1}컷 실패: ${e.message}`, true);
      if (e.fatal) { abortFlag = true; break; }
      await sleep(1500);
    }
    bar.style.width = ((k + 1) / list.length * 100) + '%';
    if (k < list.length - 1 && !abortFlag) {
      const lo = Number(settings.delayMin), hi = Number(settings.delayMax);
      const sec = settings.demo ? 0.3 : (validDelay(lo, hi) ? lo + Math.random() * (hi - lo) : 2 + Math.random() * 8);
      await countdown(sec, settings.demo ? '다음 요청까지' : `다음 요청까지 (랜덤 ${sec.toFixed(1)}초)`);
    }
  }
  setRunning(false);
  setGenStatus(abortFlag ? `중지됨 (성공 ${done}, 실패 ${errs})` : `완료: 성공 ${done}, 실패 ${errs}`, errs > 0);
  const wasAbort = abortFlag;
  abortFlag = false;
  updateBadges();
  if (!wasAbort && done) showToast(`이미지 ${done}장을 만들었어요.`, '배치 보기', () => { showTab('generate'); const c = $('#stage'); if (c && !isDesk()) c.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }); });
}
async function regenOne(pi, qi) {
  if (running) return;
  setRunning(true); abortFlag = false;
  setGenStatus(`${pi + 1}페이지 ${qi + 1}컷 생성 중...`);
  try { await generatePanel(pi, qi); setGenStatus('완료'); }
  catch (e) { setGenStatus(e.message, true); }
  setRunning(false);
}

/* ===== 페이지 구성 UI ===== */
/* 한 번에 한 페이지(또는 웹툰 스트립)만 작업대에 올린다. */
let curPage = 0, zoom = 1;
const isDesk = () => matchMedia('(min-width:1024px)').matches;
function renderCompose() {
  const box = $('#compose');
  const prevScroll = { t: $('#stage').scrollTop, l: $('#stage').scrollLeft };
  updateExportUI();
  if (curPage >= project.pages.length) curPage = Math.max(0, project.pages.length - 1);
  $('#ws').dataset.pi = String(curPage);
  const selbox = $('#inspector .sel-box'); selbox.id = 'selbox-' + curPage;
  renderPageChips();
  if (!project.pages.length) {
    box.innerHTML = emptyHtml('compose', '콘티를 만들면 여기에 페이지가 놓여요.', 'input', '콘티 입력으로');
    $('#crop-list').innerHTML = ''; renderFxList(null); refreshSelBox(curPage); renderQueue(); return;
  }
  const pg = project.pages[curPage], geo = pageGeom(pg);
  $('#stage').classList.toggle('wt', isWT(pg));
  box.innerHTML = `<div class="compose-card ${isWT(pg) ? 'wt' : ''}" data-pi="${curPage}"><canvas width="${geo.W}" height="${geo.H}" id="cv-${curPage}" aria-label="${isWT(pg) ? '웹툰 스트립' : (curPage + 1) + '페이지'} 캔버스"></canvas></div>`;
  $('#crop-list').innerHTML = pg.panels.map((p, qi) => `
    <label><span>${qi + 1}컷</span>
      <input type="range" min="0" max="1" step="0.01" value="${p.cropX ?? 0.5}" data-crop="x" data-q="${qi}" aria-label="${qi + 1}컷 가로 위치">
      <input type="range" min="0" max="1" step="0.01" value="${p.cropY ?? 0.5}" data-crop="y" data-q="${qi}" aria-label="${qi + 1}컷 세로 위치"></label>`).join('') + '<p class="note">왼쪽은 가로, 오른쪽은 세로 위치예요.</p>';
  renderFxList(pg);
  $('#btn-page-jpg').textContent = isWT(pg) ? `긴 ${EXT_UP()}로 저장` : `이 페이지 ${EXT_UP()}`;
  attachCanvas(curPage); refreshSelBox(curPage); applyZoom(); drawCanvas(curPage);
  $('#stage').scrollTop = prevScroll.t; $('#stage').scrollLeft = prevScroll.l;
  renderQueue(); updateHistBtns();
}
/* 페이지 도구: 이 페이지 컷들의 연출 효과 세기 */
function renderFxList(pg) {
  const box = $('#fx-list'), wrap = $('#fx-wrap'); if (!box) return;
  const rows = [];
  (pg ? pg.panels : []).forEach((p, qi) => (p.fx || []).forEach(f => {
    rows.push(fxRowHtml(p, f, qi, `${qi + 1}컷 ${PANEL_FX[f]}`));
  }));
  box.innerHTML = rows.join('');
  wrap.hidden = !rows.length;
}
function renderPageChips() {
  const box = $('#page-chips');
  if (project.pages.length <= 1) { box.innerHTML = project.pages.length && isWT(project.pages[0]) ? '<button type="button" role="tab" aria-selected="true" tabindex="0">웹툰</button>' : (project.pages.length ? '<button type="button" role="tab" aria-selected="true" tabindex="0">1페이지</button>' : ''); return; }
  box.innerHTML = project.pages.map((_, i) => `<button type="button" role="tab" data-page="${i}" aria-selected="${i === curPage}" tabindex="${i === curPage ? 0 : -1}">${i + 1}p</button>`).join('');
}
function setPage(i) {
  if (i === curPage || !project.pages[i]) return;
  if (sel) { sel = null; }
  curPage = i; closeSheet(); renderCompose();
}
/* 확대: 1 = 맞춤. 페이지 만화는 작업대 높이까지, 웹툰은 너비에 맞춘다. */
function fitWidth() {
  const st = $('#stage'), pg = project.pages[curPage]; if (!pg) return 0;
  const geo = pageGeom(pg), cs = getComputedStyle(st);
  const w = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  if (isWT(pg)) return w;
  if (!isDesk()) {
    // 폰·태블릿: 페이지 전체가 한 화면에 들어오게 (아래 도구 막대·탭 자리는 빼고)
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const rs = getComputedStyle(document.documentElement);
    const tabH = parseFloat(rs.getPropertyValue('--tab-h')) || 64, safeB = parseFloat(rs.getPropertyValue('--safe-b')) || 0;
    const top = st.getBoundingClientRect().top + window.scrollY;
    const avail = vh - top - tabH - safeB - 92 - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    return Math.max(160, Math.min(w, avail > 200 ? avail * geo.W / geo.H : w));
  }
  const h = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  return Math.max(120, Math.min(w, h > 160 ? h * geo.W / geo.H : w));
}
function applyZoom() {
  const cv = document.getElementById('cv-' + curPage); if (!cv) return;
  $('#stage').classList.toggle('zoomed', zoom > 1 && !isDesk());
  cv.style.width = Math.round(fitWidth() * zoom) + 'px';
  uiK = cv.width / Math.max(1, Math.round(fitWidth() * zoom));
  $('#zoom-val').textContent = zoom === 1 ? '맞춤' : Math.round(zoom * 100) + '%';
}
function setZoom(z, anchor) {
  const st = $('#stage'), old = zoom;
  z = clamp(Math.round(z * 100) / 100, 0.5, 4); if (z === old) return;
  const ax = anchor ? anchor.x : st.clientWidth / 2, ay = anchor ? anchor.y : st.clientHeight / 2;
  const fx = (st.scrollLeft + ax) / Math.max(1, st.scrollWidth), fy = (st.scrollTop + ay) / Math.max(1, st.scrollHeight);
  zoom = z; applyZoom();
  st.scrollLeft = fx * st.scrollWidth - ax; st.scrollTop = fy * st.scrollHeight - ay;
}
/* 화면 좌표 한 점을 기준으로 확대 (두 번 톡, 선택 확대) */
function zoomAt(clientX, clientY, z) {
  const st = $('#stage'), cv = document.getElementById('cv-' + curPage); if (!cv) return;
  const r = cv.getBoundingClientRect(), fx = (clientX - r.left) / r.width, fy = (clientY - r.top) / r.height;
  zoom = clamp(Math.round(z * 100) / 100, 0.5, 4); applyZoom();
  if (zoom > 1 && !isDesk()) { const sr = st.getBoundingClientRect(); if (sr.top < 60 || sr.bottom > window.innerHeight) st.scrollIntoView({ block: 'center' }); }
  requestAnimationFrame(() => {
    const r2 = cv.getBoundingClientRect(), sr = st.getBoundingClientRect();
    st.scrollLeft += (r2.left + fx * r2.width) - (sr.left + sr.width / 2);
    st.scrollTop += (r2.top + fy * r2.height) - (sr.top + sr.height / 2);
  });
}
function zoomToSel() {
  const ov = selOv(), cv = document.getElementById('cv-' + curPage); if (!ov || !cv) return;
  const bb = overlayBBox(ov), r = cv.getBoundingClientRect(), k = r.width / cv.width;
  zoomAt(r.left + (bb[0] + bb[2]) / 2 * k, r.top + (bb[1] + bb[3]) / 2 * k, Math.max(zoom, 2.5));
}
const ZSTEPS = [0.5, 0.75, 1, 1.5, 2, 3, 4];
const zoomStep = dir => { const i = ZSTEPS.findIndex(v => v >= zoom - 1e-6); setZoom(dir > 0 ? ZSTEPS[Math.min(ZSTEPS.length - 1, ZSTEPS[i] > zoom + 1e-6 ? i : i + 1)] : ZSTEPS[Math.max(0, i - 1)]); };

/* 실행 취소 / 다시 실행 : 페이지 오버레이 스냅숏 */
const undoStack = [], redoStack = [];
function snap(pi) {
  const pg = project.pages[pi]; if (!pg) return;
  undoStack.push({ pi, ov: JSON.stringify(pg.overlays || []), dk: JSON.stringify(pg.deletedKeys || []) });
  if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0; updateHistBtns();
}
function restoreSnap(from, to) {
  const s_ = from.pop(); if (!s_) return;
  const pg = project.pages[s_.pi]; if (!pg) return;
  to.push({ pi: s_.pi, ov: JSON.stringify(pg.overlays || []), dk: JSON.stringify(pg.deletedKeys || []) });
  pg.overlays = JSON.parse(s_.ov); pg.deletedKeys = JSON.parse(s_.dk);
  if (sel && !pg.overlays.some(o => o.id === sel.id)) sel = null;
  saveProject();
  if (s_.pi !== curPage) { curPage = s_.pi; renderCompose(); } else { refreshSelBox(curPage); drawCanvas(curPage); }
  updateHistBtns();
}
const undo = () => restoreSnap(undoStack, redoStack);
const redo = () => restoreSnap(redoStack, undoStack);
function updateHistBtns() {
  const u = $('[data-hist=undo]'), r = $('[data-hist=redo]');
  if (u) u.disabled = !undoStack.length; if (r) r.disabled = !redoStack.length;
}

/* 바텀시트 (폰·태블릿) */
function openSheet(tools, full) {
  const ws = $('#ws');
  $('#inspector').classList.toggle('full', !!tools || !!full);
  ws.classList.toggle('show-tools', !!tools);
  $('#btn-page-tools').setAttribute('aria-expanded', tools ? 'true' : 'false');
  $('#insp-title').textContent = tools ? '페이지 도구' : selLabel();
  if (isDesk()) return;
  ws.classList.add('sheet-open'); document.body.classList.add('sheet-pad');
  $('#sheet-back').hidden = !tools;
}
function closeSheet() {
  const ws = $('#ws'); ws.classList.remove('sheet-open', 'show-tools'); document.body.classList.remove('sheet-pad');
  $('#btn-page-tools').setAttribute('aria-expanded', 'false');
  $('#sheet-back').hidden = true;
  $('#insp-title').textContent = selLabel();
}
function selLabel() { const ov = selOv(); return ov ? ({ bubble: '말풍선', sfx: '효과음', caption: '캡션' }[ov.type] + (ov.speaker ? ' (' + ov.speaker + ')' : '')) : '속성'; }
function selectOv(pi, id) {
  sel = id ? { pi, id } : null;
  if (sel) startAnts();
  refreshSelBox(pi); drawCanvas(pi);
  if (isDesk()) { if (sel) openSheet(false); }
  else if (sel) {
    closeSheetIfPeek();
    revealSel();
  }
  else if (!$('#ws').classList.contains('show-tools')) closeSheet();
  $('#insp-title').textContent = selLabel();
  syncCtxBar();
}
/* 폰·태블릿: 선택하면 바텀시트 대신 아래 한 줄 편집 막대를 띄운다 */
/* 캔버스에서 고친 문구를 콘티에도 반영 (다시 동기화돼도 사라지지 않게) */
function writeBackText(pg, ov) {
  if (!ov.key) return;
  const [pid, kind, idx] = ov.key.split('|'), pp = pg.panels.find(x => x.id === pid); if (!pp) return;
  if (kind === 'd' && pp.dialogue[Number(idx)]) pp.dialogue[Number(idx)].text = ov.text;
  else if (kind === 's' && pp.sfx[Number(idx)]) pp.sfx[Number(idx)].text = ov.text;
  else if (kind === 'c') pp.caption = ov.text;
}
function closeSheetIfPeek() { const ws = $('#ws'); if (ws.classList.contains('sheet-open') && !$('#inspector').classList.contains('full')) closeSheet(); }
function syncCtxBar() {
  const bar = $('#ctx-bar'); if (!bar) return;
  const ov = (!isDesk() && sel) ? selOv() : null;
  bar.hidden = !ov; $('#ws').classList.toggle('has-sel', !!ov);
  if (!ov) { cxClosePop(); cxCloseCompose(); return; }
  bar.dataset.type = ov.type;
  $('#cx-size-v').textContent = ov.size;
  const tail = $('[data-cx=tail]', bar); tail.hidden = ov.type !== 'bubble' || ov.style === 'none' || ov.style === 'thought';
  tail.setAttribute('aria-pressed', String(!!tailMode)); tail.classList.toggle('on', !!tailMode);
  $('[data-cx=style]', bar).hidden = ov.type === 'sfx';
}
function cxClosePop() { const p = $('#cx-pop'); if (p) p.hidden = true; const b = $('#ctx-bar [data-cx=style]'); if (b) b.setAttribute('aria-expanded', 'false'); }
function cxCloseCompose() { const c = $('#cx-compose'); if (!c || c.hidden) return; c.hidden = true; document.body.classList.remove('cx-typing'); const ta = $('#cx-text'); if (document.activeElement === ta) ta.blur(); }
function cxApplyStyle(ov, v) {
  const pi = sel.pi, pg = project.pages[pi];
  snap(pi); ov.style = v;
  if (ov.key) { const [pid, kind, idx] = ov.key.split('|'); const pp = pg.panels.find(x => x.id === pid);
    if (pp && kind === 'd' && pp.dialogue[Number(idx)]) pp.dialogue[Number(idx)].style = v === 'normal' ? undefined : v;
    if (pp && kind === 'c') pp.caption_style = v; }
  saveProject(); drawCanvas(pi); refreshSelBox(pi); syncCtxBar();
}
(function bindCtxBar() {
  const bar = $('#ctx-bar'); if (!bar) return;
  const pop = $('#cx-pop'), comp = $('#cx-compose'), ta = $('#cx-text');
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-cx]'); if (!b) return;
    const ov = selOv(); if (!ov) return;
    const pi = sel.pi, a = b.dataset.cx;
    if (a !== 'style') cxClosePop();
    if (a === 'text') {
      ta.value = ov.text; comp.hidden = false; document.body.classList.add('cx-typing');
      comp._snapped = false; autoGrow(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
      setTimeout(placeAboveKb, 350);
    } else if (a === 'style') {
      if (!pop.hidden) { cxClosePop(); return; }
      const map = ov.type === 'caption' ? CAPTION_STYLES : BUBBLE_STYLES, cur = ov.style || (ov.type === 'caption' ? 'box' : 'normal');
      pop.innerHTML = Object.entries(map).map(([k, v]) => `<button type="button" class="cx-chip ${k === cur ? 'on' : ''}" data-st="${k}">${esc(v)}</button>`).join('');
      pop.hidden = false; b.setAttribute('aria-expanded', 'true');
    } else if (a === 'smaller' || a === 'bigger') {
      const range = { bubble: [18, 64], sfx: [30, 260], caption: [16, 54] }[ov.type], st = ov.type === 'sfx' ? 8 : 2;
      snap(pi); ov.size = clamp(ov.size + (a === 'bigger' ? st : -st), range[0], range[1]);
      saveProject(); drawCanvas(pi); $('#cx-size-v').textContent = ov.size;
    } else if (a === 'tail') { tailMode = !tailMode; refreshSelBox(pi); drawCanvas(pi); syncCtxBar(); showToast(tailMode ? '캔버스를 끌면 꼬리 끝이 움직여요.' : '꼬리 조절을 껐어요.'); }
    else if (a === 'more') { openSheet(false, true); setTimeout(revealSel, 320); }
    else if (a === 'del') deleteSel();
  });
  pop.addEventListener('click', e => { const c = e.target.closest('[data-st]'); const ov = selOv(); if (!c || !ov) return; cxApplyStyle(ov, c.dataset.st); $$('.cx-chip', pop).forEach(x => x.classList.toggle('on', x === c)); });
  const autoGrow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; };
  ta.addEventListener('input', () => {
    const ov = selOv(); if (!ov) return;
    if (!comp._snapped) { snap(sel.pi); comp._snapped = true; }
    ov.text = ta.value; writeBackText(project.pages[sel.pi], ov); autoGrow();
    ensureFonts(ov.text).then(() => drawCanvas(sel.pi)); drawCanvas(sel.pi); saveProject();
  });
  ta.addEventListener('keydown', e => { if (e.key === 'Escape') cxCloseCompose(); });
  $('#cx-done').addEventListener('click', () => { cxCloseCompose(); if (sel) refreshSelBox(sel.pi); });
  // 키보드 위에 붙이고, 고치는 말풍선이 보이게 끌어올린다
  const vv = window.visualViewport;
  function placeAboveKb() {
    if (comp.hidden) return;
    const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    comp.style.bottom = (kb + 8) + 'px';
    const ov = selOv(), cv = document.getElementById('cv-' + curPage); if (!ov || !cv) return;
    const r = cv.getBoundingClientRect(), k = r.width / cv.width, bb = overlayBBox(ov);
    const top = r.top + bb[1] * k, bottom = r.top + bb[3] * k, limit = (vv ? vv.height + vv.offsetTop : window.innerHeight) - comp.offsetHeight - kb * 0 - 20;
    const st = $('#stage');
    if (bottom > limit || top < 60) {
      const d = bottom > limit ? bottom - limit : top - 80;
      if (st.classList.contains('wt')) st.scrollBy({ top: d }); else window.scrollBy({ top: d });
    }
  }
  if (vv) { vv.addEventListener('resize', placeAboveKb); vv.addEventListener('scroll', placeAboveKb); }
  window.addEventListener('resize', syncCtxBar);
})();
/* 폰: 바텀시트가 선택한 말풍선을 가리면 위로 올려 보이게 한다 */
function revealSel() {
  if (isDesk()) return;
  requestAnimationFrame(() => {
    const ov = selOv(), cv = document.getElementById('cv-' + curPage); if (!ov || !cv) return;
    const r = cv.getBoundingClientRect(), k = r.width / cv.width, bb = overlayBBox(ov);
    const top = r.top + bb[1] * k, bottom = r.top + bb[3] * k;
    const bar = $('#ctx-bar'), open = $('#ws').classList.contains('sheet-open');
    const sheetTop = open ? $('#inspector').getBoundingClientRect().top : bar && !bar.hidden ? bar.getBoundingClientRect().top : window.innerHeight;
    const st = $('#stage');
    if (bottom > sheetTop - 12) {
      const d = bottom - (sheetTop - 24);
      if (st.classList.contains('wt')) st.scrollBy({ top: d, behavior: reducedMotion() ? 'auto' : 'smooth' });
      else window.scrollBy({ top: Math.min(d, top - 70), behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
  });
}

const drawQueued = {};
/* 컷 편집 카드 안 미리보기: 그 컷 영역만 잘라 그린다 */
function drawPreviews(pi) {
  const pg = project.pages[pi]; if (!pg) return;
  $$('#story details.panel-card[open] canvas[data-prev]').forEach(cv => {
    const qi = pg.panels.findIndex(x => x.id === cv.dataset.prev); if (qi < 0) return;
    const b = panelBox(pg, qi); if (!b) return;
    const m = 14, bx = b[0] - m, by = b[1] - m, bw = boxW(b) + m * 2, bh = boxH(b) + m * 2;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!cv.parentElement.clientWidth) return;
    const cssW = Math.min(cv.parentElement.clientWidth - 16 || 320, 420), cssH = Math.min(cssW * bh / bw, 420, window.innerHeight * 0.28);
    const sc = Math.min(cssW / bw, cssH / bh);
    cv.style.width = Math.round(bw * sc) + 'px'; cv.style.height = Math.round(bh * sc) + 'px';
    cv.width = Math.round(bw * sc * dpr); cv.height = Math.round(bh * sc * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(sc * dpr, 0, 0, sc * dpr, -bx * sc * dpr, -by * sc * dpr);
    drawPage(ctx, pi, false);
  });
}
function drawCanvas(pi) {
  if (drawQueued[pi]) return;
  drawQueued[pi] = requestAnimationFrame(() => {
    drawQueued[pi] = 0;
    if (!project.pages[pi]) return;
    drawPreviews(pi);
    const cv = document.getElementById('cv-' + pi); if (!cv) return;
    drawPage(cv.getContext('2d'), pi, true);
    const pg = project.pages[pi];
    const txt = pg.panels.flatMap(p => [p.caption, ...p.dialogue.map(d => d.text), ...p.sfx.map(s => s.text)]).join('') + (pg.overlays || []).map(o => o.text).join('') + '0123456789';
    Promise.all([ensureFonts(txt), ensureOvFonts(pg.overlays)]).then(r => { if (r[0] || r[1]) drawCanvas(pi); });
  });
}
function drawAll() { project.pages.forEach((_, i) => drawCanvas(i)); }
function selOv() { if (!sel || !project.pages[sel.pi]) return null; return (project.pages[sel.pi].overlays || []).find(o => o.id === sel.id) || null; }

let lastTouch = 0;
function attachCanvas(pi) {
  const cv = document.getElementById('cv-' + pi);
  let drag = null, press = null;
  const toPage = e => { const r = cv.getBoundingClientRect(); const s_ = cv.width / r.width; return { x: (e.clientX - r.left) * s_, y: (e.clientY - r.top) * s_, s: s_ }; };
  const clearPress = () => { if (press) { clearTimeout(press.t); press = null; } };
  const focusText = () => { openSheet(false, true); setTimeout(() => { const ta = document.getElementById('selta-' + pi); if (ta) { ta.focus(); ta.select(); } }, 80); };
  // 손가락: 말풍선 위이거나 이미 무언가를 고른 상태면 화면 스크롤 대신 이동에 쓴다
  cv.addEventListener('touchstart', e => {
    const t = e.touches[0]; if (!t || e.touches.length > 1) return;
    const p = toPage(t);
    if (hitTest(pi, p.x, p.y, 16 * p.s) || (sel && sel.pi === pi)) e.preventDefault();
  }, { passive: false });
  cv.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    const p = toPage(e), touch = e.pointerType !== 'mouse';
    const h = hitTest(pi, p.x, p.y, (touch ? 16 : 3) * p.s);
    const cur = selOv();
    let ov = null, part = 'body', pad = false;
    if (h) {
      ov = h.ov; part = h.part;
      if (tailMode && ov.type === 'bubble' && cur && cur.id === ov.id) part = 'tail';
      if (!cur || cur.id !== ov.id) selectOv(pi, ov.id); else drawCanvas(pi);
    } else if (cur && sel.pi === pi && touch) {
      // 트랙패드처럼: 빈 곳을 끌어도 고른 것이 따라 움직인다 (손가락이 말풍선을 가리지 않게)
      ov = cur; pad = true; part = tailMode && ov.type === 'bubble' ? 'tail' : 'body';
    } else { if (sel && sel.pi === pi) selectOv(pi, null); return; }
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    drag = { ov, part, pad, sx: p.x, sy: p.y, ox: ov.x, oy: ov.y, otx: ov.tx, oty: ov.ty, moved: false };
    if (!pad) press = { t: setTimeout(() => { if (drag && !drag.moved) { drag = null; focusText(); } }, 550) };
    cv.classList.add('grabbing');
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) { if (e.pointerType === 'mouse') { const p = toPage(e); cv.classList.toggle('grab', !!hitTest(pi, p.x, p.y, 3 * p.s)); } return; }
    const p = toPage(e), dx = p.x - drag.sx, dy = p.y - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 6 * p.s) return;
    if (!drag.moved) { snap(pi); $('#ws').classList.add('dragging'); }
    drag.moved = true; clearPress();
    const ov = drag.ov;
    if (drag.part === 'tail') { ov.tx = Math.round(drag.otx + dx); ov.ty = Math.round(drag.oty + dy); }
    else {
      ov.x = Math.round(drag.ox + dx); ov.y = Math.round(drag.oy + dy);
      if (ov.type === 'bubble') { ov.tx = Math.round(drag.otx + dx); ov.ty = Math.round(drag.oty + dy); }
    }
    drawCanvas(pi);
  });
  const end = () => {
    clearPress(); cv.classList.remove('grabbing'); $('#ws').classList.remove('dragging');
    if (drag && drag.moved) saveProject();
    else if (drag && drag.pad) selectOv(pi, null);           // 빈 곳을 톡 누르면 선택 해제
    drag = null;
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('dblclick', e => { const p = toPage(e); if (hitTest(pi, p.x, p.y, 3 * p.s)) focusText(); else if (performance.now() - lastTouch > 800) zoomAt(e.clientX, e.clientY, zoom > 1 ? 1 : 2.5); });
  // 손가락으로 빈 곳을 두 번 톡 하면 그 자리를 확대, 확대돼 있으면 맞춤으로
  let tap0 = null, lastTap = null;
  cv.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') lastTouch = performance.now(); if (e.pointerType !== 'mouse') tap0 = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; });
  cv.addEventListener('pointercancel', () => { tap0 = null; });
  cv.addEventListener('pointerup', e => {
    if (!tap0 || tap0.id !== e.pointerId) return;
    const quick = performance.now() - tap0.t < 280 && Math.hypot(e.clientX - tap0.x, e.clientY - tap0.y) < 12; tap0 = null;
    if (!quick) { lastTap = null; return; }
    const p = toPage(e);
    if (hitTest(pi, p.x, p.y, 16 * p.s)) { lastTap = null; return; }
    const now = performance.now();
    if (lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) { lastTap = null; zoomAt(e.clientX, e.clientY, zoom > 1 ? 1 : 2.5); }
    else lastTap = { t: now, x: e.clientX, y: e.clientY };
  });
}
function linkCtlHtml(pi, ov) {
  const pg = project.pages[pi], G = bubbleGroups(pg.overlays), grp = G.groups.get(G.rootOf(ov.id)) || [ov];
  const linked = grp.length > 1, mine = ov.link ? ov : grp.find(o => o.link === ov.id);
  return `<div class="link-ctl">
    <span class="lc-t">말풍선 잇기</span>
    ${linked ? `<select data-selp="linkMode" aria-label="잇는 방식">${optHtml({ fuse: '겹쳐 붙이기', bridge: '다리로 잇기' }, (mine && mine.linkMode) || 'fuse')}</select>
      <label class="lc-chk"><input type="checkbox" data-selp="noTail" ${ov.noTail ? 'checked' : ''}>꼬리 숨기기</label>
      <button type="button" class="btn sm" data-selp="unlink">연결 풀기</button>`
    : `<button type="button" class="btn sm" data-selp="merge" data-mode="fuse">겹쳐 붙이기</button><button type="button" class="btn sm" data-selp="merge" data-mode="bridge">다리로 잇기</button>`}
  </div>`;
}
function refreshSelBox(pi) {
  const box = document.getElementById('selbox-' + pi); if (!box) return;
  const ov = (sel && sel.pi === pi) ? selOv() : null;
  $('#insp-title').textContent = $('#ws').classList.contains('show-tools') ? '페이지 도구' : selLabel();
  if (!ov) { tailMode = false; box.innerHTML = '<span class="none">캔버스에서 말풍선, 효과음, 캡션을 누르면 여기서 고칠 수 있어요.</span>'; if (typeof syncCtxBar === 'function') syncCtxBar(); return; }
  if (ov.type !== 'bubble') tailMode = false;
  const range = { bubble: [18, 64], sfx: [30, 260], caption: [16, 54] }[ov.type];
  const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${{ u: -90, d: 90, l: 180, r: 0 }[d]}deg)"><use href="#i-chev"/></svg>`;
  let html = `
    <div class="sel-quick">
      <div class="pad" role="group" aria-label="조금씩 옮기기">
        <button type="button" class="pu" data-nudge="u" aria-label="위로">${arrow('u')}</button>
        <button type="button" class="pl" data-nudge="l" aria-label="왼쪽으로">${arrow('l')}</button>
        <span class="pad-c">${tailMode ? '꼬리' : '이동'}</span>
        <button type="button" class="pr" data-nudge="r" aria-label="오른쪽으로">${arrow('r')}</button>
        <button type="button" class="pd" data-nudge="d" aria-label="아래로">${arrow('d')}</button>
      </div>
      <div class="q-acts">
        <div class="q-size" role="group" aria-label="크기">
          <button type="button" data-q="smaller" aria-label="작게"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-minus"/></svg></button>
          <span class="q-size-v">${ov.size}</span>
          <button type="button" data-q="bigger" aria-label="크게"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-plus"/></svg></button>
        </div>
        <button type="button" class="q-btn" data-q="text">문구</button>
        ${ov.type === 'bubble' ? `<button type="button" class="q-btn" data-q="tail" aria-pressed="${tailMode}">꼬리</button>` : '<button type="button" class="q-btn" data-q="more">세부</button>'}
        <button type="button" class="q-btn" data-q="zoom">${zoom > 1 ? '맞춤 보기' : '확대'}</button>
        <button type="button" class="q-btn danger" data-selp="del">삭제</button>
      </div>
      <p class="q-hint">${tailMode ? '캔버스 빈 곳을 끌면 꼬리 끝이 움직여요.' : '빈 곳을 끌어도 따라 움직여요. 빈 곳을 톡 누르면 선택 해제.'}</p>
    </div>
    <div class="sel-full">`;
  html += `

    <label class="f-dup">문구<textarea id="selta-${pi}" rows="2">${esc(ov.text)}</textarea></label>
    ${ov.type === 'bubble' ? `<label class="f-dup">말풍선 모양 <select data-selp="style">${optHtml(BUBBLE_STYLES, ov.style || 'normal')}</select></label>` : ''}
    ${ov.type === 'bubble' && ov.style !== 'none' ? `<div class="grid2 sz2">
      <label>가로 폭 <output>${Math.round((Number(ov.sx) || 1) * 100)}%</output><input type="range" data-selp="sx" min="60" max="250" step="5" value="${Math.round((Number(ov.sx) || 1) * 100)}"></label>
      <label>세로 높이 <output>${Math.round((Number(ov.sy) || 1) * 100)}%</output><input type="range" data-selp="sy" min="60" max="250" step="5" value="${Math.round((Number(ov.sy) || 1) * 100)}"></label>
    </div>` : ''}
    ${ov.type === 'bubble' && ov.style !== 'thought' && ov.style !== 'none' ? `<label>꼬리 굵기 <input type="range" data-selp="tailW" min="30" max="200" step="10" value="${Math.round((Number(ov.tailW) || 1) * 100)}"></label>` : ''}
    ${ov.type === 'bubble' ? linkCtlHtml(pi, ov) : ''}
    ${ov.type === 'caption' ? `<label class="f-dup">캡션 모양 <select data-selp="style">${optHtml(CAPTION_STYLES, ov.style || 'box')}</select></label>` : ''}
    <label>폰트 <select data-selp="font">${fontOptionsHtml(ov.font || '', ov.type === 'sfx' ? '기본 (Noto Sans KR 굵게)' : '기본 (Noto Sans KR)')}</select></label>
    <label class="f-dup">크기 <input type="range" data-selp="size" min="${range[0]}" max="${range[1]}" value="${ov.size}"></label>
    ${ov.type === 'sfx' ? `<div class="sel-grid">
      <label>회전 <input type="range" data-selp="rot" min="-45" max="45" step="0.5" value="${ov.rot || 0}"></label>
      <label>외곽선 <input type="range" data-selp="strokeW" min="0" max="16" step="1" value="${Math.round(sfxStrokeW(ov))}"></label>
    </div>
    <div class="color-row">
      <label><input type="color" data-selp="fill" value="${ov.fill || '#000000'}" aria-label="글자색">글자색</label>
      <label><input type="color" data-selp="stroke" value="${ov.stroke || '#ffffff'}" aria-label="외곽선색">외곽선색</label>
    </div>` : ''}
    <button type="button" class="small danger desk-del" data-selp="del">삭제</button>
    </div>`;
  box.innerHTML = html;
  if (typeof syncCtxBar === 'function') syncCtxBar();
}
function addOverlay(kind) {
  const pi = curPage, pg = project.pages[pi]; if (!pg) return;
  const cv = document.getElementById('cv-' + pi), st = $('#stage'); if (!cv) return;
  const r = cv.getBoundingClientRect(), sr = st.getBoundingClientRect(), k = cv.width / r.width;
  const vx = clamp((sr.left + sr.width / 2 - r.left) * k, 60, cv.width - 60);
  const vy = clamp((sr.top + Math.min(sr.height, window.innerHeight - sr.top) / 2 - r.top) * k, 60, cv.height - 60);
  const cx = Math.round(vx), cy = Math.round(vy);
  const b = pg.panels.length ? panelBox(pg, 0) : [100, 100, 700, 700];
  let ov;
  if (kind === 'add-bubble') ov = { id: uid(), type: 'bubble', text: '대사', speaker: '', size: 32, x: cx, y: cy, tx: cx, ty: cy + 140 };
  else if (kind === 'add-sfx') ov = { id: uid(), type: 'sfx', text: '쾅', size: 90, x: cx, y: cy, rot: -6, font: project.sfxFont || '', strokeW: 10, fill: '#000', stroke: '#fff' };
  else ov = { id: uid(), type: 'caption', text: '캡션', size: 26, x: isWT(pg) ? 40 : b[0] + 3, y: isWT(pg) ? cy : b[1] + 3 };
  snap(pi); pg.overlays.push(ov); saveProject(); selectOv(pi, ov.id);
}
/* 선택한 말풍선을 가장 가까운 말풍선과 잇는다 (같은 화자를 먼저 고른다) */
function mergeSel(mode) {
  const ov = selOv(), pi = sel && sel.pi, pg = project.pages[pi];
  if (!ov || ov.type !== 'bubble') { showToast('합칠 말풍선을 먼저 눌러 고르세요.'); return; }
  const G = bubbleGroups(pg.overlays), myRoot = G.rootOf(ov.id);
  const cand = pg.overlays.filter(o => o.type === 'bubble' && o.id !== ov.id && G.rootOf(o.id) !== myRoot);
  if (!cand.length) { showToast('이 페이지에 합칠 다른 말풍선이 없어요.'); return; }
  const score = o => Math.hypot(o.x - ov.x, o.y - ov.y) * ((o.speaker || '') === (ov.speaker || '') && ov.speaker ? 0.6 : 1);
  const other = cand.sort((a, b) => score(a) - score(b))[0];
  snap(pi);
  // 읽는 순서상 뒤(아래) 풍선이 꼬리를 가진다. 앞 풍선 꼬리는 묶음 안으로 숨는다
  const [first, second] = (other.y + other.x * 0.3) < (ov.y + ov.x * 0.3) ? [other, ov] : [ov, other];
  second.link = first.id; second.linkMode = mode || 'fuse'; first.noTail = true; second.noTail = false;
  const LA = bubbleLayout(first), LB = bubbleLayout(second);
  let dx = second.x - first.x, dy = second.y - first.y, D = Math.hypot(dx, dy);
  if (D < 1) { dx = 0.6; dy = 0.8; D = 1; }
  const ux = dx / D, uy = dy / D, touch = ellR(LA, ux, uy) + ellR(LB, -ux, -uy);
  const want = second.linkMode === 'fuse' ? touch * 0.78 : Math.max(D, touch + Math.max(LA.fs, LB.fs) * 2.6);
  if (second.linkMode === 'fuse' || D < want) {
    const nx = first.x + ux * want, ny = first.y + uy * want, mx = nx - second.x, my = ny - second.y;
    second.x = Math.round(nx); second.y = Math.round(ny); second.tx += mx; second.ty += my;
  }
  saveProject(); refreshSelBox(pi); drawCanvas(pi);
  showToast(second.linkMode === 'fuse' ? '말풍선을 겹쳐 붙였어요.' : '말풍선을 다리로 이었어요.');
}
function unlinkSel() {
  const ov = selOv(); if (!ov) return;
  const pi = sel.pi, pg = project.pages[pi];
  snap(pi);
  const G = bubbleGroups(pg.overlays), grp = G.groups.get(G.rootOf(ov.id)) || [ov];
  grp.forEach(o => { delete o.link; delete o.linkMode; o.noTail = false; });
  saveProject(); refreshSelBox(pi); drawCanvas(pi);
}
function deleteSel() {
  const ov = selOv(); if (!ov) return;
  const pi = sel.pi, pg = project.pages[pi];
  snap(pi);
  pg.overlays = pg.overlays.filter(o => o.id !== ov.id);
  if (ov.key) (pg.deletedKeys = pg.deletedKeys || []).push(ov.key);
  saveProject(); selectOv(pi, null);
}
function bindCompose() {
  const sec = $('#sec-compose');
  sec.addEventListener('pointerdown', e => { if (e.target.dataset && e.target.dataset.selp === 'font') loadAllFontCss(); });
  sec.addEventListener('focusin', e => { if (e.target.dataset && e.target.dataset.selp === 'font') loadAllFontCss(); });
  sec.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('#inspector')) sec._snapped = false; });
  sec.addEventListener('input', e => {
    if (!e.target.closest('#inspector')) return;
    const pi = curPage, pg = project.pages[pi]; if (!pg) return;
    if ((e.target.dataset.f === 'fxamt' || e.target.dataset.f === 'fxopt') && e.target.closest('#fx-list')) {
      const p = pg.panels[Number(e.target.closest('.fx-item').dataset.q)];
      if (applyFxInput(p, e.target)) { saveProject(); drawCanvas(pi); } return;
    }
    if (e.target.dataset.crop) {
      const p = pg.panels[Number(e.target.dataset.q)];
      p[e.target.dataset.crop === 'x' ? 'cropX' : 'cropY'] = Number(e.target.value);
      saveProject(); drawCanvas(pi); return;
    }
    const ov = selOv(); if (!ov) return;
    if (!sec._snapped) { snap(pi); sec._snapped = true; }
    if (e.target.id === 'selta-' + pi) { ov.text = e.target.value; writeBackText(pg, ov); ensureFonts(ov.text).then(() => drawCanvas(pi)); }
    else if (e.target.dataset.selp === 'size') ov.size = Number(e.target.value);
    else if (e.target.dataset.selp === 'rot') ov.rot = Number(e.target.value);
    else if (e.target.dataset.selp === 'strokeW') ov.strokeW = Number(e.target.value);
    else if (e.target.dataset.selp === 'fill') ov.fill = e.target.value;
    else if (e.target.dataset.selp === 'stroke') ov.stroke = e.target.value;
    else if (e.target.dataset.selp === 'font') { ov.font = e.target.value; ensureOvFonts([ov]).then(() => drawCanvas(pi)); }
    else if (e.target.dataset.selp === 'linkMode') {
      const G = bubbleGroups(pg.overlays), grp = G.groups.get(G.rootOf(ov.id)) || [];
      grp.forEach(o => { if (o.link) o.linkMode = e.target.value; });
      if (e.target.value === 'bridge') {   // 너무 붙어 있으면 다리가 안 보이니 조금 떼어 놓는다
        grp.forEach(o => { const a = grp.find(m => m.id === o.link); if (!a) return;
          const LA = bubbleLayout(a), LB = bubbleLayout(o); let dx = o.x - a.x, dy = o.y - a.y; const D = Math.hypot(dx, dy) || 1; const ux = dx / D, uy = dy / D;
          const want = ellR(LA, ux, uy) + ellR(LB, -ux, -uy) + Math.max(LA.fs, LB.fs) * 2.6;
          if (D < want) { const nx = a.x + ux * want, ny = a.y + uy * want; o.tx += nx - o.x; o.ty += ny - o.y; o.x = Math.round(nx); o.y = Math.round(ny); } });
      }
    }
    else if (e.target.dataset.selp === 'noTail') { ov.noTail = e.target.checked; }
    else if (e.target.dataset.selp === 'tailW') { ov.tailW = Number(e.target.value) / 100; }
    else if (e.target.dataset.selp === 'sx' || e.target.dataset.selp === 'sy') { ov[e.target.dataset.selp] = Number(e.target.value) / 100; const o = e.target.previousElementSibling; if (o && o.tagName === 'OUTPUT') o.textContent = e.target.value + '%'; }
    else if (e.target.dataset.selp === 'style') {
      ov.style = e.target.value;
      // 콘티 쪽 값도 맞춰 둔다 (다시 동기화돼도 유지)
      if (ov.key) { const [pid, kind, idx] = ov.key.split('|'); const pp = pg.panels.find(x => x.id === pid);
        if (pp && kind === 'd' && pp.dialogue[Number(idx)]) pp.dialogue[Number(idx)].style = ov.style === 'normal' ? undefined : ov.style;
        if (pp && kind === 'c') pp.caption_style = ov.style; }
    }
    else return;
    saveProject(); drawCanvas(pi);
  });
  sec.addEventListener('change', () => { sec._snapped = false; });
  sec.addEventListener('click', async e => {
    const pi = curPage, pg = project.pages[pi];
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.page !== undefined) { setPage(Number(t.dataset.page)); return; }
    if (t.dataset.zoom) { if (t.dataset.zoom === 'fit') setZoom(1); else zoomStep(t.dataset.zoom === 'in' ? 1 : -1); return; }
    if (t.dataset.hist) { t.dataset.hist === 'undo' ? undo() : redo(); return; }
    if (t.id === 'btn-page-tools') { const on = $('#ws').classList.contains('show-tools') && ($('#ws').classList.contains('sheet-open') || isDesk()); if (on) closeSheet(); else openSheet(true); return; }
    if (t.id === 'insp-close') { if (sel) selectOv(curPage, null); closeSheet(); return; }
    if (!pg) return;
    if (t.dataset.q) {
      const ov = selOv(); if (!ov) return;
      const q = t.dataset.q;
      if (q === 'text') { openSheet(false, true); setTimeout(() => { const ta = document.getElementById('selta-' + pi); if (ta) { ta.focus(); ta.select(); } }, 80); }
      else if (q === 'more') openSheet(false, true);
      else if (q === 'zoom') { if (zoom > 1) setZoom(1); else zoomToSel(); t.textContent = zoom > 1 ? '맞춤 보기' : '확대'; }
      else if (q === 'tail') { tailMode = !tailMode; refreshSelBox(pi); drawCanvas(pi); }
      else if (q === 'smaller' || q === 'bigger') {
        const range = { bubble: [18, 64], sfx: [30, 260], caption: [16, 54] }[ov.type], st = ov.type === 'sfx' ? 8 : 2;
        snap(pi); ov.size = clamp(ov.size + (q === 'bigger' ? st : -st), range[0], range[1]);
        saveProject(); drawCanvas(pi);
        const v = $('.q-size-v', $('#inspector')); if (v) v.textContent = ov.size;
        const r = $('[data-selp=size]', $('#inspector')); if (r) r.value = ov.size;
      }
      return;
    }
    const selp = t.dataset.selp, pact = t.dataset.pact;

    if (selp === 'del') { deleteSel(); return; }
    if (selp === 'merge') { mergeSel(t.dataset.mode); return; }
    if (selp === 'unlink') { unlinkSel(); return; }
    if (!pact) return;
    if (pact === 'reset') {
      if (!(await uiConfirm({ title: '말풍선 위치 초기화', message: '이 페이지의 말풍선, 효과음, 캡션을 처음 위치로 되돌릴까요? (실행 취소로 되돌릴 수 있어요)', okText: '초기화' }))) return;
      snap(pi); resetOverlays(pi); sel = null; saveProject(); refreshSelBox(pi); drawCanvas(pi);
    }
    else if (pact === 'jpg') { if (isWT(pg)) await exportSingleLong(); else await exportPageJpg(pi); }
    else if (pact === 'merge') mergeSel('fuse');
    else if (pact.startsWith('add-')) addOverlay(pact);
  });
  $('#sheet-back').addEventListener('click', closeSheet);
  // 방향 버튼: 누르고 있으면 계속, 점점 빠르게
  (() => {
    let timer = null;
    const stop = () => { if (timer) { clearTimeout(timer); timer = null; saveProject(); } };
    sec.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-nudge]'); if (!b) return;
      e.preventDefault();
      const ov = selOv(); if (!ov) return;
      const d = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[b.dataset.nudge];
      snap(curPage);
      let n = 0;
      const step = () => {
        const k = Math.max(1, Math.round(uiK * (n < 6 ? 1 : n < 16 ? 3 : 6)));
        if (tailMode && ov.type === 'bubble') { ov.tx += d[0] * k; ov.ty += d[1] * k; }
        else { ov.x += d[0] * k; ov.y += d[1] * k; if (ov.type === 'bubble') { ov.tx += d[0] * k; ov.ty += d[1] * k; } }
        drawCanvas(curPage); n++;
        timer = setTimeout(step, n === 1 ? 320 : 50);
      };
      step();
    });
    ['pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, stop));
    sec.addEventListener('pointerout', e => { if (timer && e.target.closest && e.target.closest('[data-nudge]') && !e.target.closest('[data-nudge]').contains(e.relatedTarget)) stop(); });
  })();

  $('#queue').addEventListener('click', e => {
    const r = e.target.closest('[data-retry]');
    if (r) { const [pi, qi] = r.dataset.retry.split(':').map(Number); regenOne(pi, qi); return; }
    const li = e.target.closest('[data-goto]'); if (!li) return;
    setPage(Number(li.dataset.goto));
    if (!isDesk()) $('#stage').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  });
  // 시트 손잡이를 아래로 끌면 닫힘
  (() => {
    const ins = $('#inspector'); let y0 = null;
    ins.addEventListener('pointerdown', e => { if (e.target.closest('.sheet-handle, .insp-head') && !e.target.closest('button')) { y0 = e.clientY; ins.setPointerCapture(e.pointerId); } });
    ins.addEventListener('pointermove', e => { if (y0 === null || isDesk()) return; const d = Math.max(0, e.clientY - y0); ins.style.transform = `translateY(${d}px)`; });
    ins.addEventListener('pointermove', e => { if (y0 === null || isDesk()) return; if (e.clientY - y0 < -40) ins.classList.add('full'); });
    const up = e => {
      if (y0 === null) return; const d = e.clientY - y0; y0 = null; ins.style.transform = '';
      if (Math.abs(d) < 6) { if (!e.target.closest('button')) ins.classList.toggle('full'); return; }
      if (d > 70) { if (ins.classList.contains('full') && sel && !$('#ws').classList.contains('show-tools')) ins.classList.remove('full'); else { if (sel) selectOv(curPage, null); closeSheet(); } }
    };

    ins.addEventListener('pointerup', up); ins.addEventListener('pointercancel', up);
  })();
  // Ctrl+휠 확대 (데스크톱)
  $('#stage').addEventListener('wheel', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const r = $('#stage').getBoundingClientRect();
    setZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), { x: e.clientX - r.left, y: e.clientY - r.top });
  }, { passive: false });
  // 두 손가락 확대 (작업대 안)
  (() => {
    const st = $('#stage'); let pinch = null;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    st.addEventListener('touchstart', e => { if (e.touches.length === 2) { pinch = { d: dist(e.touches), z: zoom }; } }, { passive: true });
    st.addEventListener('touchmove', e => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const r = st.getBoundingClientRect();
      setZoom(pinch.z * dist(e.touches) / pinch.d, { x: (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top });
    }, { passive: false });
    st.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; });
  })();
  window.addEventListener('resize', debounce(() => { if (curTab === 'generate') applyZoom(); if (isDesk()) { $('#ws').classList.remove('sheet-open'); $('#sheet-back').hidden = true; } }, 120));
  // 단축키
  document.addEventListener('keydown', e => {
    if (curTab !== 'generate' || document.body.classList.contains('modal-open')) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !typing && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && !typing && (e.key === 'y' || e.key === 'Y')) { e.preventDefault(); redo(); return; }
    if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); zoomStep(1); return; }
    if (mod && e.key === '-') { e.preventDefault(); zoomStep(-1); return; }
    if (mod && e.key === '0') { e.preventDefault(); setZoom(1); return; }
    if (typing) return;
    const ov = selOv(); if (!ov) return;
    if (e.key === 'Escape') { selectOv(curPage, null); closeSheet(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel(); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
    e.preventDefault();
    if (!e.repeat) snap(curPage);
    const n = e.shiftKey ? 10 : 1;
    ov.x += d[0] * n; ov.y += d[1] * n; if (ov.type === 'bubble') { ov.tx += d[0] * n; ov.ty += d[1] * n; }
    saveProject(); drawCanvas(curPage);
  });
}

/* 생성 대기열 목록 */
function renderQueue() {
  const box = $('#queue'); if (!box) return;
  const items = [];
  project.pages.forEach((pg, pi) => pg.panels.forEach((p, qi) => items.push({ pg, pi, p, qi })));
  const imgItems = items.filter(i => i.p.kind !== 'text'), done = imgItems.filter(i => imgCache.has(i.p.id)).length;
  $('#queue-sum').textContent = items.length ? `${done}/${imgItems.length} 완료` : '';
  $('#queue-wrap').hidden = !items.length;
  box.innerHTML = items.map(({ pg, pi, p, qi }) => {
    const im = imgCache.get(p.id), g = genState.get(p.id);
    const [cls, txt] = p.kind === 'text' ? ['', '글자 컷'] : g === 'run' ? ['run', '생성 중'] : g === 'fail' ? ['err', '실패'] : im ? ['ok', '완료'] : ['', '대기'];
    return `<li data-goto="${pi}" class="${g === 'run' ? 'cur' : ''}"><span class="q-th">${im ? `<img src="${im.url}" alt="">` : ''}</span>
      <span class="q-name">${isWT(pg) ? '' : (pi + 1) + 'p '}${qi + 1}컷 ${esc(p.shot || '')}</span>
      <span class="q-right"><span class="tag ${cls}">${txt}</span>${g === 'fail' ? `<button type="button" class="btn sm" data-retry="${pi}:${qi}">다시</button>` : ''}</span></li>`;
  }).join('');
}
/* ===== 내보내기 ===== */
async function renderPageCanvas(pi) {
  const pg = project.pages[pi];
  const txt = pg.panels.flatMap(p => [p.caption, ...p.dialogue.map(d => d.text), ...p.sfx.map(s => s.text)]).join('') + (pg.overlays || []).map(o => o.text).join('');
  await ensureFonts(txt);
  await ensureOvFonts(pg.overlays);
  try { await document.fonts.ready; } catch (e) { /* ignore */ }
  const geo = pageGeom(pg);
  const c = document.createElement('canvas'); c.width = geo.W; c.height = geo.H;
  drawPage(c.getContext('2d'), pi, false);
  return c;
}
/* 저장 형식 */
const EX_FMT = { webp: { mime: 'image/webp', q: 0.92 }, png: { mime: 'image/png' }, jpg: { mime: 'image/jpeg', q: 0.92 } };
const exFmt = () => EX_FMT[project.exFmt] ? project.exFmt : 'jpg';
const exExt = () => exFmt();
const EXT_UP = () => exFmt() === 'webp' ? 'WebP' : exFmt().toUpperCase();
function canvasBlob(c) {
  const f = EX_FMT[exFmt()];
  return new Promise((res, rej) => c.toBlob(b => {
    if (!b) return rej(new Error('이미지를 만들지 못했어요. 캔버스가 너무 크면 PNG 대신 JPG나 WebP를 써 보세요.'));
    if (b.type !== f.mime) return rej(new Error(`이 브라우저는 ${EXT_UP()} 저장을 지원하지 않아요. 다른 형식을 골라 주세요.`));
    res(b);
  }, f.mime, f.q));
}
async function renderPageBlob(pi) {
  return canvasBlob(await renderPageCanvas(pi));
}
/* 웹툰 조각 컷 선 계산: 말풍선/캡션/효과음을 가로지르면 최대 400px 위로 올린다 */
function planSlices(pg, maxH) {
  const H = pageGeom(pg).H, boxes = (pg.overlays || []).map(overlayBBox).map(b => [b[0], b[1] - 6, b[2], b[3] + 6]);
  const cuts = [0]; let start = 0;
  while (H - start > maxH) {
    const target = start + maxH; let cut = target;
    for (let it = 0; it < 20; it++) {
      const hit = boxes.filter(b => b[1] < cut && b[3] > cut);
      if (!hit.length) break;
      cut = Math.floor(Math.min(...hit.map(b => b[1])));
    }
    if (boxes.some(b => b[1] < cut && b[3] > cut) || target - cut > 400 || cut <= start) cut = target;
    cuts.push(cut); start = cut;
  }
  cuts.push(H);
  return cuts;
}
async function sliceBlobs(pi, maxH) {
  const full = await renderPageCanvas(pi), cuts = planSlices(project.pages[pi], maxH), out = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const h = cuts[i + 1] - cuts[i], c = document.createElement('canvas'); c.width = full.width; c.height = h;
    c.getContext('2d').drawImage(full, 0, cuts[i], full.width, h, 0, 0, full.width, h);
    out.push(await canvasBlob(c));
  }
  return out;
}
async function exportSingleLong() {
  const btn = $('#btn-single'); btn.disabled = true;
  const nm = `webtoon.${exExt()}`;
  try { setStatus('#export-status', `긴 ${EXT_UP()} 렌더링 중...`); download(await renderPageBlob(0), nm); setStatus('#export-status', '완료: ' + nm); showToast(nm + '를 저장했어요.'); }
  catch (e) { console.error(e); setStatus('#export-status', e.message, true); }
  btn.disabled = false;
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const pad2 = n => String(n).padStart(2, '0');
async function exportPageJpg(pi) { try { download(await renderPageBlob(pi), `p${pad2(pi + 1)}.${exExt()}`); } catch (e) { showToast(e.message); } }
function safeName(s) { return (s || '').replace(/[\\/:*?"<>|]/g, '').trim(); }
async function exportZip() {
  if (!project.pages.length) { setStatus('#export-status', '내보낼 페이지가 없습니다.', true); return; }
  const btn = $('#btn-zip'); btn.disabled = true;
  try {
    const folder = safeName($('#ex-folder').value) || '2026012345 홍길동 B 기말과제';
    const zip = new JSZip(), dir = zip.folder(folder);
    if (isWT(project.pages[0])) {
      setStatus('#export-status', '웹툰을 조각내는 중...');
      const blobs = await sliceBlobs(0, Number($('#ex-slice').value) || 1280);
      blobs.forEach((b, i) => dir.file(`${String(i + 1).padStart(3, '0')}.${exExt()}`, b));
      const blob = await zip.generateAsync({ type: 'blob' });
      download(blob, folder + '.zip');
      setStatus('#export-status', `완료: ${folder}.zip (${blobs.length}장, ${(blob.size / 1024 / 1024).toFixed(1)}MB)`); showToast('ZIP을 저장했어요.');
      btn.disabled = false; return;
    }
    for (let i = 0; i < project.pages.length; i++) {
      setStatus('#export-status', `${i + 1}/${project.pages.length} 페이지 렌더링 중...`);
      dir.file(`p${pad2(i + 1)}.${exExt()}`, await renderPageBlob(i));
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    download(blob, folder + '.zip');
    setStatus('#export-status', `완료: ${folder}.zip (${(blob.size / 1024 / 1024).toFixed(1)}MB)`); showToast('ZIP을 저장했어요.');
  } catch (e) { console.error(e); setStatus('#export-status', e.message, true); }
  btn.disabled = false;
}

/* ===== 데모 ===== */
async function loadDemo(kind) {
  if (project.pages.length && !(await uiConfirm({ title: '데모 불러오기', message: '현재 콘티를 데모 데이터로 바꿉니다. 계속할까요?', okText: '바꾸기', danger: true }))) return;
  await clearProjectImages();
  const mk = (shot, note, characters, prompt, dialogue, sfx, caption, neg) => ({ id: uid(), shot, note, characters, prompt, negative_extra: neg || '', dialogue: dialogue.map(([speaker, text, style]) => (style ? { speaker, text, style } : { speaker, text })), sfx: sfx.map(text => ({ text })), caption: caption || '', cropX: .5, cropY: .5, seed: null });
  const wtDemo = kind === 'webtoon';
  const wt = (p, height, gap, border) => Object.assign(p, { height, gap_after: gap, border });
  const pages = wtDemo ? [] : [
    { layout: 'p6a', overlays: [], panels: [
      mk('ELS·약한 부감', '비 내리는 관도 옆 주막 전경. 처마 끝 빗줄기를 전경에 걸고 모래주머니는 왼쪽 아래에.', [], 'no humans, scenery, extreme long shot, slight high angle, old korean roadside tavern (jumak) beside a dirt road, thatched roof, 1.4::heavy rain pouring off the eaves in the foreground::, stacked wet sandbags in the lower left of the yard, muddy courtyard, misty mountains, muted teal-ochre palette, calm before the storm', [], ['쏴아아'], '관도 옆 마을 주막. 신시.'),
      mk('FS·아이레벨', '평상에 걸터앉아 짚신을 벗는 진. 꼬리 위에서 졸고 있는 유.', ['진', '유'], 'duo, full body, eye level, 1.4::sitting on the edge of a raised wooden maru floor::, bending forward to untie a straw sandal, a small child asleep on the traveler\'s tail, rainy window, muted teal-ochre palette', [], [], ''),
      mk('CU·POV', '창호지에 비친 그림자가 딱 멈춤.', [], 'no humans, close-up, pov, 1.4::traditional korean hanok wooden door with hanji paper::, 1.5::shadow of a man wearing a gat hat cast on the paper::, suspense', [], [], ''),
      mk('ECU·인서트', '짚신 끈을 풀던 손이 멈춤. 꼬리가 유를 안쪽으로 당김.', ['진', '유'], 'close-up, hands focus, a hand frozen on a half-untied straw sandal, 1.4::a tail wrapping protectively around a sleeping child::', [], [], ''),
      mk('BS·정면', '눈만 가늘게. 칸 오른쪽 여백을 크게.', ['진'], 'solo, upper body, front view, face partly in shadow, 1.4::narrowed eyes glancing sideways toward the door::', [['진', '……누구지.']], [], ''),
      mk('MS·OTS', '유가 눈을 비비며 고개를 듦. 진은 문만 봄.', ['진', '유'], 'duo, medium shot, indoors, over-the-shoulder view, 1.4::rubbing one eye with a fist, sleepy pouting face::', [['유', '진. 밥 머거.'], ['진', '눈부터 떠.']], [], ''),
    ] },
    { layout: 'p5a', overlays: [], panels: [
      mk('FS·로우앵글', '판자문이 벌컥 열리고 사내가 문턱에 걸려 고꾸라짐.', ['하운'], 'solo, full body, 1.4::low angle, dynamic::, wooden door flung open, a young scholar tripping over the threshold, 1.5::wet papers and raindrops frozen mid-air::, comedic chaos', [], ['우당탕!!'], ''),
      mk('CU·바닥 높이', '또르르 굴러온 붓통이 진의 맨발에 닿음.', [], 'no humans, close-up, ground level, 1.5::a cylindrical bamboo brush case rolling across wooden floorboards::', [], ['또르르'], ''),
      mk('ECU·인서트', '유를 감고 있던 꼬리가 천천히 풀림.', ['진', '유'], 'close-up, tail focus, 1.4::a tail slowly uncoiling::', [], [], ''),
      mk('BS·유 정면', '금색 눈을 동그랗게.', ['유'], 'solo, child, upper body, front view, 1.4::wide round sparkling eyes::', [['유', '밥\n떨어져써?']], [], ''),
      mk('MS·부감', '엎드린 채 붓통을 집는 사내.', ['하운', '진'], 'duo, medium shot, 1.4::high angle::, a young scholar lying face down reaching for a brush case, sheepish smile', [['하운', '붓이오.\n먹으면 배탈 나겠소.']], [], ''),
    ] },
  ];
  const X = (p, o) => Object.assign(p, o);
  if (!wtDemo) {
    const [a, b] = pages;
    X(a.panels[0], { kind: 'background', caption_style: 'place' });
    X(a.panels[2], { kind: 'insert', fx: ['vignette'] });
    X(a.panels[4], { fx: ['focus'] }); a.panels[4].dialogue[0].style = 'whisper';
    a.panels[5].dialogue[1].style = 'box';
    b.layout = 'p5c';
    X(b.panels[0], { shape: 'slant', fx: ['speed'] });
    X(b.panels[1], { kind: 'insert' });
    X(b.panels[2], { kind: 'effect', shape: 'round', fx: ['soft'] });
    b.panels[3].dialogue[0].style = 'shout';
    b.panels[4].dialogue[0].style = 'thought';
  }
  if (wtDemo) {
    const src = [
      wt(mk('ELS·약한 부감', '비 내리는 관도 옆 주막 전경. 처마 끝 빗줄기를 전경에 걸고 모래주머니는 왼쪽 아래에.', [], 'no humans, scenery, extreme long shot, slight high angle, old korean roadside tavern (jumak) beside a dirt road, thatched roof, 1.4::heavy rain pouring off the eaves in the foreground::, stacked wet sandbags in the lower left of the yard, muddy courtyard, misty mountains, muted teal-ochre palette, calm before the storm', [], ['쏴아아'], '관도 옆 마을 주막. 신시.'), 'xl', 'normal', false),
      wt(mk('FS·아이레벨', '평상에 걸터앉아 짚신을 벗는 진. 꼬리 위에서 졸고 있는 유.', ['진', '유'], 'duo, full body, eye level, 1.4::sitting on the edge of a raised wooden maru floor::, bending forward to untie a straw sandal, a small child asleep on the traveler\'s tail, rainy window, muted teal-ochre palette', [], [], ''), 'm', 'long', true),
      wt(mk('CU·POV', '창호지에 비친 그림자가 딱 멈춤.', [], 'no humans, close-up, pov, 1.4::traditional korean hanok wooden door with hanji paper::, 1.5::shadow of a man wearing a gat hat cast on the paper::, suspense', [], [], ''), 'l', 'tight', true),
      wt(mk('ECU·인서트', '짚신 끈을 풀던 손이 멈춤. 꼬리가 유를 안쪽으로 당김.', ['진', '유'], 'close-up, hands focus, a hand frozen on a half-untied straw sandal, 1.4::a tail wrapping protectively around a sleeping child::', [], [], ''), 's', 'normal', true),
      wt(mk('BS·정면', '눈만 가늘게. 칸 오른쪽 여백을 크게.', ['진'], 'solo, upper body, front view, face partly in shadow, 1.4::narrowed eyes glancing sideways toward the door::', [['진', '……누구지.']], [], ''), 'm', 'long', false),
      wt(mk('MS·OTS', '유가 눈을 비비며 고개를 듦. 진은 문만 봄.', ['진', '유'], 'duo, medium shot, indoors, over-the-shoulder view, 1.4::rubbing one eye with a fist, sleepy pouting face::', [['유', '진. 밥 머거.'], ['진', '눈부터 떠.']], [], ''), 'm', 'normal', true),
      wt(mk('FS·로우앵글', '판자문이 벌컥 열리고 사내가 문턱에 걸려 고꾸라짐.', ['하운'], 'solo, full body, 1.4::low angle, dynamic::, wooden door flung open, a young scholar tripping over the threshold, 1.5::wet papers and raindrops frozen mid-air::, comedic chaos', [], ['우당탕!!'], ''), 'xl', 'tight', false),
      wt(mk('CU·바닥 높이', '또르르 굴러온 붓통이 진의 맨발에 닿음.', [], 'no humans, close-up, ground level, 1.5::a cylindrical bamboo brush case rolling across wooden floorboards::', [], ['또르르'], ''), 's', 'normal', true),
      wt(mk('BS·유 정면', '금색 눈을 동그랗게.', ['유'], 'solo, child, upper body, front view, 1.4::wide round sparkling eyes::', [['유', '밥\n떨어져써?']], [], ''), 'm', 'normal', true),
      wt(mk('MS·부감', '엎드린 채 붓통을 집는 사내.', ['하운', '진'], 'duo, medium shot, 1.4::high angle::, a young scholar lying face down reaching for a brush case, sheepish smile', [['하운', '붓이오.\n먹으면 배탈 나겠소.']], [], ''), 'l', 'normal', true),
    ];
    X(src[0], { kind: 'background', fx: ['fadeBottom'], caption_style: 'place' });
    X(src[2], { kind: 'insert', fx: ['vignette'] });
    src[4].dialogue[0].style = 'whisper'; X(src[4], { fx: ['focus'] });
    src.splice(6, 0, X(wt(mk('', '정적. 다음 순간.', [], '', [], [], '그 순간—'), 's', 'tight', true), { kind: 'text', bg: 'black' }));
    X(src[7], { shape: 'slant', fx: ['speed'] });
    src[9].dialogue[0].style = 'shout';
    pages.push({ layout: 'webtoon', width: 800, panels: src, overlays: [] });
  }
  project = newProject(); project.pages = pages; undoStack.length = 0; redoStack.length = 0; curPage = 0; zoom = 1; sel = null; genState.clear(); project.pageCount = 2;
  project.format = wtDemo ? 'webtoon' : 'page'; project.panelCount = 10;
  $('#in-format').value = project.format; $('#in-wwidth').value = project.webtoonW; $('#in-panels').value = project.panelCount; $('#in-pages').value = project.pageCount; $('#ex-slice').value = String(project.sliceH); applyFormatUI();
  project.script = wtDemo ? '(웹툰 데모) #1 관도 옆 마을 주막 / 신시' : '(데모) #1 관도 옆 마을 주막 / 신시';
  settings.demo = true; saveSettings();
  await ensureFonts(pages.flatMap(pg => pg.panels.flatMap(p => [p.caption, ...p.dialogue.map(d => d.text), ...p.sfx.map(s => s.text)])).join(''));
  pages.forEach((_, i) => syncOverlays(i));
  saveProjectNow();
  $('#in-script').value = project.script;
  renderStory(); renderCompose();
  setGenStatus('데모 모드: 이미지 생성은 회색 자리표시 이미지로 대체되며 API를 호출하지 않습니다.');
  $('#demo-flag') && ($('#demo-flag').checked = true);
}
function ensureDemoToggle() {
  const lab = document.createElement('label');
  lab.className = 'switch';
  lab.innerHTML = '<input type="checkbox" id="demo-flag"><span class="sw" aria-hidden="true"></span><span>데모 이미지 사용</span>';
  $('#demo-row').after(lab);
  const cb = $('#demo-flag'); cb.checked = !!settings.demo;
  cb.addEventListener('change', () => { settings.demo = cb.checked; saveSettings(); updateStatus(); });
}

/* ===== 셸: 설정 항목 내비, 상태 표시, 보조 동작 ===== */
function bindShell() {
  // 설정 항목: 데스크톱은 왼쪽 목록 + 오른쪽 내용, 폰·태블릿은 목록 -> 하위 화면
  const groups = $$('.set-body > .group'), nav = $('#set-nav'), secS = $('#sec-settings');
  const LS_SETG = 'naiComic.setGroup.v1';
  const GI = { start: 'i-play', nai: 'i-generate', llm: 'i-input', style: 'i-edit', chars: 'i-bubble', fonts: 'i-caption', sync: 'i-refresh', backup: 'i-export' };
  nav.innerHTML = groups.map(g => `<button type="button" data-setg="${g.dataset.g}" class="${g.dataset.g === 'start' ? 'sn-start' : ''}">
      <span class="sn-ic" aria-hidden="true"><svg><use href="#${GI[g.dataset.g] || 'i-settings'}"/></svg></span>
      <span class="sn-t"><b>${esc($('.g-title', g).textContent)}</b><small>${esc(($('.g-help', g) || {}).textContent || '')}</small></span>
      <span class="tag" data-setchip="${g.dataset.g}" hidden></span>
      <svg class="sn-chev" aria-hidden="true"><use href="#i-chev"/></svg></button>`).join('');
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'sub-back'; back.innerHTML = '<svg aria-hidden="true"><use href="#i-chev"/></svg><span>설정</span>';
  $('.set-body').prepend(back);
  let curG = 'start';
  const showGroup = (id, fromNav) => {
    curG = id;
    groups.forEach(g => { const on = g.dataset.g === id; g.classList.toggle('is-current', on); if (on && g.tagName === 'DETAILS') g.open = true; });
    $$('[data-setg]', nav).forEach(b => b.setAttribute('aria-current', b.dataset.setg === id ? 'true' : 'false'));
    if (!isDesk()) {
      secS.classList.toggle('sub', !!fromNav && id !== 'start');
      const tt = $('#top-title'); if (tt) tt.textContent = secS.classList.contains('sub') ? $('.g-title', groups.find(g => g.dataset.g === id)).textContent : '설정';
    }
    try { localStorage.setItem(LS_SETG, id); } catch (e) { /* ignore */ }
  };
  const leaveSub = () => { secS.classList.remove('sub'); const tt = $('#top-title'); if (tt && curTab === 'settings') tt.textContent = '설정'; window.scrollTo(0, 0); };
  window.__leaveSettingsSub = leaveSub;
  back.addEventListener('click', leaveSub);
  nav.addEventListener('click', e => {
    const b = e.target.closest('[data-setg]'); if (!b) return;
    showGroup(b.dataset.setg, true); window.scrollTo(0, 0);
    if (!isDesk()) requestAnimationFrame(() => back.focus({ preventScroll: true }));
  });
  document.addEventListener('click', e => { const b = e.target.closest('[data-setopen]'); if (b) { showGroup(b.dataset.setopen, true); window.scrollTo(0, 0); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && secS.classList.contains('sub') && !document.body.classList.contains('modal-open') && curTab === 'settings') leaveSub(); });
  let g0 = null; try { g0 = localStorage.getItem(LS_SETG); } catch (e) { /* ignore */ }
  showGroup(isDesk() && groups.some(g => g.dataset.g === g0) ? g0 : 'start');
  matchMedia('(min-width:1024px)').addEventListener('change', ev => { if (ev.matches) { secS.classList.remove('sub'); showGroup(curG === 'start' ? 'start' : curG); } else secS.classList.remove('sub'); });
  // 키 보기/숨기기
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-reveal]'); if (!b) return;
    const inp = document.getElementById(b.dataset.reveal); if (!inp) return;
    const show = inp.type === 'password'; inp.type = show ? 'text' : 'password';
    b.setAttribute('aria-label', show ? '키 숨기기' : '키 보기'); b.classList.toggle('on', show);
  });
  // 다른 탭으로 이동 버튼
  document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) showTab(b.dataset.go, { scroll: true }); });
  // 형식 세그먼트 <-> select
  const fmt = $('#in-format');
  const syncSeg = () => $$('[data-fmt]').forEach(b => b.setAttribute('aria-checked', b.dataset.fmt === fmt.value ? 'true' : 'false'));
  $$('[data-fmt]').forEach(b => b.addEventListener('click', () => { if (fmt.value === b.dataset.fmt) return; fmt.value = b.dataset.fmt; fmt.dispatchEvent(new Event('change')); syncSeg(); }));
  fmt.addEventListener('change', syncSeg); syncSeg();
  // 대본 글자 수
  if (isDesk() || (project.range || project.extra)) $('#more-opts').open = true;
  const sc = $('#in-script'), cnt = () => { $('#script-count').textContent = sc.value ? `${sc.value.length.toLocaleString()}자` : ''; };
  sc.addEventListener('input', cnt); cnt();
  // 폰 키보드가 올라오면 하단 탭/버튼 숨김
  if (window.visualViewport) {
    const vv = window.visualViewport;
    const onVV = () => document.body.classList.toggle('kb-open', window.innerHeight - vv.height > 140 && /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || ''));
    vv.addEventListener('resize', onVV); document.addEventListener('focusout', () => setTimeout(onVV, 50));
  }
  if (isDesk()) $('#queue-wrap').open = true;
  updateStatus();
}
let statusQueued = 0;
function updateStatusSoon() { if (statusQueued) return; statusQueued = requestAnimationFrame(() => { statusQueued = 0; updateStatus(); }); }
function updateStatus() {
  const llm = settings.llm[settings.llmProvider] || {};
  const nai = !!settings.naiKey, ai = !!llm.key, synced = !!syncCreds;
  const tag = (ok, a, b, warn) => `<span class="tag ${ok ? 'ok' : warn ? 'warn' : ''}">${ok ? a : b}</span>`;
  const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
  set('chip-nai', tag(nai, '설정됨', '키 없음', true));
  set('chip-llm', tag(ai, '설정됨', '키 없음', true));
  set('chip-chars', settings.chars.length ? `<span class="tag">${settings.chars.length}명</span>` : '');
  set('chip-sync', tag(synced, '연결됨', '꺼짐'));
  $$('[data-setchip]').forEach(t => {
    const g = t.dataset.setchip;
    const v = g === 'nai' ? (nai ? null : '필요') : g === 'llm' ? (ai ? null : '필요') : null;
    t.hidden = !v; if (v) { t.textContent = v; t.className = 'tag warn'; }
  });
  set('rail-status', `<div class="rs"><span>NovelAI</span>${tag(nai, '준비됨', '키 없음', true)}</div><div class="rs"><span>AI 모델</span>${tag(ai, '준비됨', '키 없음', true)}</div><div class="rs"><span>동기화</span>${tag(synced, '연결됨', '꺼짐')}</div>${settings.demo ? '<div class="rs"><span>모드</span><span class="tag run">데모</span></div>' : ''}`);
  set('top-status', settings.demo ? '<span class="tag run">데모</span>' : (!nai ? '<span class="tag warn">키 없음</span>' : ''));
  // 시작하기 단계
  const st = panelStats();
  const ob = (k, done) => { const li = document.querySelector(`[data-ob=${k}]`); if (li) li.classList.toggle('done', done); };
  ob('key', nai && ai); ob('script', st.total > 0); ob('gen', st.total > 0 && !st.missing);
  const ks = document.querySelector('[data-ob=key] .ob-state'); if (ks) ks.innerHTML = tag(nai && ai, '완료', nai || ai ? '일부만' : '필요', true);
}
async function renderExportPreview() {
  const box = $('#ex-preview'); if (!box) return;
  const st = panelStats();
  $('#ex-count').textContent = st.total ? (isWT(project.pages[0]) ? '웹툰 1개' : `${st.pages}페이지`) : '';
  if (!project.pages.length) { box.innerHTML = emptyHtml('compose', '아직 내보낼 페이지가 없어요.', 'input', '콘티 입력으로'); return; }
  box.innerHTML = project.pages.map((pg, i) => `<figure><div class="ex-img ${isWT(pg) ? 'wt' : ''}" id="exp-${i}"></div><figcaption>${isWT(pg) ? '웹툰 스트립' : 'p' + pad2(i + 1) + '.' + exExt()}</figcaption></figure>`).join('');
  for (let i = 0; i < project.pages.length; i++) {
    const pg = project.pages[i], geo = pageGeom(pg);
    const k = Math.min(1, 600 / geo.W), c = document.createElement('canvas');
    c.width = Math.round(geo.W * k); c.height = Math.round(Math.min(geo.H, isWT(pg) ? geo.W * 3 : geo.H) * k);
    const full = document.createElement('canvas'); full.width = geo.W; full.height = geo.H;
    drawPage(full.getContext('2d'), i, false);
    c.getContext('2d').drawImage(full, 0, 0, geo.W, c.height / k, 0, 0, c.width, c.height);
    const slot = document.getElementById('exp-' + i); if (slot) slot.appendChild(c);
    await new Promise(r => setTimeout(r, 0));
  }
}

/* ===== 초기화 ===== */
async function init() {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
  bindSettings(); bindCharEvents(); ensureDemoToggle(); bindInput(); bindStory(); bindCompose(); bindShell(); bindGuide(); bindDrop();
  refreshSpeakers();
  $('#btn-gen').addEventListener('click', () => runQueue(false));
  $('#btn-gen-all').addEventListener('click', async () => { if (await uiConfirm({ title: '전체 다시 생성', message: '이미 생성된 컷도 모두 다시 생성합니다 (Anlas 소모). 계속할까요?', okText: '다시 생성', danger: true })) runQueue(true); });
  $('#btn-stop').addEventListener('click', () => { abortFlag = true; setGenStatus('중지하는 중...'); });
  $('#btn-zip').addEventListener('click', exportZip);
  $('#btn-single').addEventListener('click', exportSingleLong);
  // 캐릭터 이름 변경 후 화자 목록 갱신
  $('#char-list').addEventListener('input', refreshSpeakers);
  renderStory(); renderCompose();
  await loadUploadedFonts(); refreshFontSelects();
  await loadStoredImages();
  renderStory(); drawAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawAll);
  window.__app = { sliceBlobs, planSlices, get project() { return project; }, get settings() { return settings; }, exportZip, renderPageBlob, loadDemo, runQueue };
}
init();

/* ===== 탭 내비게이션 ===== */
const TABS = ['settings', 'input', 'edit', 'generate', 'export'];
const TAB_ALIAS = { 'sec-settings': 'settings', 'sec-input': 'input', 'sec-story': 'edit', 'sec-gen': 'generate', 'sec-compose': 'generate', 'sec-export': 'export' };
const LS_TAB = 'naiComic.tab.v1';
let curTab = null;
function tabFromHash() { const h = (location.hash || '').slice(1); return TABS.includes(h) ? h : TAB_ALIAS[h] || null; }
let tabSwapTimer = null;
function movePill() {
  const nav = $('#step-nav'), pill = nav && $('.tab-pill', nav), b = nav && $('[role=tab].is-active', nav); if (!pill || !b) return;
  pill.style.width = b.offsetWidth + 'px'; pill.style.height = b.offsetHeight + 'px';
  pill.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`; pill.classList.add('on');
}
/* 탭이 열릴 때 카드가 위로 차례로 떠오른다 (최대 10개) */
function riseCards() {
  if (reducedMotion()) return;
  const items = $$('main > section:not([hidden]) :is(.panel-card, .compose-card, .group, .page-card .ph)').filter(e => e.offsetParent !== null).slice(0, 10);
  items.forEach((e, i) => { e.style.setProperty('--i', i); e.classList.add('rise'); setTimeout(() => { e.classList.remove('rise'); e.style.removeProperty('--i'); }, 480 + i * 40); });
}
function showTab(tab, opts = {}) {
  if (!TABS.includes(tab)) tab = 'settings';
  const changed = tab !== curTab;
  curTab = tab;
  if (tab === 'edit') requestAnimationFrame(() => project.pages.forEach((pg, pi) => { if (pg.panels.some(p => openPanels.has(p.id))) drawCanvas(pi); }));
  $$('#step-nav [role=tab]').forEach(b => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  movePill();
  try { localStorage.setItem(LS_TAB, tab); } catch (e) { /* ignore */ }
  if (opts.hash !== false && location.hash.slice(1) !== tab) { try { history.replaceState(null, '', '#' + tab); } catch (e) { /* ignore */ } }
  const secs = $$('main > section[data-tab]');
  const prev = secs.filter(x => !x.hidden && x.dataset.tab !== tab);
  const apply = anim => {
    secs.forEach(sec => { sec.hidden = sec.dataset.tab !== tab; sec.classList.remove('tab-out'); });
    if (anim) secs.filter(x => !x.hidden).forEach(x => { x.classList.add('tab-in'); setTimeout(() => x.classList.remove('tab-in'), 260); });
    if (changed || opts.scroll) window.scrollTo(0, 0);
    setBarHidden(false);
    if (tab !== 'settings' && window.__leaveSettingsSub && $('#sec-settings').classList.contains('sub')) $('#sec-settings').classList.remove('sub');
    if (tab === 'generate') { applyZoom(); drawAll(); startAnts(); renderQueue(); }
    else closeSheet();
    const tt = $('#top-title'); if (tt) tt.textContent = { settings: '설정', input: '콘티 입력', edit: '컷 편집', generate: '생성·배치', export: '내보내기' }[tab];
    updateStatus();   // 숨겨져 있던 캔버스를 다시 그린다
    if (tab === 'export') { updateExportSummary(); renderExportPreview(); }
    if (tab === 'edit') project.pages.forEach(pg => pg.panels.forEach(p => updateThumb(p.id)));
    updateBadges();
    if (anim) riseCards();
  };
  clearTimeout(tabSwapTimer);
  if (!changed || !prev.length || reducedMotion()) apply(false);
  else { prev.forEach(x => x.classList.add('tab-out')); tabSwapTimer = setTimeout(() => apply(true), 120); }
}
function panelStats() {
  let total = 0, missing = 0;
  project.pages.forEach(pg => pg.panels.forEach(p => { if (p.kind === 'text') return; total++; if (!imgCache.has(p.id)) missing++; }));
  return { pages: project.pages.length, total, missing };
}
var badgeQueued = false;
function updateBadges() {
  if (badgeQueued) return; badgeQueued = true;
  requestAnimationFrame(() => {
    badgeQueued = false;
    updateStatus();
    const st = panelStats(), b = $('#tab-generate .tab-badge'); if (!b) return;
    const n = st.total ? st.missing : 0;
    b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n);
    $('#tab-generate').setAttribute('aria-label', '생성·배치' + (n ? `, 이미지 없는 컷 ${n}개` : ''));
  });
}
function updateExportSummary() {
  const el = $('#ex-summary'); if (!el) return;
  const st = panelStats();
  if (!st.total) { el.textContent = '아직 내보낼 콘티가 없습니다. "콘티 입력" 탭에서 컷을 만들어 주세요.'; return; }
  const wt = isWT(project.pages[0]);
  el.textContent = `${wt ? '웹툰 1개' : st.pages + '페이지'}, ${st.total}컷` + (st.missing ? `, 이미지가 없는 컷 ${st.missing}개 (빈 칸으로 내보내집니다)` : ', 모든 컷에 이미지가 있습니다.');
}
let toastTimer = null;
function hideToast() { const t = $('#toast'); if (!t || t.hidden) return; clearTimeout(toastTimer); if (reducedMotion()) { t.hidden = true; return; } t.classList.add('out'); setTimeout(() => { t.hidden = true; t.classList.remove('out'); }, 180); }
function showToast(msg, btnLabel, onClick) {
  const t = $('#toast'); if (!t) return;
  t.innerHTML = `<span></span>${btnLabel ? '<button type="button" class="small primary"></button>' : ''}`;
  t.firstChild.textContent = msg;
  if (btnLabel) { const b = t.querySelector('button'); b.textContent = btnLabel; b.addEventListener('click', e => { e.stopPropagation(); hideToast(); onClick && onClick(); }); }
  t.classList.remove('out'); t.hidden = false; t.style.transform = '';
  clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 3000);
}
(function () {
  const t = $('#toast'); if (!t) return;
  let sx = null;
  t.addEventListener('click', hideToast);
  t.addEventListener('pointerdown', e => { sx = e.clientX; });
  t.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 40) hideToast(); sx = null; });
})();
/* 앱 바 자동 숨김 */
let barHidden = false;
function setBarHidden(v) { barHidden = v; const top = $('.top'); if (top) top.classList.toggle('is-hidden', v); }
(function initTabs() {
  const nav = $('#step-nav');
  const pill = document.createElement('span'); pill.className = 'tab-pill'; pill.setAttribute('aria-hidden', 'true'); nav.prepend(pill);
  window.addEventListener('resize', movePill);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(movePill);
  nav.addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) showTab(b.dataset.tab, { scroll: true }); });
  nav.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const i = TABS.indexOf(curTab), n = (i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length;
    e.preventDefault(); showTab(TABS[n], { scroll: true }); $('#tab-' + TABS[n]).focus();
  });
  $('.brand').addEventListener('click', e => { e.preventDefault(); showTab('settings', { scroll: true }); });
  window.addEventListener('hashchange', () => { const t = tabFromHash(); if (t && t !== curTab) showTab(t, { hash: false }); });
  let saved = null; try { saved = localStorage.getItem(LS_TAB); } catch (e) { /* ignore */ }
  showTab(tabFromHash() || (TABS.includes(saved) ? saved : 'settings'), { hash: !!tabFromHash() });
  // 스크롤 방향에 따라 앱 바 숨김/표시
  let lastY = window.scrollY, ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = Math.max(0, window.scrollY), d = y - lastY;
      if (y <= 60) setBarHidden(false);
      else if (d > 4 && !barHidden) setBarHidden(true);
      else if (d < -8 && barHidden) setBarHidden(false);
      if (Math.abs(d) > 4 || y <= 60) lastY = y;
    });
  }, { passive: true });
})();

/* ===== 자체 드롭다운 =====
   원래 <select>는 숨겨 두고 값과 change 이벤트의 기준으로 쓴다. 화면에는 버튼과 목록(폰은 바텀시트)을 그린다. */
(function customSelects() {
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const idesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
  let open = null, seq = 0;
  const label = sel => { const o = sel.options[sel.selectedIndex]; return o ? o.textContent : ''; };
  function refresh(sel) {
    const w = sel._dd; if (!w) return;
    const o = sel.options[sel.selectedIndex];
    w.btn.querySelector('.dd-val').textContent = label(sel) || '선택';
    w.btn.querySelector('.dd-val').setAttribute('style', (o && o.getAttribute('style')) || '');
    w.btn.disabled = sel.disabled;
    w.root.hidden = sel.hidden;
  }
  function enhance(sel) {
    if (sel._dd || sel.classList.contains('sr-select') || sel.closest('.dd')) return;
    const id = 'dd' + (++seq);
    const root = document.createElement('div'); root.className = 'dd';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'dd-btn';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    const lab = sel.closest('label'); const ltxt = lab ? Array.from(lab.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim() : (sel.getAttribute('aria-label') || '');
    if (ltxt) btn.setAttribute('aria-label', ltxt);
    btn.innerHTML = '<span class="dd-val"></span><svg class="dd-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
    sel.after(root); root.append(btn); root.append(sel);
    sel.classList.add('dd-native'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    sel._dd = { root, btn, id };
    Object.defineProperty(sel, 'value', { configurable: true, get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); refresh(this); } });
    Object.defineProperty(sel, 'selectedIndex', { configurable: true, get() { return idesc.get.call(this); }, set(v) { idesc.set.call(this, v); refresh(this); } });
    new MutationObserver(() => refresh(sel)).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['selected', 'disabled', 'hidden', 'style'] });
    sel.addEventListener('change', () => refresh(sel));
    sel.addEventListener('focus', () => btn.focus());
    btn.addEventListener('click', e => { e.preventDefault(); open && open.sel === sel ? close() : show(sel); });
    btn.addEventListener('keydown', e => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(sel); }
    });
    if (lab) lab.addEventListener('click', e => { if (e.target === lab) { e.preventDefault(); btn.focus(); } });
    refresh(sel);
  }
  function pick(sel, i) {
    if (i < 0 || sel.options[i].disabled) return;
    const changed = idesc.get.call(sel) !== i;
    idesc.set.call(sel, i); refresh(sel);
    if (changed) { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  function show(sel) {
    close(true);
    sel.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));   // 폰트 미리보기 CSS 불러오기 등 기존 훅
    const { btn } = sel._dd, phone = matchMedia('(max-width:599px)').matches;
    const back = document.createElement('div'); back.className = 'dd-back' + (phone ? ' sheet' : '');
    const list = document.createElement('div'); list.className = 'dd-list'; list.setAttribute('role', 'listbox'); list.id = sel._dd.id + '-list'; list.tabIndex = -1;
    if (btn.getAttribute('aria-label')) list.setAttribute('aria-label', btn.getAttribute('aria-label'));
    if (phone) { const h = document.createElement('div'); h.className = 'dd-title'; h.textContent = btn.getAttribute('aria-label') || '선택'; list.append(h); }
    Array.from(sel.options).forEach((o, i) => {
      const it = document.createElement('div'); it.className = 'dd-opt'; it.setAttribute('role', 'option'); it.id = `${sel._dd.id}-o${i}`;
      it.dataset.i = i; it.textContent = o.textContent || ' ';
      if (o.getAttribute('style')) it.setAttribute('style', o.getAttribute('style'));
      if (o.disabled) it.setAttribute('aria-disabled', 'true');
      if (i === sel.selectedIndex) it.setAttribute('aria-selected', 'true');
      list.append(it);
    });
    back.append(list); document.body.append(back);
    btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-controls', list.id); btn.classList.add('on');
    if (!phone) {
      const r = btn.getBoundingClientRect(), vh = window.innerHeight, below = vh - r.bottom - 12, above = r.top - 12;
      const up = below < 240 && above > below;
      list.style.left = Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 200) - 8)) + 'px';
      list.style.minWidth = r.width + 'px'; list.style.maxWidth = Math.max(r.width, Math.min(420, window.innerWidth - 16)) + 'px';
      list.style.maxHeight = Math.min(360, up ? above : below) + 'px';
      if (up) { list.style.bottom = (vh - r.top + 6) + 'px'; list.classList.add('up'); } else list.style.top = (r.bottom + 6) + 'px';
    }
    let act = Math.max(0, sel.selectedIndex), typed = '', typedT = 0;
    const opts = () => Array.from(list.querySelectorAll('.dd-opt'));
    const setAct = i => { const os = opts(); i = Math.max(0, Math.min(os.length - 1, i)); act = i; os.forEach((x, k) => x.classList.toggle('act', k === i)); const a = os[i]; if (a) { list.setAttribute('aria-activedescendant', a.id); a.scrollIntoView({ block: 'nearest' }); } };
    setAct(act);
    list.addEventListener('pointermove', e => { const o = e.target.closest('.dd-opt'); if (o) setAct(Number(o.dataset.i)); });
    list.addEventListener('click', e => { const o = e.target.closest('.dd-opt'); if (!o || o.getAttribute('aria-disabled')) return; pick(sel, Number(o.dataset.i)); close(); });
    back.addEventListener('pointerdown', e => { if (e.target === back) { e.preventDefault(); close(); } });
    const onKey = e => {
      if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); close(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); setAct(act + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setAct(act - 1); }
      else if (e.key === 'Home') { e.preventDefault(); setAct(0); }
      else if (e.key === 'End') { e.preventDefault(); setAct(1e9); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(sel, act); close(); }
      else if (e.key.length === 1) {
        const now = Date.now(); typed = (now - typedT < 700 ? typed : '') + e.key.toLowerCase(); typedT = now;
        const k = opts().findIndex(o => o.textContent.toLowerCase().startsWith(typed)); if (k >= 0) setAct(k);
      }
    };
    document.addEventListener('keydown', onKey, true);
    const onScroll = e => { if (!list.contains(e.target)) close(); };
    if (!phone) { window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', close); }
    open = { sel, back, onKey, onScroll };
    list.focus({ preventScroll: true });
  }
  function close(silent) {
    if (!open) return;
    const { sel, back, onKey, onScroll } = open; open = null;
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', close);
    sel._dd.btn.setAttribute('aria-expanded', 'false'); sel._dd.btn.classList.remove('on');
    if (reducedMotion() || silent) back.remove(); else { back.classList.add('closing'); setTimeout(() => back.remove(), 140); }
    if (!silent) sel._dd.btn.focus({ preventScroll: true });
  }
  const scan = root => { (root.matches && root.matches('select') ? [root] : Array.from((root.querySelectorAll ? root : document).querySelectorAll('select'))).forEach(enhance); };
  scan(document);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scan(n); }))).observe(document.body, { childList: true, subtree: true });
})();

/* ===== 자체 콤보박스 (입력 + 추천 목록) =====
   list 속성이 있는 입력칸은 브라우저 기본 추천 대신 드롭다운 버튼과 자체 목록을 쓴다. 직접 입력도 그대로 된다. */
(function customCombos() {
  let open = null;
  const optsOf = inp => { const dl = document.getElementById(inp._cb.list); return dl ? Array.from(dl.options).map(o => o.value).filter(Boolean) : []; };
  function enhance(inp) {
    if (inp._cb || !inp.getAttribute('list')) return;
    const listId = inp.getAttribute('list');
    inp.removeAttribute('list'); inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list'); inp.setAttribute('aria-expanded', 'false');
    const wrap = document.createElement('span'); wrap.className = 'cb';
    inp.after(wrap); wrap.append(inp);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'cb-btn'; btn.tabIndex = -1; btn.setAttribute('aria-label', '목록 열기');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
    wrap.append(btn);
    inp._cb = { list: listId, wrap, btn };
    btn.addEventListener('pointerdown', e => e.preventDefault());
    btn.addEventListener('click', () => { if (open && open.inp === inp) close(); else { inp.focus(); show(inp, true); } });
    inp.addEventListener('input', () => { if (open && open.inp === inp) render(); else if (document.activeElement === inp && inp.value) show(inp, false); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' && !(open && open.inp === inp)) { e.preventDefault(); show(inp, true); return; }
      if (!(open && open.inp === inp)) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); setAct(open.act + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setAct(open.act - 1); }
      else if (e.key === 'Enter' && open.act >= 0) { e.preventDefault(); choose(open.items[open.act]); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') close();
    });
    inp.addEventListener('blur', () => setTimeout(() => { if (open && open.inp === inp && !open.list.matches(':hover')) close(); }, 120));
  }
  function show(inp, all) {
    close();
    const list = document.createElement('div'); list.className = 'dd-list cb-list'; list.setAttribute('role', 'listbox'); list.id = 'cb-list-' + Math.random().toString(36).slice(2, 8);
    document.body.append(list);
    inp.setAttribute('aria-expanded', 'true'); inp.setAttribute('aria-controls', list.id); inp._cb.wrap.classList.add('on');
    open = { inp, list, all, act: -1, items: [] };
    list.addEventListener('pointerdown', e => e.preventDefault());
    list.addEventListener('click', e => { const o = e.target.closest('.dd-opt'); if (o) choose(o.dataset.v); });
    list.addEventListener('pointermove', e => { const o = e.target.closest('.dd-opt'); if (o) setAct(Number(o.dataset.i)); });
    render(); place();
    window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', close);
  }
  const onScroll = e => { if (open && !open.list.contains(e.target)) place(); };
  function place() {
    if (!open) return;
    const r = open.inp._cb.wrap.getBoundingClientRect(), vh = window.innerHeight, list = open.list;
    const below = vh - r.bottom - 12, above = r.top - 12, up = below < 200 && above > below;
    const lw = Math.min(Math.max(r.width, 260), window.innerWidth - 16); list.style.width = lw + 'px'; list.style.left = Math.max(8, Math.min(r.left, window.innerWidth - lw - 8)) + 'px';
    list.style.maxHeight = Math.min(320, up ? above : below) + 'px';
    list.style.top = up ? '' : (r.bottom + 6) + 'px'; list.style.bottom = up ? (vh - r.top + 6) + 'px' : '';
    list.classList.toggle('up', up);
  }
  function render() {
    const { inp, list } = open, q = inp.value.trim().toLowerCase();
    let items = optsOf(inp);
    if (!open.all && q) items = items.filter(v => v.toLowerCase().includes(q));
    open.items = items; open.act = -1;
    if (!items.length) { list.innerHTML = `<div class="cb-empty">${optsOf(inp).length ? '맞는 항목이 없어요. 입력한 값을 그대로 써요.' : '추천 목록이 없어요. 직접 입력하세요.'}</div>`; return; }
    list.innerHTML = items.map((v, i) => `<div class="dd-opt" role="option" id="${list.id}-${i}" data-i="${i}" data-v="${esc(v)}" ${v === inp.value ? 'aria-selected="true"' : ''}>${esc(v)}</div>`).join('');
    const k = items.indexOf(inp.value); if (k >= 0) setAct(k, true);
  }
  function setAct(i, quiet) {
    if (!open || !open.items.length) return;
    i = Math.max(0, Math.min(open.items.length - 1, i)); open.act = i;
    const os = open.list.querySelectorAll('.dd-opt');
    os.forEach((x, k) => x.classList.toggle('act', k === i));
    open.inp.setAttribute('aria-activedescendant', os[i].id);
    if (!quiet || true) os[i].scrollIntoView({ block: 'nearest' });
  }
  function choose(v) {
    if (!open) return; const inp = open.inp;
    inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    close();
  }
  function close() {
    if (!open) return;
    const { inp, list } = open; open = null;
    inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); inp._cb.wrap.classList.remove('on');
    list.remove();
    window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', close);
  }
  const scan = root => (root.querySelectorAll ? Array.from(root.querySelectorAll('input[list]')) : []).concat(root.matches && root.matches('input[list]') ? [root] : []).forEach(enhance);
  scan(document);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scan(n); }))).observe(document.body, { childList: true, subtree: true });
})();

/* ===== 이미지 크게 보기 (두 손가락 확대, 두 번 톡, 끌어서 이동, 아래로 밀어 닫기) ===== */
(function imageViewer() {
  let v = null;
  function open(src, caption, opener) {
    close(true);
    const back = document.createElement('div'); back.className = 'viewer'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', '이미지 크게 보기');
    back.innerHTML = `<div class="vw-stage"><img alt="" draggable="false"></div>
      <div class="vw-bar"><span class="vw-cap"></span><span class="vw-zoom" aria-live="polite">100%</span>
      <button type="button" class="icon-btn" data-vw="out" aria-label="축소"><svg aria-hidden="true"><use href="#i-minus"/></svg></button>
      <button type="button" class="icon-btn" data-vw="in" aria-label="확대"><svg aria-hidden="true"><use href="#i-plus"/></svg></button>
      <button type="button" class="icon-btn" data-vw="close" aria-label="닫기"><svg aria-hidden="true"><use href="#i-close"/></svg></button></div>`;
    const img = back.querySelector('img'); img.src = src; back.querySelector('.vw-cap').textContent = caption || '';
    document.body.append(back); document.body.classList.add('modal-open');
    const st = { s: 1, x: 0, y: 0 }, pts = new Map(); let g = null, lastTap = 0;
    const apply = anim => { img.style.transition = anim ? 'transform 200ms cubic-bezier(.2,.8,.2,1)' : 'none'; img.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.s})`; back.querySelector('.vw-zoom').textContent = Math.round(st.s * 100) + '%'; };
    const clampPan = () => {
      const r = back.querySelector('.vw-stage').getBoundingClientRect(), w = img.offsetWidth * st.s, h = img.offsetHeight * st.s;
      const mx = Math.max(0, (w - r.width) / 2), my = Math.max(0, (h - r.height) / 2);
      st.x = clamp(st.x, -mx, mx); st.y = clamp(st.y, -my, my);
    };
    const zoomTo = (s, cx, cy, anim) => {
      const r = back.querySelector('.vw-stage').getBoundingClientRect();
      const ox = (cx ?? r.left + r.width / 2) - (r.left + r.width / 2), oy = (cy ?? r.top + r.height / 2) - (r.top + r.height / 2);
      const ns = clamp(s, 1, 6), k = ns / st.s;
      st.x = ox - (ox - st.x) * k; st.y = oy - (oy - st.y) * k; st.s = ns; clampPan(); apply(anim);
    };
    const stage = back.querySelector('.vw-stage');
    stage.addEventListener('pointerdown', e => {
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; g = { d: Math.hypot(a.x - b.x, a.y - b.y), s: st.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; }
      else if (pts.size === 1) g = { px: e.clientX, py: e.clientY, x: st.x, y: st.y, t: performance.now(), sx: e.clientX, sy: e.clientY };
    });
    stage.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && g && g.d) { const [a, b] = [...pts.values()]; zoomTo(g.s * Math.hypot(a.x - b.x, a.y - b.y) / g.d, (a.x + b.x) / 2, (a.y + b.y) / 2); }
      else if (pts.size === 1 && g && g.px !== undefined) {
        if (st.s > 1) { st.x = g.x + e.clientX - g.px; st.y = g.y + e.clientY - g.py; clampPan(); apply(); }
        else { const dy = Math.max(0, e.clientY - g.py); img.style.transform = `translateY(${dy}px) scale(${1 - Math.min(dy, 300) / 1500})`; back.style.setProperty('--vw-a', String(1 - Math.min(dy, 300) / 400)); }
      }
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId);
      if (g && g.px !== undefined && pts.size === 0) {
        const dy = e.clientY - g.sy, moved = Math.hypot(e.clientX - g.sx, dy);
        if (st.s <= 1 && dy > 110) { close(); return; }
        if (st.s <= 1) { apply(true); back.style.removeProperty('--vw-a'); }
        if (moved < 10 && performance.now() - g.t < 280) {
          const now = performance.now();
          if (now - lastTap < 320) { zoomTo(st.s > 1 ? 1 : 2.5, e.clientX, e.clientY, true); if (st.s === 1) { st.x = st.y = 0; apply(true); } lastTap = 0; }
          else lastTap = now;
        }
      }
      if (pts.size === 1) { const p = [...pts.values()][0]; g = { px: p.x, py: p.y, x: st.x, y: st.y, t: performance.now(), sx: p.x, sy: p.y }; }
      else if (!pts.size) g = null;
    };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', e => { e.preventDefault(); zoomTo(st.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY); }, { passive: false });
    stage.addEventListener('dblclick', e => { if (e.pointerType === 'touch') return; zoomTo(st.s > 1 ? 1 : 2.5, e.clientX, e.clientY, true); });
    back.addEventListener('click', e => {
      const b = e.target.closest('[data-vw]'); if (!b) return;
      if (b.dataset.vw === 'close') close(); else zoomTo(st.s * (b.dataset.vw === 'in' ? 1.5 : 1 / 1.5), null, null, true);
    });
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === '+' || e.key === '=') zoomTo(st.s * 1.5, null, null, true);
      else if (e.key === '-') zoomTo(st.s / 1.5, null, null, true);
      else if (e.key === '0') { st.s = 1; st.x = st.y = 0; apply(true); }
    };
    document.addEventListener('keydown', onKey, true);
    v = { back, onKey, opener };
    apply(); back.querySelector('[data-vw=close]').focus();
  }
  function close(silent) {
    if (!v) return;
    const { back, onKey, opener } = v; v = null;
    document.removeEventListener('keydown', onKey, true);
    document.body.classList.remove('modal-open');
    if (silent || reducedMotion()) back.remove(); else { back.classList.add('closing'); setTimeout(() => back.remove(), 180); }
    try { opener && opener.focus(); } catch (e) { /* ignore */ }
  }
  window.openImageViewer = open;
  // 컷 편집 썸네일, 생성 목록 썸네일, 내보내기 미리보기를 누르면 크게
  document.addEventListener('click', e => {
    const img = e.target.closest('.ph-img img, .q-th img');
    if (img) { e.preventDefault(); e.stopPropagation(); const pc = img.closest('.panel-card'), li = img.closest('li'); open(img.src, pc ? ($('.pc-num', pc).textContent + ' ' + $('.pc-shot', pc).textContent) : li ? $('.q-name', li).textContent : '', img); return; }
    const ex = e.target.closest('.ex-img canvas');
    if (ex) {
      const i = Number((ex.closest('.ex-img').id || '').replace('exp-', ''));
      const pg = project.pages[i]; if (!pg) return;
      const geo = pageGeom(pg), c = document.createElement('canvas'); c.width = geo.W; c.height = geo.H;
      drawPage(c.getContext('2d'), i, false);
      c.toBlob(b => { if (b) open(URL.createObjectURL(b), isWT(pg) ? '웹툰 스트립' : `${i + 1}페이지`, ex); }, 'image/jpeg', 0.9);
    }
  }, true);
})();


/* ===== 폰: 생성 버튼을 아래 도구 막대에 합친다 =====
   추가(말풍선·효과음·캡션)는 + 하나로 모으고, 빈 자리에 생성/중지 버튼을 둔다.
   컷 목록과 전체 다시 생성은 ⋯(페이지 도구) 안으로 옮긴다. */
(function phoneGenDock() {
  const mq = matchMedia('(max-width: 599px)');
  const addBtn = $('#btn-add-menu'), group = $('#add-group'), mini = $('#btn-gen-mini');
  const fill = $('#gm-fill'), txt = $('#gm-txt'), chip = $('#gen-chip');
  if (!addBtn || !mini) return;
  const setAdd = open => { group.classList.toggle('open', open); addBtn.setAttribute('aria-expanded', String(open)); addBtn.classList.toggle('on', open); };
  addBtn.addEventListener('click', e => { e.stopPropagation(); setAdd(!group.classList.contains('open')); });
  group.addEventListener('click', e => { if (e.target.closest('[data-pact]')) setTimeout(() => setAdd(false), 0); });
  document.addEventListener('pointerdown', e => { if (group.classList.contains('open') && !e.target.closest('#add-group,#btn-add-menu')) setAdd(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && group.classList.contains('open')) { setAdd(false); addBtn.focus(); } });

  mini.addEventListener('click', () => { if (running) $('#btn-stop').click(); else $('#btn-gen').click(); });
  const sync = () => {
    const w = parseFloat($('#progress-bar').style.width) || 0;
    fill.style.width = running ? w + '%' : '0%';
    const sum = ($('#queue-sum') && $('#queue-sum').textContent || '').match(/(\d+)\s*\/\s*(\d+)/);
    mini.classList.toggle('run', running);
    mini.querySelector('use').setAttribute('href', running ? '#i-stop' : '#i-play');
    txt.textContent = running ? (sum ? `${sum[1]}/${sum[2]}` : '중지') : '생성';
    mini.setAttribute('aria-label', running ? '생성 중지' : '없는 컷 생성');
    const st = $('#gen-status'), msg = (st && st.textContent || '').trim();
    const show = mq.matches && (running || (st && st.classList.contains('err'))) && msg;
    chip.hidden = !show; if (show) { chip.textContent = msg; chip.classList.toggle('err', st.classList.contains('err')); }
  };
  const ob = new MutationObserver(sync);
  ['#progress-bar', '#btn-stop', '#gen-status', '#queue-sum'].forEach(sel => { const el = $(sel); if (el) ob.observe(el, { attributes: true, childList: true, characterData: true, subtree: true }); });

  // 컷 목록·전체 다시 생성 위치 옮기기
  const slot = $('#m-gen-slot'), card = $('#sec-gen'), qw = $('#queue-wrap'), all = $('#btn-gen-all');
  const qHome = qw.parentNode, qNext = qw.nextSibling, aHome = all.parentNode, aNext = all.nextSibling;
  const place = () => {
    if (mq.matches) {
      slot.append(qw, all); all.classList.add('btn', 'sm'); all.classList.remove('icon-btn');
      if (!all.querySelector('.lbl')) all.insertAdjacentHTML('beforeend', '<span class="lbl">전체 다시 생성</span>'); all.querySelector('svg').classList.add('bi');
      qw.open = true;
    } else {
      qHome.insertBefore(qw, qNext); aHome.insertBefore(all, aNext);
      all.classList.remove('btn', 'sm'); all.classList.add('icon-btn'); all.querySelector('svg').classList.remove('bi'); const l = all.querySelector('.lbl'); if (l) l.remove();
      setAdd(false);
    }
    card.classList.toggle('m-docked', mq.matches);
    sync();
  };
  mq.addEventListener ? mq.addEventListener('change', place) : mq.addListener(place);
  place();
})();


/* 정보(i) 버튼: 누르면 작은 말풍선으로 설명을 보여 준다 */
(function infoPops() {
  let pop = null, owner = null;
  const close = () => { if (pop) { pop.remove(); pop = null; } if (owner) owner.setAttribute('aria-expanded', 'false'); owner = null; };
  document.addEventListener('click', e => {
    const b = e.target.closest('.info-btn');
    if (!b) { if (pop && !e.target.closest('.info-pop')) close(); return; }
    e.preventDefault(); e.stopPropagation();
    if (owner === b) { close(); return; }
    close(); owner = b; b.setAttribute('aria-expanded', 'true');
    pop = document.createElement('div'); pop.className = 'info-pop'; pop.setAttribute('role', 'tooltip'); pop.textContent = b.dataset.info;
    document.body.appendChild(pop);
    const r = b.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 24);
    pop.style.width = w + 'px';
    const left = clamp(r.left + r.width / 2 - w / 2, 12, window.innerWidth - w - 12);
    const below = r.bottom + 8 + pop.offsetHeight < window.innerHeight - 20;
    pop.style.left = left + 'px'; pop.style.top = (below ? r.bottom + 8 : r.top - 8 - pop.offsetHeight) + 'px';
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) { const o = owner; close(); o && o.focus(); } });
  window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
  window.addEventListener('hashchange', close); document.addEventListener('pointerdown', e => { if (pop && !e.target.closest('.info-pop,.info-btn')) close(); }, true);
})();
