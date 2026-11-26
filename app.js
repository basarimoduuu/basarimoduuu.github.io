'use strict';
/* Başarı Modu: ON
 * Tek sayfalık uygulama. Veriler yalnızca cihazdaki tarayıcıda (localStorage) saklanır.
 * Öğrenci -> öğretmen veri aktarımı: öğrenci bir "paylaşım kodu" üretir, öğretmen panele yapıştırır.
 */

/* ---------- Yardımcılar ---------- */
const KEY = 'basarimodu.v1';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const num = (v, min, max, def = 0) => { v = Number(v); if (!isFinite(v)) return def; return Math.min(max, Math.max(min, v)); };
const str = (v, n = 80) => String(v == null ? '' : v).slice(0, n);
const round2 = (n) => Math.round(n * 100) / 100;
const fmtNum = (n) => String(round2(n)).replace('.', ',');

const pad = (n) => String(n).padStart(2, '0');
const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => fmtDate(new Date());
const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return fmtDate(d); };
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const DAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const shortDate = (s) => { const d = parseDate(s); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const longDate = (s) => `${shortDate(s)} ${DAYS[parseDate(s).getDay()]}`;
const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 864e5);

const SUBJECTS = ['Matematik', 'Türkçe', 'Fen Bilimleri', 'Sosyal Bilimler', 'Fizik', 'Kimya', 'Biyoloji', 'Geometri', 'Edebiyat', 'Tarih', 'Coğrafya', 'Felsefe', 'İngilizce', 'Paragraf', 'Problemler'];
const PRESETS = {
  TYT: [['Türkçe', 40], ['Sosyal Bilimler', 20], ['Temel Matematik', 40], ['Fen Bilimleri', 20]],
  AYT: [['Matematik', 40], ['Fizik', 14], ['Kimya', 13], ['Biyoloji', 13]],
  LGS: [['Türkçe', 20], ['Matematik', 20], ['Fen Bilimleri', 20], ['T.C. İnkılap Tarihi', 10], ['Din Kültürü', 10], ['İngilizce', 10]],
  'Diğer': [['Genel', 0]]
};
const QUOTES = [
  'Bugün attığın küçük adım, yarınki büyük farkın başlangıcıdır.',
  'Mükemmel olmak zorunda değilsin, sadece başlamak zorundasın.',
  'Çözdüğün her soru seni hedefe biraz daha yaklaştırır.',
  'Yorulduğunda bırakma; dinlen ve devam et.',
  'Düzenli çalışmak, ara sıra yoğun çalışmaktan daha güçlüdür.',
  'Yanlışların, doğruya giden yolda en iyi öğretmenindir.',
  'Bugünün planını bitir, yarın kendine teşekkür edeceksin.',
  'Hedefi büyük tut, adımları küçük tut.',
  'Kendini başkalarıyla değil, dünkü kendinle kıyasla.',
  'Zor konular, çalıştıkça kolaylaşan konulardır.',
  'Netlerin bir günde değil, günlerin birikiminde yükselir.',
  'Odaklandığın her 25 dakika, hedefine yapılmış bir yatırımdır.',
  'Bir deneme sonucu seni tanımlamaz, sadece yönünü gösterir.',
  'Motivasyon gelip geçer, alışkanlık kalır.',
  'Hazır hissetmeni bekleme, başla.',
  'Bugün zorlandıysan doğru yoldasın.',
  'Plan yapmak yolun yarısı, uygulamak yolun tamamı.',
  'Sabır ve istikrar, en güçlü iki çalışma arkadaşındır.',
  'Küçük ilerlemeler de ilerlemedir.',
  'Her yanlış, artık öğrendiğin bir konudur.',
  'Başarı Modu: ON! Bugün de çalışıyorsun.',
  'Molalarını ve uykunu ihmal etme; zihnin de dinlenmeye ihtiyaç duyar.',
  'Bu sınav hayatının tamamı değil, sadece güçlü bir basamak.',
  'Disiplin, ne istediğinle şu an ne yapman gerektiği arasındaki köprüdür.'
];

/* ---------- Durum ---------- */
const defaultState = () => ({ v: 1, role: null, profile: { name: '', id: uid() }, tasks: [], goals: [], exams: [], targetNet: null, students: [] });
let S = load();
let planDate = today();
let deferredInstall = null;
let lastRouteName = null;

function load() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r && r.v === 1) {
      const d = Object.assign(defaultState(), r);
      d.profile = Object.assign({ name: '', id: uid() }, r.profile || {});
      return d;
    }
  } catch (e) { /* bozuk kayıt: sıfırdan başla */ }
  return defaultState();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Kaydedilemedi: tarayıcı depolaması dolu olabilir.'); }
}

/* Dışarıdan gelen (yedek / öğrenci kodu) veriyi temizler ve sınırlar */
function cleanData(d) {
  d = d && typeof d === 'object' ? d : {};
  const arr = (a, n = 500) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object').slice(0, n) : []);
  return {
    tasks: arr(d.tasks).filter((t) => isDate(t.date)).map((t) => ({ id: str(t.id, 20) || uid(), date: t.date, title: str(t.title, 80), subject: str(t.subject, 30), minutes: num(t.minutes, 0, 600), done: !!t.done })),
    goals: arr(d.goals).map((g) => ({ id: str(g.id, 20) || uid(), title: str(g.title, 80), subject: str(g.subject, 30), deadline: isDate(g.deadline) ? g.deadline : '', progress: num(g.progress, 0, 100), done: !!g.done })),
    exams: arr(d.exams).filter((e) => isDate(e.date)).map((e) => ({
      id: str(e.id, 20) || uid(), date: e.date, name: str(e.name, 60),
      type: ['TYT', 'AYT', 'LGS', 'Diğer'].includes(e.type) ? e.type : 'Diğer',
      rows: arr(e.rows, 20).map((r) => ({ subject: str(r.subject, 30), d: num(r.d, 0, 200), y: num(r.y, 0, 200) }))
    })),
    targetNet: d.targetNet == null || d.targetNet === '' ? null : num(d.targetNet, 0, 200)
  };
}

/* ---------- Hesaplamalar ---------- */
const penalty = (type) => (type === 'LGS' ? 3 : 4); // LGS: 3 yanlış 1 doğruyu götürür, diğerleri 4
const rowNet = (r, type) => r.d - r.y / penalty(type);
const examNet = (e) => e.rows.reduce((s, r) => s + rowNet(r, e.type), 0);
// Yeniden eskiye; aynı gün eklenenlerde sonradan eklenen önce gelir
const sortedExams = (exams) => exams.map((e, i) => [e, i]).sort((a, b) => (a[0].date < b[0].date ? 1 : a[0].date > b[0].date ? -1 : b[1] - a[1])).map((x) => x[0]);

function dayStats(tasks, date) {
  const l = tasks.filter((t) => t.date === date);
  const done = l.filter((t) => t.done);
  return { total: l.length, done: done.length, mins: l.reduce((s, t) => s + t.minutes, 0), doneMins: done.reduce((s, t) => s + t.minutes, 0), pct: l.length ? Math.round((done.length / l.length) * 100) : 0 };
}
function streak(tasks) {
  const days = new Set(tasks.filter((t) => t.done).map((t) => t.date));
  let d = today();
  if (!days.has(d)) d = addDays(d, -1);
  let n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
function bestStreak(tasks) {
  const days = [...new Set(tasks.filter((t) => t.done).map((t) => t.date))].sort();
  let best = 0, cur = 0, prev = null;
  for (const d of days) {
    cur = prev && addDays(prev, 1) === d ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = d;
  }
  return best;
}
function weekData(tasks) {
  const t = today();
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(t, i - 6);
    const st = dayStats(tasks, d);
    return { label: DAYS[parseDate(d).getDay()], value: st.doneMins, today: d === t, done: st.done, total: st.total };
  });
}
function weekPct(tasks) {
  const w = weekData(tasks);
  const total = w.reduce((s, x) => s + x.total, 0);
  const done = w.reduce((s, x) => s + x.done, 0);
  return total ? Math.round((done / total) * 100) : 0;
}
function netSeries(exams) {
  return exams.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).slice(-12).map((e) => ({ x: shortDate(e.date), y: round2(examNet(e)) }));
}
function goalAvg(goals) {
  if (!goals.length) return null;
  const sum = goals.reduce((s, g) => s + (g.done ? 100 : g.progress), 0);
  return Math.round(sum / goals.length);
}
function badges(data) {
  const best = bestStreak(data.tasks);
  const doneTasks = data.tasks.filter((t) => t.done).length;
  const doneGoals = data.goals.filter((g) => g.done).length;
  const ne = data.exams.length;
  return [
    { on: doneTasks >= 1, ic: '🚀', t: 'İlk görev' },
    { on: best >= 3, ic: '🔥', t: '3 gün seri' },
    { on: best >= 7, ic: '⚡', t: '7 gün seri' },
    { on: best >= 30, ic: '👑', t: '30 gün seri' },
    { on: ne >= 1, ic: '📝', t: 'İlk deneme' },
    { on: ne >= 5, ic: '📈', t: '5 deneme' },
    { on: doneGoals >= 1, ic: '🎯', t: 'İlk hedef' },
    { on: doneTasks >= 50, ic: '💪', t: '50 görev' }
  ];
}

/* ---------- Paylaşım kodu ---------- */
const b64u = (bytes) => { let s = ''; bytes.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (t) => { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; const s = atob(t); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}
async function encodeShare(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === 'function') {
    try { return 'BM1.' + b64u(await pipe(raw, new CompressionStream('deflate-raw'))); } catch (e) { /* sıkıştırmasız dene */ }
  }
  return 'BM0.' + b64u(raw);
}
async function decodeShare(code) {
  code = String(code).trim().replace(/\s+/g, '');
  if (code.length > 400000) throw new Error('large');
  const m = code.match(/^(BM[01])\.([A-Za-z0-9_-]+)$/);
  if (!m) throw new Error('format');
  let bytes = unb64u(m[2]);
  if (m[1] === 'BM1') {
    if (typeof DecompressionStream !== 'function') throw new Error('nodecomp');
    bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  }
  if (bytes.length > 3e6) throw new Error('large');
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function importCode(code) {
  let p;
  try { p = await decodeShare(code); }
  catch (e) { toast(e.message === 'nodecomp' ? 'Bu tarayıcı kodu açamıyor. Güncel bir Chrome ya da Safari kullan.' : 'Kod okunamadı. Kodun tamamını yapıştırdığından emin ol.'); return false; }
  if (!p || p.k !== 'bm1' || !/^[\w-]{4,40}$/.test(String(p.id || ''))) { toast('Bu bir Başarı Modu öğrenci kodu değil.'); return false; }
  const data = cleanData(p.data);
  const name = str(p.name, 40).trim() || 'İsimsiz öğrenci';
  const updated = num(p.t, 0, 4e12, Date.now());
  const i = S.students.findIndex((s) => s.id === p.id);
  if (i >= 0) {
    Object.assign(S.students[i], { name, updated, data });
  } else {
    if (S.students.length >= 200) { toast('En fazla 200 öğrenci eklenebilir.'); return false; }
    S.students.push({ id: p.id, name, updated, data, note: '', addedAt: Date.now() });
  }
  save();
  toast(i >= 0 ? `${name} güncellendi` : `${name} eklendi`);
  return true;
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    ta.remove();
    return ok;
  }
}

/* ---------- Simgeler ve grafikler ---------- */
const PATHS = {
  home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  plan: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M9 15l2 2 4-4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  exam: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 14l2 2 4-4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  gear: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2.2"/><circle cx="9" cy="12" r="2.2"/><circle cx="17" cy="18" r="2.2"/>'
};
const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[n]}</svg>`;
const LOGO = '<svg viewBox="0 0 512 512" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f46e5"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#lg)"/><path d="M338 168a124 124 0 1 1-164 0" fill="none" stroke="#fff" stroke-width="34" stroke-linecap="round"/><path d="M256 112v140" fill="none" stroke="#34d399" stroke-width="34" stroke-linecap="round"/></svg>';

function emptyBox(icon, text) { return `<div class="empty"><b>${icon}</b>${esc(text)}</div>`; }

function lineChart(pts, target) {
  if (!pts.length) return emptyBox('📈', 'Grafik için en az bir deneme ekle.');
  const W = 320, H = 180, L = 34, R = 12, T = 14, B = 26;
  let ys = pts.map((p) => p.y);
  if (target != null) ys = ys.concat(target);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (min === max) { min -= 1; max += 1; }
  const padv = (max - min) * 0.14; min -= padv; max += padv;
  const x = (i) => L + (W - L - R) * (pts.length === 1 ? 0.5 : i / (pts.length - 1));
  const y = (v) => T + (H - T - B) * (1 - (v - min) / (max - min));
  const dec = max - min < 8 ? 1 : 0;
  let g = '';
  for (let i = 0; i < 4; i++) {
    const v = min + ((max - min) * i) / 3;
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 5}" y="${y(v) + 3}" text-anchor="end">${v.toFixed(dec).replace('.', ',')}</text>`;
  }
  const line = pts.length > 1 ? `<polyline class="line" points="${pts.map((p, i) => `${x(i)},${y(p.y)}`).join(' ')}"/>` : '';
  const dots = pts.map((p, i) => `<circle class="dot" cx="${x(i)}" cy="${y(p.y)}" r="4"/>`).join('');
  const labelIdx = pts.length <= 4 ? pts.map((_, i) => i) : [0, Math.floor((pts.length - 1) / 2), pts.length - 1];
  const xl = labelIdx.map((i) => `<text class="tick" x="${x(i)}" y="${H - 8}" text-anchor="${pts.length > 1 && i === pts.length - 1 ? 'end' : pts.length > 1 && i === 0 ? 'start' : 'middle'}">${esc(pts[i].x)}</text>`).join('');
  const last = pts[pts.length - 1];
  const val = `<text class="val" x="${x(pts.length - 1)}" y="${y(last.y) - 9}" text-anchor="${pts.length > 1 ? 'end' : 'middle'}">${fmtNum(last.y)}</text>`;
  const tg = target != null ? `<line class="tgt" x1="${L}" x2="${W - R}" y1="${y(target)}" y2="${y(target)}"/><text class="tgtl" x="${W - R}" y="${y(target) - 4}" text-anchor="end">Hedef ${fmtNum(target)}</text>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Net grafiği">${g}${tg}${line}${dots}${val}${xl}</svg>`;
}

function barChart(items) {
  const W = 320, H = 150, L = 8, R = 8, T = 18, B = 22;
  const max = Math.max(30, ...items.map((i) => i.value));
  const bw = (W - L - R) / items.length;
  const out = items.map((it, i) => {
    const h = ((H - T - B) * it.value) / max;
    const x = L + i * bw + bw * 0.18, w = bw * 0.64, y = H - B - h;
    return `<rect class="cbar${it.today ? ' today' : ''}" x="${x}" y="${y}" width="${w}" height="${Math.max(h, it.value ? 2 : 0)}" rx="5"/>` +
      (it.value ? `<text class="val" x="${x + w / 2}" y="${y - 4}" text-anchor="middle">${it.value}</text>` : '') +
      `<text class="tick" x="${x + w / 2}" y="${H - 7}" text-anchor="middle">${esc(it.label)}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Haftalık çalışma süresi">${out}</svg>`;
}

function ring(p) {
  const r = 42, c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 100 100" role="img" aria-label="Yüzde ${p}"><circle cx="50" cy="50" r="${r}" class="rg-bg"/><circle cx="50" cy="50" r="${r}" class="rg-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" transform="rotate(-90 50 50)"/><text x="50" y="56" text-anchor="middle" class="rg-t">%${p}</text></svg>`;
}
const bar = (p) => `<div class="bar"><i style="width:${num(p, 0, 100)}%"></i></div>`;

/* ---------- Arayüz yardımcıları ---------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}
function closeSheet() { const o = $('.overlay'); if (o) o.remove(); }
function openSheet(title, body, onSubmit, opts = {}) {
  closeSheet();
  const el = document.createElement('div');
  el.className = 'overlay';
  el.innerHTML = `<form class="sheet" novalidate><div class="sheet-h"><h3>${esc(title)}</h3><button type="button" class="x" data-sheet="close" aria-label="Kapat">×</button></div><div class="sheet-b">${body}</div><div class="sheet-f">${opts.del ? '<button type="button" class="btn danger" data-sheet="del">Sil</button>' : ''}<button class="btn primary" type="submit">${esc(opts.ok || 'Kaydet')}</button></div></form>`;
  document.body.appendChild(el);
  const f = el.querySelector('form');
  f.addEventListener('submit', (e) => { e.preventDefault(); if (onSubmit(f) !== false) closeSheet(); });
  el.addEventListener('click', (e) => { if (e.target === el) closeSheet(); });
  f.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sheet]');
    if (!b) return;
    const a = b.dataset.sheet;
    if (a === 'close') closeSheet();
    else if (a === 'del' && opts.del && confirm('Silinsin mi?')) { opts.del(); closeSheet(); }
    else if (opts.onClick) opts.onClick(a, b, f);
  });
  return f;
}
const subjectList = `<datalist id="subjects">${SUBJECTS.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>`;

/* ---------- Görünümler: karşılama ve ortak ---------- */
function vWelcome() {
  return `<div class="welcome-box">
    <div class="logo">${LOGO}</div>
    <h1>Başarı Modu: ON</h1>
    <p class="muted">Hedeflerini takip et, günlük planını yap, deneme netlerini grafiklerle izle.</p>
    <label class="f" style="text-align:left">Adın<input type="text" id="wname" maxlength="40" placeholder="Adını yaz" autocomplete="given-name" value="${esc(S.profile.name)}"></label>
    <button class="btn primary block" data-act="pick-role" data-role="student">🎒 Öğrenciyim</button>
    <button class="btn block" data-act="pick-role" data-role="teacher">🎓 Öğretmenim</button>
    <p class="small muted" style="margin-top:20px">Verilerin yalnızca bu cihazda saklanır. Hesap açmana gerek yok.</p>
  </div>`;
}
function vEkle() {
  return `<div class="card center" style="margin-top:30px"><h1>📥 Öğrenci kodu geldi</h1>
    <p class="muted">Bu bağlantı, bir öğrencinin ilerlemesini öğretmen paneline eklemek içindir.</p>
    <button class="btn primary block" data-act="ekle-go">Öğretmen paneline ekle</button>
    <p class="small muted" style="margin-top:12px">Zaten öğrenci olarak kullanıyorsan verilerin silinmez; istediğin zaman Ayarlar'dan rolünü değiştirebilirsin.</p></div>`;
}
function vNotFound(href) { return `<div class="card center">${emptyBox('🤔', 'Burada bir şey bulamadım.')}<a class="btn primary" href="${href}">Geri dön</a></div>`; }

/* ---------- Öğrenci görünümleri ---------- */
function greeting() { const h = new Date().getHours(); return h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar'; }
function quoteOfDay() { return QUOTES[Math.floor(parseDate(today()).getTime() / 864e5) % QUOTES.length]; }
function deadlineInfo(g) {
  if (!g.deadline) return '';
  const n = daysBetween(today(), g.deadline);
  if (g.done) return `<span class="chip ok">${shortDate(g.deadline)}</span>`;
  if (n < 0) return `<span class="chip bad">Süresi geçti</span>`;
  if (n === 0) return `<span class="chip warn">Bugün son gün</span>`;
  return `<span class="chip${n <= 7 ? ' warn' : ''}">${n} gün kaldı</span>`;
}
const byDeadline = (a, b) => (a.deadline || '9999') < (b.deadline || '9999') ? -1 : (a.deadline || '9999') > (b.deadline || '9999') ? 1 : 0;

function vHome() {
  const t = today(), st = dayStats(S.tasks, t), sk = streak(S.tasks);
  const ex = sortedExams(S.exams), last = ex[0], prev = ex[1];
  const goals = S.goals.filter((g) => !g.done).sort(byDeadline).slice(0, 3);
  let net = emptyBox('📝', 'Henüz deneme eklemedin.');
  if (last) {
    const n = examNet(last);
    const diff = prev ? n - examNet(prev) : null;
    net = `<div class="row between"><div><div class="muted small">${esc(last.name || last.type)} · ${shortDate(last.date)}</div><b style="font-size:26px">${fmtNum(n)}</b> <span class="muted">net</span></div>${diff == null ? '' : `<span class="chip ${diff >= 0 ? 'ok' : 'bad'}">${diff >= 0 ? '▲' : '▼'} ${fmtNum(Math.abs(diff))}</span>`}</div>${S.targetNet != null ? `<div class="small muted" style="margin-top:6px">Hedef net: ${fmtNum(S.targetNet)}</div>${bar((n / (S.targetNet || 1)) * 100)}` : ''}`;
  }
  return `<div class="hero"><h1>${greeting()}, ${esc(S.profile.name || 'şampiyon')}! 👋</h1><p>${esc(quoteOfDay())}</p>${sk ? `<p style="margin-top:10px"><span class="chip">🔥 ${sk} günlük seri</span></p>` : ''}</div>
  <a class="card link" href="#/plan"><div class="row between"><h3>Bugünün planı</h3><span class="chip">${st.done}/${st.total} görev</span></div>
    ${st.total ? `${bar(st.pct)}<div class="small muted" style="margin-top:6px">${st.doneMins} / ${st.mins} dk tamamlandı</div>` : '<p class="muted" style="margin:8px 0 0">Bugün için görev yok. Plan eklemek için dokun.</p>'}</a>
  <div class="card"><div class="row between"><h3>Son deneme</h3><a href="#/deneme" class="small">Tümü</a></div><div style="margin-top:8px">${net}</div></div>
  <div class="card"><div class="row between"><h3>Hedeflerim</h3><a href="#/hedef" class="small">Tümü</a></div>
    ${goals.length ? goals.map((g) => `<div style="margin-top:10px"><div class="row between"><span class="grow"><b>${esc(g.title)}</b></span>${deadlineInfo(g)}</div>${bar(g.progress)}</div>`).join('') : '<p class="muted" style="margin:8px 0 0">Henüz hedef eklemedin.</p>'}</div>
  <a class="card link" href="#/paylas"><div class="row"><span style="font-size:28px">📤</span><div class="grow"><b>Öğretmenine gönder</b><div class="small muted">İlerlemeni öğretmeninle paylaş</div></div></div></a>`;
}

function vPlan() {
  const st = dayStats(S.tasks, planDate);
  const list = S.tasks.filter((t) => t.date === planDate);
  const y = addDays(planDate, -1);
  const carry = planDate === today() ? S.tasks.filter((t) => t.date === y && !t.done) : [];
  return `<div class="datenav"><button class="btn sm" data-act="day-prev" aria-label="Önceki gün">‹</button><div class="d">${planDate === today() ? 'Bugün · ' : ''}${longDate(planDate)}</div><button class="btn sm" data-act="day-next" aria-label="Sonraki gün">›</button></div>
  ${planDate !== today() ? '<p class="center" style="margin:-4px 0 10px"><button class="btn sm" data-act="day-today">Bugüne dön</button></p>' : ''}
  <div class="card"><div class="row between"><b>${st.done}/${st.total} görev</b><span class="muted small">${st.doneMins}/${st.mins} dk</span></div>${bar(st.pct)}</div>
  ${carry.length ? `<div class="note" style="margin-bottom:10px">Dünden kalan ${carry.length} görev var. <button class="btn sm" data-act="carry" style="margin-left:6px">Bugüne taşı</button></div>` : ''}
  ${list.length ? list.map((t) => `<div class="card task${t.done ? ' done' : ''}"><label class="chk"><input type="checkbox" data-chg="task-toggle" data-id="${esc(t.id)}" ${t.done ? 'checked' : ''} aria-label="Tamamlandı"><span></span></label><div class="grow" data-act="task-edit" data-id="${esc(t.id)}"><div class="t">${esc(t.title)}</div><div class="small muted">${t.subject ? esc(t.subject) + ' · ' : ''}${t.minutes} dk</div></div></div>`).join('') : emptyBox('🗓️', 'Bu gün için görev yok.')}
  <button class="fab" data-act="task-add" aria-label="Görev ekle">+</button>`;
}

function goalCard(g, readonly) {
  const p = g.done ? 100 : g.progress;
  if (readonly) return `<div class="card goal${g.done ? ' done' : ''}"><div class="row between"><div class="grow t"><b>${esc(g.title)}</b><div class="small muted">${g.subject ? esc(g.subject) + ' ' : ''}${deadlineInfo(g)}</div></div><div class="pct">${p}%</div></div>${bar(p)}</div>`;
  return `<div class="card goal${g.done ? ' done' : ''}"><div class="row"><label class="chk"><input type="checkbox" data-chg="goal-toggle" data-id="${esc(g.id)}" ${g.done ? 'checked' : ''} aria-label="Tamamlandı"><span></span></label><div class="grow" data-act="goal-edit" data-id="${esc(g.id)}"><div class="t"><b>${esc(g.title)}</b></div><div class="small muted">${g.subject ? esc(g.subject) + ' ' : ''}${deadlineInfo(g)}</div></div><div class="pct">${p}%</div></div><input type="range" min="0" max="100" step="5" value="${p}" data-chg="goal-prog" data-id="${esc(g.id)}" aria-label="İlerleme"></div>`;
}
function vGoals() {
  const act = S.goals.filter((g) => !g.done).sort(byDeadline), done = S.goals.filter((g) => g.done);
  return `<h1>Hedeflerim 🎯</h1>
  ${act.length ? act.map((g) => goalCard(g)).join('') : emptyBox('🎯', 'İlk hedefini ekle. Örn. "TYT matematikte 30 net"')}
  ${done.length ? `<h2>Tamamlananlar (${done.length})</h2>${done.map((g) => goalCard(g)).join('')}` : ''}
  <button class="fab" data-act="goal-add" aria-label="Hedef ekle">+</button>`;
}

function examCard(e, readonly) {
  const n = examNet(e), k = penalty(e.type);
  const D = e.rows.reduce((s, r) => s + r.d, 0), Y = e.rows.reduce((s, r) => s + r.y, 0);
  return `<div class="card"${readonly ? '' : ` data-act="exam-edit" data-id="${esc(e.id)}" style="cursor:pointer"`}><div class="row between"><div><b>${esc(e.name || e.type + ' denemesi')}</b><div class="small muted">${longDate(e.date)} · <span class="chip">${esc(e.type)}</span></div></div><div style="text-align:right"><b style="font-size:24px">${fmtNum(n)}</b><div class="small muted">net</div></div></div>
  <div class="kv"><span>Doğru <b>${D}</b></span><span>Yanlış <b>${Y}</b></span>${e.rows.filter((r) => r.d || r.y).map((r) => `<span>${esc(r.subject)} <b>${fmtNum(r.d - r.y / k)}</b></span>`).join('')}</div></div>`;
}
function vExams() {
  const ex = sortedExams(S.exams);
  return `<div class="row between"><h1>Denemeler 📝</h1><button class="btn sm" data-act="target-edit">${S.targetNet != null ? 'Hedef net: ' + fmtNum(S.targetNet) : 'Hedef net belirle'}</button></div>
  ${ex.length ? `<div class="card"><h3>Net grafiği</h3>${lineChart(netSeries(S.exams), S.targetNet)}</div>${ex.map((e) => examCard(e)).join('')}` : emptyBox('📝', 'Deneme sonuçlarını ekleyerek netlerini takip et.')}
  <p class="small muted center">Net = doğru − yanlış ÷ 4 (LGS'de ÷ 3)</p>
  <button class="fab" data-act="exam-add" aria-label="Deneme ekle">+</button>`;
}

function chartsHTML(data) {
  return `<div class="card"><h3>Son 7 gün · tamamlanan çalışma (dk)</h3>${barChart(weekData(data.tasks))}</div>
  <div class="card"><h3>Deneme net grafiği</h3>${lineChart(netSeries(data.exams), data.targetNet)}</div>`;
}
function vProgress() {
  const wp = weekPct(S.tasks), ga = goalAvg(S.goals), sk = streak(S.tasks), bs = bestStreak(S.tasks);
  return `<h1>İlerleme 📊</h1>
  <div class="card row"><div>${ring(wp)}</div><div class="grow"><h3>Bu hafta</h3><p class="muted" style="margin:4px 0 0">Son 7 günde planındaki görevlerin %${wp}'ini tamamladın.</p></div></div>
  <div class="stats"><div class="stat"><b>🔥 ${sk}</b><span>Güncel seri</span></div><div class="stat"><b>${bs}</b><span>En uzun seri</span></div><div class="stat"><b>${ga == null ? '–' : '%' + ga}</b><span>Hedef ortalaması</span></div></div>
  ${chartsHTML(S)}
  <h2>Rozetler</h2><div class="badges">${badges(S).map((b) => `<div class="badge${b.on ? '' : ' off'}"><i>${b.ic}</i>${esc(b.t)}</div>`).join('')}</div>`;
}

function vShare() {
  return `<h1>Öğretmenine gönder 📤</h1>
  <div class="card"><p style="margin-top:0">Öğretmenin seni takip edebilsin diye ilerleme bilgini bir <b>kod</b> olarak paylaşabilirsin. Kodu mesajla gönder; öğretmenin kendi telefonundaki panele yapıştırır.</p>
  <p class="small muted">Kod; adını, son 30 günün görevlerini, hedeflerini ve deneme sonuçlarını içerir. Hiçbir sunucuya yüklenmez, sadece sen gönderirsen paylaşılır. İlerledikçe yeni kod oluşturup tekrar gönderebilirsin.</p>
  <button class="btn primary block" data-act="share-make">Kodu oluştur</button></div>`;
}

/* ---------- Öğretmen görünümleri ---------- */
function studentSummary(s) {
  const d = s.data, t = today();
  const ex = sortedExams(d.exams);
  return { st: dayStats(d.tasks, t), sk: streak(d.tasks), last: ex[0] ? examNet(ex[0]) : null, ga: goalAvg(d.goals), age: Math.floor((Date.now() - s.updated) / 864e5) };
}
const staleChip = (age) => age >= 7 ? `<span class="chip warn">${age} gündür güncellenmedi</span>` : age >= 1 ? `<span class="chip">${age} gün önce</span>` : '<span class="chip ok">Bugün güncellendi</span>';

function vStudents() {
  const list = S.students.slice().sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  return `<div class="row between"><h1>Öğrencilerim 🎓</h1><button class="btn sm primary" data-act="student-add">+ Ekle</button></div>
  ${list.length ? list.map((s) => {
    const m = studentSummary(s);
    return `<a class="card link" href="#/ogrenci/${encodeURIComponent(s.id)}"><div class="row between"><b style="font-size:17px">${esc(s.name)}</b>${staleChip(m.age)}</div>
      <div class="kv"><span>Bugün <b>${m.st.total ? m.st.done + '/' + m.st.total : '–'}</b></span><span>Son net <b>${m.last == null ? '–' : fmtNum(m.last)}</b></span><span>Hedef <b>${m.ga == null ? '–' : '%' + m.ga}</b></span><span>Seri <b>${m.sk ? '🔥' + m.sk : '–'}</b></span></div></a>`;
  }).join('') : `<div class="card">${emptyBox('🎓', 'Henüz öğrenci eklemedin.')}<p class="small muted center">Öğrencin Başarı Modu: ON uygulamasında <b>Öğretmenine gönder</b> bölümünden bir kod üretir. Kodu <b>+ Ekle</b> ile buraya yapıştır.</p></div>`}`;
}
function vStudent(id) {
  const s = S.students.find((x) => x.id === id);
  if (!s) return vNotFound('#/ogrenciler');
  const d = s.data, m = studentSummary(s), t = today();
  const todays = d.tasks.filter((x) => x.date === t);
  const exs = sortedExams(d.exams).slice(0, 5);
  const upd = new Date(s.updated);
  return `<p style="margin:0 0 4px"><a href="#/ogrenciler">‹ Öğrenciler</a></p>
  <div class="row between wrap"><h1 style="margin:0">${esc(s.name)}</h1>${staleChip(m.age)}</div>
  <p class="small muted" style="margin:2px 0 12px">Kod tarihi: ${upd.getDate()} ${MONTHS[upd.getMonth()]} ${pad(upd.getHours())}:${pad(upd.getMinutes())}</p>
  <div class="stats"><div class="stat"><b>${m.sk ? '🔥' + m.sk : '–'}</b><span>Seri</span></div><div class="stat"><b>${m.last == null ? '–' : fmtNum(m.last)}</b><span>Son net</span></div><div class="stat"><b>${m.ga == null ? '–' : '%' + m.ga}</b><span>Hedef ort.</span></div></div>
  ${chartsHTML(d)}
  <h2>Bugünün planı (koda göre)</h2>
  ${todays.length ? todays.map((x) => `<div class="card task${x.done ? ' done' : ''}"><span style="font-size:20px">${x.done ? '✅' : '⬜'}</span><div class="grow"><div class="t">${esc(x.title)}</div><div class="small muted">${x.subject ? esc(x.subject) + ' · ' : ''}${x.minutes} dk</div></div></div>`).join('') : '<p class="muted">Kodda bugüne ait görev yok.</p>'}
  <h2>Hedefler</h2>${d.goals.length ? d.goals.map((g) => goalCard(g, true)).join('') : '<p class="muted">Hedef yok.</p>'}
  <h2>Son denemeler</h2>${exs.length ? exs.map((e) => examCard(e, true)).join('') : '<p class="muted">Deneme yok.</p>'}
  <h2>Notlarım</h2><div class="card"><textarea data-chg="student-note" data-id="${esc(s.id)}" maxlength="2000" placeholder="Sadece sen görürsün. Örn. geometri tekrarı gerekli.">${esc(s.note || '')}</textarea></div>
  <div class="note">Güncel veri için öğrenciden yeni kod iste ve <b>+ Ekle</b> ile yapıştır. Aynı öğrenci güncellenir, notların silinmez.</div>
  <p class="center" style="margin-top:14px"><button class="btn danger sm" data-act="student-del" data-id="${esc(s.id)}">Öğrenciyi kaldır</button></p>`;
}

/* ---------- Ayarlar ---------- */
function vSettings() {
  const isT = S.role === 'teacher';
  return `<h1>Ayarlar ⚙️</h1>
  <div class="card"><label class="f" style="margin:0">Adın<input type="text" maxlength="40" value="${esc(S.profile.name)}" data-chg="set-name"></label>
  <hr><div class="row between"><div><b>${isT ? '🎓 Öğretmen' : '🎒 Öğrenci'}</b><div class="small muted">Rolünü istediğin zaman değiştirebilirsin</div></div><button class="btn sm" data-act="switch-role">${isT ? 'Öğrenciye geç' : 'Öğretmene geç'}</button></div></div>
  <div class="card"><h3>Yedek</h3><p class="small muted">Veriler bu cihazda saklanır. Telefonu değiştirecek ya da tarayıcı verilerini silecekseysen önce yedek al.</p>
  <div class="row wrap gap"><button class="btn sm" data-act="export">Yedeği indir</button><label class="btn sm" style="cursor:pointer">Yedeği yükle<input type="file" accept="application/json,.json" data-chg="import-file" hidden></label></div></div>
  <div class="card"><h3>Telefona yükle</h3>${deferredInstall ? '<button class="btn primary sm" data-act="install" style="margin-top:6px">Uygulamayı yükle</button>' : '<p class="small muted" style="margin:6px 0 0"><b>Android (Chrome):</b> ⋮ menüsü → Ana ekrana ekle / Uygulamayı yükle.<br><b>iPhone (Safari):</b> Paylaş düğmesi → Ana Ekrana Ekle.</p>'}</div>
  <div class="card"><h3>Verileri sil</h3><p class="small muted">Bu cihazdaki tüm görev, hedef, deneme ve öğrenci verilerini siler. Geri alınamaz.</p><button class="btn danger sm" data-act="reset">Her şeyi sil</button></div>
  <p class="small muted center">Başarı Modu: ON · Veriler yalnızca bu cihazda</p>`;
}

/* ---------- Formlar ---------- */
function taskSheet(t) {
  const isNew = !t;
  t = t || { date: planDate, title: '', subject: '', minutes: 30 };
  openSheet(isNew ? 'Yeni görev' : 'Görevi düzenle',
    `<label class="f">Ne yapacaksın?<input type="text" name="title" maxlength="80" value="${esc(t.title)}" placeholder="Örn. 30 paragraf sorusu"></label>
    <div class="grid2"><label class="f">Ders<input type="text" name="subject" list="subjects" maxlength="30" value="${esc(t.subject)}"></label>
    <label class="f">Süre (dk)<input type="number" name="minutes" inputmode="numeric" min="0" max="600" value="${t.minutes}"></label></div>
    <label class="f">Tarih<input type="date" name="date" value="${esc(t.date)}"></label>${subjectList}`,
    (f) => {
      const v = (n) => f.elements[n].value;
      if (!v('title').trim()) { toast('Görev adını yaz.'); return false; }
      const date = isDate(v('date')) ? v('date') : today();
      const data = { title: v('title').trim(), subject: v('subject').trim(), minutes: num(v('minutes'), 0, 600), date };
      if (isNew) S.tasks.push(Object.assign({ id: uid(), done: false }, data)); else Object.assign(t, data);
      planDate = date; save(); render();
    },
    isNew ? {} : { del: () => { S.tasks = S.tasks.filter((x) => x !== t); save(); render(); } });
}
function goalSheet(g) {
  const isNew = !g;
  g = g || { title: '', subject: '', deadline: '' };
  openSheet(isNew ? 'Yeni hedef' : 'Hedefi düzenle',
    `<label class="f">Hedefin<input type="text" name="title" maxlength="80" value="${esc(g.title)}" placeholder="Örn. TYT matematikte 30 net"></label>
    <div class="grid2"><label class="f">Ders<input type="text" name="subject" list="subjects" maxlength="30" value="${esc(g.subject)}"></label>
    <label class="f">Son tarih<input type="date" name="deadline" value="${esc(g.deadline)}"></label></div>${subjectList}`,
    (f) => {
      const v = (n) => f.elements[n].value;
      if (!v('title').trim()) { toast('Hedefini yaz.'); return false; }
      const data = { title: v('title').trim(), subject: v('subject').trim(), deadline: isDate(v('deadline')) ? v('deadline') : '' };
      if (isNew) S.goals.push(Object.assign({ id: uid(), progress: 0, done: false }, data)); else Object.assign(g, data);
      save(); render();
    },
    isNew ? {} : { del: () => { S.goals = S.goals.filter((x) => x !== g); save(); render(); } });
}
function examRowHTML(name, d, y) {
  return `<div class="erow"><input type="text" name="rs" list="subjects" maxlength="30" value="${esc(name)}" aria-label="Ders"><input type="number" name="rd" inputmode="numeric" min="0" max="200" value="${d === '' ? '' : esc(d)}" placeholder="D" aria-label="Doğru"><input type="number" name="ry" inputmode="numeric" min="0" max="200" value="${y === '' ? '' : esc(y)}" placeholder="Y" aria-label="Yanlış"><button type="button" class="x" data-sheet="rmrow" aria-label="Dersi sil">×</button></div>`;
}
function examSheet(e) {
  const isNew = !e;
  e = e || { date: today(), name: '', type: 'TYT', rows: [] };
  const rows = e.rows.length ? e.rows.map((r) => [r.subject, r.d, r.y]) : PRESETS[e.type].map((p) => [p[0], '', '']);
  const f = openSheet(isNew ? 'Yeni deneme' : 'Denemeyi düzenle',
    `<label class="f">Deneme adı<input type="text" name="name" maxlength="60" value="${esc(e.name)}" placeholder="Örn. Okul denemesi 3"></label>
    <div class="grid2"><label class="f">Tür<select name="type">${['TYT', 'AYT', 'LGS', 'Diğer'].map((x) => `<option${x === e.type ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
    <label class="f">Tarih<input type="date" name="date" value="${esc(e.date)}"></label></div>
    <div class="ehead"><span>Ders</span><span>Doğru</span><span>Yanlış</span><span></span></div>
    <div id="erows">${rows.map((r) => examRowHTML(...r)).join('')}</div>
    <button type="button" class="btn sm" data-sheet="addrow">+ Ders ekle</button>
    <p class="small muted" id="enet" style="margin:10px 0 0"></p>${subjectList}`,
    (fm) => {
      const v = (n) => fm.elements[n].value;
      const rs = [...fm.querySelectorAll('.erow')].map((r) => ({ subject: str(r.querySelector('[name=rs]').value.trim() || 'Ders', 30), d: num(r.querySelector('[name=rd]').value, 0, 200), y: num(r.querySelector('[name=ry]').value, 0, 200) }));
      if (!rs.length) { toast('En az bir ders ekle.'); return false; }
      const data = { name: v('name').trim(), type: v('type'), date: isDate(v('date')) ? v('date') : today(), rows: rs };
      if (isNew) S.exams.push(Object.assign({ id: uid() }, data)); else Object.assign(e, data);
      save(); render();
    },
    Object.assign({
      onClick: (a, b, fm) => {
        if (a === 'rmrow') { b.closest('.erow').remove(); calc(); }
        if (a === 'addrow') { $('#erows', fm).insertAdjacentHTML('beforeend', examRowHTML('', '', '')); }
      }
    }, isNew ? {} : { del: () => { S.exams = S.exams.filter((x) => x !== e); save(); render(); } }));
  const calc = () => {
    const type = f.elements.type.value;
    const total = [...f.querySelectorAll('.erow')].reduce((s, r) => s + num(r.querySelector('[name=rd]').value, 0, 200) - num(r.querySelector('[name=ry]').value, 0, 200) / penalty(type), 0);
    $('#enet', f).textContent = `Toplam net: ${fmtNum(total)}`;
  };
  f.addEventListener('input', calc);
  f.elements.type.addEventListener('change', () => {
    const empty = [...f.querySelectorAll('.erow')].every((r) => !r.querySelector('[name=rd]').value && !r.querySelector('[name=ry]').value);
    if (empty) $('#erows', f).innerHTML = PRESETS[f.elements.type.value].map((p) => examRowHTML(p[0], '', '')).join('');
    calc();
  });
  calc();
}
function targetSheet() {
  openSheet('Hedef net',
    `<label class="f">Ulaşmak istediğin toplam net<input type="number" name="t" inputmode="decimal" min="0" max="200" step="0.25" value="${S.targetNet == null ? '' : S.targetNet}" placeholder="Örn. 90"></label><p class="small muted">Boş bırakırsan hedef çizgisi kaldırılır.</p>`,
    (f) => { const v = f.elements.t.value; S.targetNet = v === '' ? null : num(v, 0, 200); save(); render(); });
}
function studentAddSheet() {
  openSheet('Öğrenci ekle',
    `<p class="small muted" style="margin-top:0">Öğrencinin gönderdiği kodu (BM1... ile başlar) ya da bağlantıyı yapıştır.</p><textarea name="code" class="code" placeholder="BM1.xxxx..."></textarea>`,
    (f) => {
      let code = f.elements.code.value.trim();
      const i = code.indexOf('#/ekle/');
      if (i >= 0) code = code.slice(i + 7);
      if (!code) { toast('Önce kodu yapıştır.'); return false; }
      importCode(code).then((ok) => { if (ok) { closeSheet(); render(); } });
      return false;
    }, { ok: 'Ekle' });
}
async function shareMake() {
  if (!S.profile.name.trim()) { toast('Önce Ayarlar\'dan adını yaz.'); location.hash = '#/ayarlar'; return; }
  const since = addDays(today(), -30);
  const payload = { k: 'bm1', id: S.profile.id, name: S.profile.name, t: Date.now(), data: { tasks: S.tasks.filter((t) => t.date >= since), goals: S.goals, exams: S.exams, targetNet: S.targetNet } };
  const code = await encodeShare(payload);
  const link = /^https?:/.test(location.protocol) ? location.origin + location.pathname + '#/ekle/' + code : '';
  openSheet('Paylaşım kodun',
    `<p class="small muted" style="margin-top:0">Bu kodu öğretmenine gönder. Öğretmen panelinde <b>+ Ekle</b> ile yapıştıracak.</p><textarea class="code" readonly onclick="this.select()">${esc(code)}</textarea>
    <div class="row wrap gap" style="margin-top:8px">${link ? '<button type="button" class="btn sm" data-sheet="link">Bağlantıyı kopyala</button>' : ''}${navigator.share ? '<button type="button" class="btn sm" data-sheet="share">Paylaş…</button>' : ''}</div>`,
    async () => { toast(await copyText(code) ? 'Kod kopyalandı' : 'Kopyalanamadı, kodu elle seç.'); },
    {
      ok: 'Kodu kopyala',
      onClick: async (a) => {
        if (a === 'link') toast(await copyText(link) ? 'Bağlantı kopyalandı' : 'Kopyalanamadı');
        if (a === 'share') { try { await navigator.share({ title: 'Başarı Modu: ON', text: 'İlerleme kodum:\n' + code }); } catch (e) { /* vazgeçti */ } }
      }
    });
}

/* ---------- Olaylar ---------- */
const ACT = {
  'pick-role'(el) {
    const name = ($('#wname').value || '').trim();
    if (!name) { toast('Önce adını yaz.'); $('#wname').focus(); return; }
    S.profile.name = name.slice(0, 40); S.role = el.dataset.role; save();
    location.hash = S.role === 'teacher' ? '#/ogrenciler' : '#/ana';
    render();
  },
  'ekle-go'() {
    const code = route().arg;
    if (!S.role || S.role !== 'teacher') S.role = 'teacher';
    if (!S.profile.name) S.profile.name = 'Öğretmen';
    save();
    importCode(code).then(() => { location.replace('#/ogrenciler'); render(); });
  },
  'switch-role'() {
    S.role = S.role === 'teacher' ? 'student' : 'teacher'; save();
    location.hash = S.role === 'teacher' ? '#/ogrenciler' : '#/ana'; render();
  },
  'day-prev'() { planDate = addDays(planDate, -1); render(); },
  'day-next'() { planDate = addDays(planDate, 1); render(); },
  'day-today'() { planDate = today(); render(); },
  carry() {
    const y = addDays(today(), -1);
    S.tasks.filter((t) => t.date === y && !t.done).forEach((t) => { t.date = today(); });
    save(); render(); toast('Görevler bugüne taşındı');
  },
  'task-add'() { taskSheet(); },
  'task-edit'(el) { const t = S.tasks.find((x) => x.id === el.dataset.id); if (t) taskSheet(t); },
  'goal-add'() { goalSheet(); },
  'goal-edit'(el) { const g = S.goals.find((x) => x.id === el.dataset.id); if (g) goalSheet(g); },
  'exam-add'() { examSheet(); },
  'exam-edit'(el) { const e = S.exams.find((x) => x.id === el.dataset.id); if (e) examSheet(e); },
  'target-edit'() { targetSheet(); },
  'share-make'() { shareMake(); },
  'student-add'() { studentAddSheet(); },
  'student-del'(el) {
    const s = S.students.find((x) => x.id === el.dataset.id);
    if (s && confirm(`${s.name} listeden kaldırılsın mı? Notların da silinir.`)) { S.students = S.students.filter((x) => x !== s); save(); location.hash = '#/ogrenciler'; render(); }
  },
  export() {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `basari-modu-yedek-${today()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  install() { if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; } },
  reset() {
    if (confirm('Bu cihazdaki TÜM veriler silinecek. Emin misin?') && confirm('Son kez soruyorum: gerçekten silinsin mi?')) {
      S = defaultState(); save(); location.hash = ''; render();
    }
  }
};
const CHG = {
  'task-toggle'(el) { const t = S.tasks.find((x) => x.id === el.dataset.id); if (t) { t.done = el.checked; save(); render(); } },
  'goal-toggle'(el) { const g = S.goals.find((x) => x.id === el.dataset.id); if (g) { g.done = el.checked; if (g.done) g.progress = 100; save(); render(); } },
  'goal-prog'(el) { const g = S.goals.find((x) => x.id === el.dataset.id); if (g) { g.progress = num(el.value, 0, 100); if (g.progress === 100) g.done = true; save(); render(); } },
  'set-name'(el) { S.profile.name = el.value.trim().slice(0, 40); save(); toast('Kaydedildi'); },
  'student-note'(el) { const s = S.students.find((x) => x.id === el.dataset.id); if (s) { s.note = el.value.slice(0, 2000); save(); toast('Not kaydedildi'); } },
  'import-file'(el) {
    const file = el.files && el.files[0];
    if (!file) return;
    file.text().then((txt) => {
      const p = JSON.parse(txt);
      if (!p || p.v !== 1) throw new Error('format');
      if (!confirm('Yedek yüklenirse bu cihazdaki mevcut veriler değiştirilir. Devam edilsin mi?')) return;
      const d = cleanData(p);
      const ns = defaultState();
      Object.assign(ns, d);
      ns.role = p.role === 'teacher' ? 'teacher' : 'student';
      ns.profile = { name: str(p.profile && p.profile.name, 40), id: /^[\w-]{4,40}$/.test(String(p.profile && p.profile.id)) ? p.profile.id : uid() };
      ns.students = (Array.isArray(p.students) ? p.students : []).slice(0, 200).filter((s) => s && /^[\w-]{4,40}$/.test(String(s.id))).map((s) => ({ id: s.id, name: str(s.name, 40), updated: num(s.updated, 0, 4e12, Date.now()), data: cleanData(s.data), note: str(s.note, 2000), addedAt: num(s.addedAt, 0, 4e12, Date.now()) }));
      S = ns; save(); render(); toast('Yedek yüklendi');
    }).catch(() => toast('Bu dosya geçerli bir yedek değil.'));
  }
};
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (t && ACT[t.dataset.act]) ACT[t.dataset.act](t, e);
});
document.addEventListener('change', (e) => {
  const t = e.target.closest('[data-chg]');
  if (t && CHG[t.dataset.chg]) CHG[t.dataset.chg](t, e);
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.chg === 'goal-prog') { const p = t.closest('.goal').querySelector('.pct'); if (p) p.textContent = t.value + '%'; }
});
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if (route().name === 'ayarlar') render(); });
window.addEventListener('hashchange', render);

/* ---------- Yönlendirme ve çizim ---------- */
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, ...rest] = h.split('/');
  let arg = rest.join('/');
  try { arg = decodeURIComponent(arg); } catch (e) { /* olduğu gibi bırak */ }
  return { name: name || '', arg };
}
const TABS_S = [['ana', 'Ana', 'home'], ['plan', 'Plan', 'plan'], ['hedef', 'Hedefler', 'target'], ['deneme', 'Denemeler', 'exam'], ['ilerleme', 'İlerleme', 'chart']];
const TABS_T = [['ogrenciler', 'Öğrenciler', 'users'], ['ayarlar', 'Ayarlar', 'gear']];
const VIEWS_S = { ana: vHome, plan: vPlan, hedef: vGoals, deneme: vExams, ilerleme: vProgress, paylas: vShare, ayarlar: vSettings };

function render() {
  const r = route();
  const view = $('#view');
  document.body.classList.toggle('welcome', !S.role);
  try {
    if (r.name === 'ekle' && r.arg) {
      document.body.classList.add('welcome');
      view.innerHTML = vEkle();
      return;
    }
    if (!S.role) { view.innerHTML = vWelcome(); return; }
    const isT = S.role === 'teacher';
    let name = r.name;
    if (isT ? !['ogrenciler', 'ogrenci', 'ayarlar'].includes(name) : !VIEWS_S[name]) name = isT ? 'ogrenciler' : 'ana';
    $('#top').innerHTML = `<a class="brand" href="#/">${LOGO.replace('id="lg"', 'id="lg2"').replace('url(#lg)', 'url(#lg2)')}<span>Başarı Modu</span><span class="on">ON</span></a><a class="iconbtn" href="#/ayarlar" aria-label="Ayarlar">${ic('gear')}</a>`;
    const active = name === 'ogrenci' ? 'ogrenciler' : name;
    $('#tabs').innerHTML = (isT ? TABS_T : TABS_S).map(([k, label, i]) => `<a href="#/${k}"${k === active ? ' class="on" aria-current="page"' : ''}>${ic(i)}<span>${label}</span></a>`).join('');
    view.innerHTML = isT ? (name === 'ogrenci' ? vStudent(r.arg) : name === 'ayarlar' ? vSettings() : vStudents()) : VIEWS_S[name]();
    if (lastRouteName !== name) window.scrollTo(0, 0);
    lastRouteName = name;
  } catch (err) {
    console.error(err);
    view.innerHTML = `<div class="card">${emptyBox('⚠️', 'Bir şey ters gitti.')}<p class="small muted center">${esc(err && err.message)}</p></div>`;
  }
}

render();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* çevrimdışı mod olmadan da çalışır */ });
}
