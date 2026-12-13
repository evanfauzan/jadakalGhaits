(() => {
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const D = window.SYAIR || [];
const all = D.flatMap(s => s.bait.map(b => ({ ...b, sec: s })));
const fine = window.matchMedia?.('(pointer:fine)').matches;
const reduce = window.matchMedia?.('(prefers-reduced-motion:reduce)').matches;

const safeJSON = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
const DEF = { mode:'lengkap', font:'Amiri', size:36, lh:2.25, tashkil:true, tip:true, rtlWords:true, theme:'malam', rhyme:false };
let S = { ...DEF, ...safeJSON('syair-s', {}) };
if (!['lengkap','arab','terjemah','perkata','indo','hafalan','fokus'].includes(S.mode)) S.mode = 'lengkap';
S.size = Math.max(18, Math.min(80, Number(S.size) || 36));
S.lh = Math.max(1.4, Math.min(3.5, Number(S.lh) || 2.25));
if (!['malam','kertas','lazuardi'].includes(S.theme)) S.theme = 'malam';
let favs = new Set(safeJSON('syair-fav', []));
let mastered = new Set(safeJSON('syair-mast', []));
let notes = safeJSON('syair-notes', {});
let activeFilter = 'all';

const save = () => localStorage.setItem('syair-s', JSON.stringify(S));
const saveF = () => localStorage.setItem('syair-fav', JSON.stringify([...favs]));
const saveM = () => localStorage.setItem('syair-mast', JSON.stringify([...mastered]));
const saveN = () => localStorage.setItem('syair-notes', JSON.stringify(notes));

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const strip = s => s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
const norm = s => strip(s).replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase();
const stem = s => norm(s).replace(/^(وال|فال|بال|كال|ال|و|ف|ب|ل)/, '');
const AR = s => S.tashkil ? s : strip(s);
const dig = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

const MODES = [
  ['lengkap','Lengkap','الكل'],
  ['arab','Arab saja','عربي'],
  ['terjemah','Arab + Arti','ترجمة'],
  ['perkata','Arab + Perkata','كلمات'],
  ['indo','Arti saja','معنى'],
  ['hafalan','Hafalan','حفظ'],
  ['fokus','Fokus','تركيز']
];

/* ===== Qafiyah (Rhyme) & Muwashshah Structure Analyzer ===== */
function analyzeRhyme(b) {
  const lastLine = strip((b.ar[b.ar.length - 1] || '').trim());
  const rawLast = (b.ar[b.ar.length - 1] || '').trim();
  const cleanChars = [...lastLine].filter(c => /[\u0621-\u064A]/.test(c));
  const rawi = cleanChars[cleanChars.length - 1] || '؟';
  const lastHar = (rawLast.match(/[\u064B-\u0652]$/) || [''])[0];
  let role = 'Ghusn';
  if (b.n <= 2) role = "Mathla'";
  else if (b.n >= 51) role = 'Kharjah';
  else if (rawi === 'س' || rawi === 'ل') role = 'Simt';
  return { rawi: rawi + lastHar, role, isSimt: role === 'Simt' || role === "Mathla'" || role === 'Kharjah' };
}
all.forEach(b => { b.rhyme = analyzeRhyme(b); });

/* ===== Splash & Rosette ===== */
(() => {
  const drawGeo = (el, n) => {
    let p = '';
    for (let i = 0; i < n; i++) p += `<rect x="-45" y="-45" width="90" height="90" transform="rotate(${i*(90/n)})"/>`;
    p += '<circle r="22"/><circle r="8"/><circle r="95"/>';
    el.innerHTML = p;
  };
  drawGeo($('#star'), 8);
  drawGeo($('#spStar'), 4);
  const seen = sessionStorage.getItem('syair-splash');
  const t = seen || reduce ? 120 : 2500;
  if (seen || reduce) document.body.classList.add('fast');
  setTimeout(() => { $('#splash')?.classList.add('out'); sessionStorage.setItem('syair-splash', 1); }, t);
  setTimeout(() => $('#splash')?.remove(), t + 1100);
})();

/* ===== Dictionary & Cross-Bait Concordance Index ===== */
const dict = new Map();
const conc = new Map();
all.forEach(b => {
  b.words.forEach(([a, m]) => {
    const base = a.split('+')[0].replace(/ـ/g, '');
    const k = norm(base);
    if (!dict.has(k)) dict.set(k, []);
    dict.get(k).push([a, m, b.n]);
  });
  const tokens = strip(b.ar.join(' ')).split(/\s+/).filter(Boolean);
  tokens.forEach(tok => {
    const k = norm(tok), sk = stem(tok);
    [k, sk].forEach(key => {
      if (!key || key.length < 2) return;
      if (!conc.has(key)) conc.set(key, new Set());
      conc.get(key).add(b.n);
    });
  });
});

function lookup(word, bn) {
  const b = all.find(x => x.n === bn);
  const k = norm(word), sk = stem(word);
  const local = b?.words.find(([a]) => norm(a.split('+')[0]) === k)
    || b?.words.find(([a]) => norm(a).includes(k) || k.includes(norm(a)))
    || b?.words.find(([a]) => stem(a.split('+')[0]) === sk);
  if (local) return local;
  const g = dict.get(k) || [...dict.entries()].find(([kk]) => kk && (kk.endsWith(k) || k.endsWith(kk)))?.[1];
  return g?.[0];
}

/* ===== Render Content ===== */
function renderWords(line) {
  return line.split(/\s+/).filter(Boolean)
    .map((w, i) => `<span class="w" style="--i:${i}" data-w="${esc(strip(w))}">${esc(AR(w))}</span>`).join(' ');
}

function render() {
  let h = '';
  D.forEach(sec => {
    h += `<section class="sec" id="sec${sec.n}"><div class="sec-h"><h2><small>الفصل ${dig(sec.n)}</small>${esc(sec.title)}</h2></div>`;
    sec.bait.forEach(b => {
      const bb = all[b.n - 1];
      const hem = b.ar.map(x => `<span class="hemi">${renderWords(x)}</span>`).join('<span class="sep" aria-hidden="true">۞</span>');
      const wl = b.words.map(([a, m], ci) => `<div class="chip" style="--ci:${ci}" data-w="${esc(strip(a.split('+')[0]))}"><b>${esc(AR(a))}</b><span>${esc(m)}</span></div>`).join('');
      const note = notes[b.n];
      h += `<article class="bait" id="b${b.n}" data-n="${b.n}">
        <i class="glare" aria-hidden="true"></i>
        <div class="num"><span>${b.n}</span></div>
        <span class="rhyme-tag ${bb.rhyme.isSimt ? 'simt' : ''}">${bb.rhyme.role} · ${esc(bb.rhyme.rawi)}</span>
        <div class="tools">
          <button class="mast ${mastered.has(b.n)?'on':''}" data-a="mast" title="Tandai hafal" aria-label="Tandai hafal">✓</button>
          <button class="fav ${favs.has(b.n)?'on':''}" data-a="fav" title="Favorit" aria-label="Favorit">${favs.has(b.n)?'♥':'♡'}</button>
          <button class="note-btn ${note?'on':''}" data-a="note" title="Catatan" aria-label="Catatan">✎</button>
          <button data-a="img" title="Unduh kartu kaligrafi PNG" aria-label="Unduh gambar">🖼</button>
          <button data-a="copy" title="Salin teks" aria-label="Salin">⧉</button>
          <button data-a="focus" title="Mode fokus" aria-label="Mode fokus">⛶</button>
        </div>
        <div class="verse ar wide" lang="ar">${hem}</div>
        <div class="haf-hint">Ketuk baris kedua untuk membuka hafalan</div>
        <div class="block w-blk"><span class="lbl">Perkata · كلمات</span><div class="words ${S.rtlWords?'':'ltr'}">${wl}</div></div>
        <div class="block t-tekstual"><span class="lbl">Arti tekstual</span><p>${esc(b.tekstual)}</p></div>
        <div class="block mujmal"><span class="lbl">Arti mujmal · ملخص</span><p>${esc(b.mujmal)}</p></div>
        ${note ? `<div class="user-note"><strong>Catatan:</strong> ${esc(note)}</div>` : ''}
      </article>`;
    });
    h += '</section>';
  });
  $('#content').innerHTML = h;
  applyFilter();
  observe();
}

/* ===== Filters & Badges ===== */
function updateCounts() {
  $('#cntAll').textContent = all.length;
  $('#cntFav').textContent = favs.size;
  $('#cntNote').textContent = Object.keys(notes).length;
  $('#cntMast').textContent = mastered.size;
  $('#tocStats').textContent = `${mastered.size}/52 hafal · ${favs.size} favorit · ${Object.keys(notes).length} catatan`;
  document.querySelectorAll('#tocList a').forEach(a => {
    const n = +a.dataset.n;
    a.classList.toggle('fv', favs.has(n));
    a.classList.toggle('ms', mastered.has(n));
  });
}

function applyFilter() {
  let visible = 0;
  $$('.bait').forEach(el => {
    const n = +el.dataset.n;
    const show = activeFilter === 'all'
      || (activeFilter === 'fav' && favs.has(n))
      || (activeFilter === 'note' && Boolean(notes[n]))
      || (activeFilter === 'mastered' && mastered.has(n));
    el.classList.toggle('hidden-filter', !show);
    if (show) { visible++; el.classList.add('in'); }
  });
  $$('.sec').forEach(sec => {
    const any = sec.querySelector('.bait:not(.hidden-filter)');
    sec.style.display = any ? '' : 'none';
  });
  updateCounts();
}

$('#filterBar').onclick = e => {
  const btn = e.target.closest('.fbtn'); if (!btn) return;
  const f = btn.dataset.f;
  if (f === 'rhyme') {
    S.rhyme = !S.rhyme;
    btn.classList.toggle('active', S.rhyme);
    document.body.classList.toggle('show-rhyme', S.rhyme);
    save();
    toast(S.rhyme ? 'Pola rima (Qafiyah) ditampilkan' : 'Pola rima disembunyikan');
    return;
  }
  activeFilter = f;
  $$('#filterBar .fbtn:not(#rhymeBtn)').forEach(b => b.classList.toggle('active', b.dataset.f === f));
  applyFilter();
};

/* ===== Apply Settings & Modes ===== */
function apply() {
  const r = document.documentElement;
  r.dataset.theme = S.theme;
  r.style.setProperty('--ar-font', `'${S.font}','Amiri','Scheherazade New',serif`);
  r.style.setProperty('--ar-size', S.size + 'px');
  r.style.setProperty('--ar-size-u', S.size + 'px');
  r.style.setProperty('--lh', S.lh);
  document.body.dataset.mode = S.mode === 'fokus' ? 'lengkap' : S.mode;
  document.body.classList.toggle('show-rhyme', S.rhyme);
  $('#rhymeBtn').classList.toggle('active', S.rhyme);
  $('#themeBtn').textContent = S.theme === 'kertas' ? '☀' : S.theme === 'lazuardi' ? '✦' : '☾';
  $$('#modeBar button').forEach(b => b.setAttribute('aria-selected', b.dataset.m === S.mode));
  $('#fontSel').value = S.font; $('#szRange').value = S.size; $('#lhRange').value = S.lh;
  $('#szOut').textContent = S.size + 'px'; $('#lhOut').textContent = S.lh;
  $('#tashkil').checked = S.tashkil; $('#tip').checked = S.tip; $('#rtlWords').checked = S.rtlWords;
  save();
}

$('#modeBar').innerHTML = MODES.map(([k, l, a]) => `<button role="tab" data-m="${k}"><span class="a">${a}</span>${l}</button>`).join('');
$('#modeBar').onclick = e => {
  const m = e.target.closest('button')?.dataset.m; if (!m) return;
  S.mode = m; apply();
  const c = $('#content'); c.classList.remove('swap'); void c.offsetWidth; c.classList.add('swap');
  if (m === 'fokus') openFocus(cur);
  toast('Mode: ' + MODES.find(x => x[0] === m)[1]);
};

const THEMES = ['malam', 'kertas', 'lazuardi'];
const tb = $('#themeBtn');
tb.onclick = () => {
  const next = () => { S.theme = THEMES[(THEMES.indexOf(S.theme) + 1) % 3]; apply(); toast('Tema: ' + S.theme); };
  if (!document.startViewTransition || reduce) return next();
  const r = tb.getBoundingClientRect();
  document.documentElement.style.setProperty('--vx', (r.left + r.width / 2) + 'px');
  document.documentElement.style.setProperty('--vy', (r.top + r.height / 2) + 'px');
  document.startViewTransition(next);
};

$('#setBtn').onclick = () => $('#setDlg').showModal();
$('#fontSel').onchange = e => { S.font = e.target.value; apply(); };
$('#szRange').oninput = e => { S.size = +e.target.value; apply(); };
$('#lhRange').oninput = e => { S.lh = +e.target.value; apply(); };
$('#tashkil').onchange = e => { S.tashkil = e.target.checked; render(); apply(); renderFocusIfOpen(); };
$('#tip').onchange = e => { S.tip = e.target.checked; apply(); };
$('#rtlWords').onchange = e => { S.rtlWords = e.target.checked; render(); apply(); };
$('#resetBtn').onclick = () => { S = { ...DEF }; render(); apply(); };

/* ===== Dialog Top-Layer Exit Fallback + Light-Dismiss Fallback ===== */
let _dt;
function canTransitionDisplay() {
  if (_dt !== undefined) return _dt;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) return (_dt = false);
  const p = document.createElement('div');
  p.style.cssText = 'transition:display 1s allow-discrete !important;display:block;';
  document.body.appendChild(p); getComputedStyle(p).display; p.style.display = 'none';
  _dt = getComputedStyle(p).display === 'block'; p.remove(); return _dt;
}
async function closeTopLayer(dlg) {
  if (!dlg.open) return;
  if (!(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay())) {
    dlg.setAttribute('data-closing', '');
    const anims = dlg.getAnimations({ subtree: true });
    if (anims.length) await Promise.race([Promise.allSettled(anims.map(a => a.finished)), new Promise(r => setTimeout(r, 600))]);
    if (!dlg.hasAttribute('data-closing')) return;
    dlg.removeAttribute('data-closing');
  }
  dlg.close();
}
$$('dialog').forEach(dlg => {
  dlg.addEventListener('cancel', e => { e.preventDefault(); closeTopLayer(dlg); });
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dlg.addEventListener('click', e => {
      if (e.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      if (r.top <= e.clientY && e.clientY <= r.bottom && r.left <= e.clientX && e.clientX <= r.right) return;
      closeTopLayer(dlg);
    });
  }
});

/* ===== TOC Drawer + Swipe-to-Dismiss ===== */
$('#tocList').innerHTML = D.map(s => `<h3>${s.n}. ${esc(s.title)}</h3><div class="bl">${s.bait.map((b, i) => `<a href="#b${b.n}" data-n="${b.n}" style="--k:${b.n}">${b.n}</a>`).join('')}</div>`).join('');
const openToc = o => { $('#toc').classList.toggle('open', o); $('#scrim').classList.toggle('on', o); };
$('#menuBtn').onclick = () => openToc(true);
$('#tocClose').onclick = $('#scrim').onclick = () => openToc(false);
$('#tocList').onclick = e => { if (e.target.closest('a')) openToc(false); };

let tocX0 = 0;
$('#toc').addEventListener('touchstart', e => { tocX0 = e.touches[0].clientX; }, { passive: true });
$('#toc').addEventListener('touchend', e => { if (e.changedTouches[0].clientX - tocX0 < -65) openToc(false); }, { passive: true });

/* ===== Word Inspector Modal ===== */
function openWordInspector(rawWord, bn) {
  const r = lookup(rawWord, bn);
  const k = norm(rawWord), sk = stem(rawWord);
  const matches = [...new Set([...(conc.get(k) || []), ...(conc.get(sk) || [])])].sort((a, b) => a - b);
  $('#wDlgTitle').textContent = AR(r ? r[0] : rawWord);
  $('#wDlgMeaning').textContent = r ? r[1] : 'Arti kamus ada pada bait terkait';
  $('#wDlgMeta').innerHTML = `
    <span class="wd-pill">Bait ${bn}</span>
    <span class="wd-pill">Tanpa harakat: <b class="ar">${esc(strip(rawWord))}</b></span>
    <span class="wd-pill">Ditemukan di ${matches.length || 1} bait</span>`;
  const ul = $('#wDlgList');
  ul.innerHTML = matches.length
    ? matches.map(n => {
        const b = all[n - 1];
        return `<li data-n="${n}"><small>Bait ${n} · ${esc(b.sec.title)}</small><span class="a">${esc(AR(b.ar.join(' ۞ ')))}</span><small>${esc(b.tekstual)}</small></li>`;
      }).join('')
    : '<li>Hanya muncul di bait ini</li>';
  $('#wordDlg').showModal();
}
$('#wDlgClose').onclick = () => closeTopLayer($('#wordDlg'));
$('#wDlgList').onclick = e => {
  const li = e.target.closest('li[data-n]'); if (!li) return;
  closeTopLayer($('#wordDlg'));
  if (!$('#focus').hidden) openFocus(+li.dataset.n);
  else go(+li.dataset.n);
};

/* ===== Note Editor ===== */
let noteTarget = 1;
function openNote(n) {
  noteTarget = n;
  $('#nDlgNum').textContent = n;
  $('#nDlgText').value = notes[n] || '';
  $('#nDlgDel').hidden = !notes[n];
  $('#noteDlg').showModal();
}
$('#noteForm').onsubmit = e => {
  e.preventDefault();
  const val = $('#nDlgText').value.trim();
  if (val) notes[noteTarget] = val; else delete notes[noteTarget];
  saveN(); render(); apply(); closeTopLayer($('#noteDlg'));
  toast(val ? 'Catatan disimpan' : 'Catatan dihapus');
};
$('#nDlgDel').onclick = () => {
  delete notes[noteTarget]; saveN(); render(); apply(); closeTopLayer($('#noteDlg')); toast('Catatan dihapus');
};
$('#nDlgCancel').onclick = () => closeTopLayer($('#noteDlg'));

/* ===== Offline Calligraphy PNG Card Export ===== */
async function exportBaitPng(n) {
  const b = all[n - 1];
  await document.fonts.ready;
  const cv = document.createElement('canvas');
  cv.width = 1200; cv.height = 675;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(600, 120, 40, 600, 340, 720);
  g.addColorStop(0, '#0e3c39'); g.addColorStop(1, '#061a19');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1200, 675);
  ctx.strokeStyle = 'rgba(217,178,95,0.65)'; ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 1144, 619);
  ctx.strokeStyle = 'rgba(217,178,95,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(40, 40, 1120, 595);

  ctx.fillStyle = '#d9b25f'; ctx.textAlign = 'center';
  ctx.font = '600 22px "Cormorant Garamond", serif';
  ctx.fillText(`JĀDAKA AL-GHAITHU  ·  BAIT ${n}  ·  ${b.sec.title.toUpperCase()}`, 600, 96);

  ctx.fillStyle = '#f4ead2';
  ctx.font = `54px "${S.font}", "Amiri", serif`;
  ctx.fillText(AR(b.ar[0] || ''), 600, 240);
  ctx.fillStyle = '#d9b25f'; ctx.font = '32px "Amiri", serif';
  ctx.fillText('۞', 600, 300);
  ctx.fillStyle = '#f4ead2';
  ctx.font = `54px "${S.font}", "Amiri", serif`;
  ctx.fillText(AR(b.ar[1] || ''), 600, 375);

  ctx.fillStyle = '#c5d3cd';
  ctx.font = 'italic 24px "Lora", Georgia, serif';
  const wordsArr = b.mujmal.split(' ');
  let line = '', y = 470;
  for (const w of wordsArr) {
    const test = line + w + ' ';
    if (ctx.measureText(test).width > 980) { ctx.fillText(line.trim(), 600, y); line = w + ' '; y += 34; }
    else line = test;
  }
  if (line.trim()) ctx.fillText(line.trim(), 600, y);

  ctx.fillStyle = 'rgba(217,178,95,0.7)'; ctx.font = '18px "Lora", serif';
  ctx.fillText('Muwashshah Lisanuddin Ibnu al-Khatib · Andalusia', 600, 608);

  const a = document.createElement('a');
  a.download = `jadaka-al-ghaithu-bait-${n}.png`;
  a.href = cv.toDataURL('image/png');
  a.click();
  toast(`Kartu Bait ${n} diunduh (PNG)`);
}

/* ===== Click Delegation (Words, Chips, Hafalan, Tools) ===== */
document.addEventListener('click', e => {
  const w = e.target.closest('.w, .chip');
  if (w) {
    if (w.classList.contains('w') && S.mode === 'hafalan' && w.closest('.hemi:nth-of-type(2)')) {
      const card = w.closest('.bait');
      if (card && !card.classList.contains('revealed')) { card.classList.add('revealed'); return; }
    }
    if (S.tip) {
      const card = w.closest('.bait,.focus-card');
      const bn = +(card?.dataset.n || cur);
      openWordInspector(w.dataset.w || w.textContent, bn);
    }
    return;
  }
  const hemi2 = e.target.closest('body[data-mode=hafalan] .hemi:nth-of-type(2)');
  if (hemi2) { hemi2.closest('.bait')?.classList.toggle('revealed'); return; }

  const btn = e.target.closest('.tools button'); if (!btn) return;
  const n = +btn.closest('.bait').dataset.n, b = all[n - 1];
  const act = btn.dataset.a;
  if (act === 'fav') {
    favs.has(n) ? favs.delete(n) : favs.add(n); saveF();
    btn.classList.toggle('on', favs.has(n)); btn.textContent = favs.has(n) ? '♥' : '♡';
    applyFilter();
  } else if (act === 'mast') {
    mastered.has(n) ? mastered.delete(n) : mastered.add(n); saveM();
    btn.classList.toggle('on', mastered.has(n));
    applyFilter();
    toast(mastered.has(n) ? `Bait ${n} ditandai hafal ✓` : `Tanda hafal bait ${n} dihapus`);
  } else if (act === 'note') {
    openNote(n);
  } else if (act === 'img') {
    exportBaitPng(n);
  } else if (act === 'copy') {
    navigator.clipboard?.writeText(`${b.ar.join(' ۞ ')}\n\n${b.tekstual}\n${b.mujmal}`).then(() => toast('Bait ' + n + ' disalin'));
  } else if (act === 'focus') {
    openFocus(n);
  }
});

/* ===== Observers, Scroll Progress & Smart Header ===== */
let cur = 1, lastY = 0;
function observe() {
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) en.target.classList.add('in'); }), { threshold: .06 });
  const ioSec = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) en.target.classList.add('in'); }), { threshold: .25 });
  const ioCur = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) {
      cur = +en.target.dataset.n;
      $$('.bait.cur').forEach(x => x.classList.remove('cur'));
      en.target.classList.add('cur');
      $$('#tocList a.cur').forEach(x => x.classList.remove('cur'));
      $(`#tocList a[data-n="${cur}"]`)?.classList.add('cur');
      $('#dPos').textContent = `${cur} / ${all.length}`;
      localStorage.setItem('syair-pos', cur);
    }
  }), { rootMargin: '-42% 0px -50% 0px' });
  $$('.bait').forEach(b => { io.observe(b); ioCur.observe(b); });
  $$('.sec-h').forEach(h => ioSec.observe(h));
}

addEventListener('scroll', () => {
  const h = document.documentElement, y = scrollY;
  $('#bar').style.width = ((y / Math.max(1, h.scrollHeight - h.clientHeight)) * 100) + '%';
  $('#topBar').classList.toggle('hide', y > lastY && y > 360);
  if (y < lastY) $('#topBar').classList.remove('hide');
  lastY = y;
  $('#dock').classList.toggle('show', y > 320);
  let c = null;
  for (const s of $$('.sec')) if (s.style.display !== 'none' && s.getBoundingClientRect().top < innerHeight * .4) c = s;
  $('#chap').textContent = c ? c.querySelector('h2').textContent.replace(/^الفصل\s*\S+/, '').trim() : '';
}, { passive: true });

/* ===== Focus Mode + Touch Swipe Gestures ===== */
let fo = 1;
function renderFocusIfOpen() { if (!$('#focus').hidden) openFocus(fo); }
function openFocus(n) {
  fo = Math.max(1, Math.min(all.length, n));
  const b = all[fo - 1];
  const hem = b.ar.map(x => `<span class="hemi">${renderWords(x)}</span>`).join('');
  $('#focusCard').dataset.n = fo;
  $('#focusCard').style.transform = '';
  $('#focusCard').style.opacity = '';
  $('#fLabel').textContent = `${b.sec.title} · Bait ${fo}`;
  $('#fMaster').classList.toggle('on', mastered.has(fo));
  $('#focusCard').innerHTML = `<div class="verse ar" lang="ar">${hem}</div>
    <p class="tr">${esc(b.tekstual)}</p><p class="tr" style="font-size:.94rem">${esc(b.mujmal)}</p>`;
  $('#fPos').textContent = `${fo} / ${all.length}`;
  $('#focus').hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeFocus() {
  $('#focus').hidden = true; document.body.style.overflow = '';
  if (S.mode === 'fokus') { S.mode = 'lengkap'; apply(); }
  $('#b' + fo)?.scrollIntoView({ block: 'center' });
}
$('#fClose').onclick = closeFocus;
$('#fPrev').onclick = () => openFocus(fo - 1);
$('#fNext').onclick = () => openFocus(fo + 1);
$('#fMaster').onclick = () => {
  mastered.has(fo) ? mastered.delete(fo) : mastered.add(fo); saveM();
  $('#fMaster').classList.toggle('on', mastered.has(fo));
  render(); apply();
};

let fx0 = 0, fdx = 0, swiping = false;
const stage = $('#focusStage'), fcard = $('#focusCard');
stage.addEventListener('touchstart', e => { fx0 = e.touches[0].clientX; fdx = 0; swiping = true; fcard.style.transition = 'none'; }, { passive: true });
stage.addEventListener('touchmove', e => {
  if (!swiping) return;
  fdx = e.touches[0].clientX - fx0;
  fcard.style.transform = `translateX(${fdx}px) rotate(${fdx * 0.02}deg)`;
  fcard.style.opacity = Math.max(0.35, 1 - Math.abs(fdx) / 380);
}, { passive: true });
stage.addEventListener('touchend', () => {
  if (!swiping) return; swiping = false;
  fcard.style.transition = 'transform .25s ease, opacity .25s ease';
  if (fdx > 70) openFocus(fo + 1); // RTL-natural: swipe right -> next
  else if (fdx < -70) openFocus(fo - 1);
  else { fcard.style.transform = ''; fcard.style.opacity = ''; }
});

/* ===== Search ===== */
const sd = $('#searchDlg');
$('#searchBtn').onclick = () => { sd.showModal(); $('#q').focus(); };
$('#q').oninput = e => {
  const q = e.target.value.trim(), ul = $('#results');
  if (!q) { ul.innerHTML = ''; return; }
  const nq = norm(q), lq = q.toLowerCase();
  const res = all.filter(b => String(b.n) === q || norm(b.ar.join(' ')).includes(nq)
    || (b.tekstual + b.mujmal + b.words.map(w => w[1]).join(' ') + (notes[b.n] || '')).toLowerCase().includes(lq)).slice(0, 25);
  ul.innerHTML = res.map(b => `<li data-n="${b.n}"><small>Bait ${b.n}</small><span class="a">${esc(AR(b.ar[0]))}</span><small>${esc(b.mujmal.slice(0, 105))}…</small></li>`).join('') || '<li>Tidak ditemukan</li>';
};
$('#results').onclick = e => {
  const li = e.target.closest('li[data-n]'); if (!li) return;
  closeTopLayer(sd); go(+li.dataset.n);
};

/* ===== Dock, Karaoke Auto-Read & TTS ===== */
function go(n) { const el = $('#b' + Math.max(1, Math.min(all.length, n))); if (!el) return; el.classList.remove('hidden-filter'); el.classList.add('in'); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
$('#startBtn').onclick = () => go(1);
$('#dPrev').onclick = () => { stopRead(); go(cur - 1); };
$('#dNext').onclick = () => { stopRead(); go(cur + 1); };
$('#dTop').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });

let playing = false, timer = null, token = 0, voiceOn = false;
const voices = () => window.speechSynthesis?.getVoices?.().filter(v => v.lang.toLowerCase().startsWith('ar')) || [];
const ringC = $('.dock .ring circle');
const setRing = p => { if (ringC) ringC.style.strokeDashoffset = 132 * (1 - p); };

function clearKar() { $$('.w.kar').forEach(w => w.classList.remove('kar')); $$('.bait.playing').forEach(b => b.classList.remove('playing')); }
function stopRead() {
  playing = false; token++; clearTimeout(timer); clearKar(); setRing(0); window.speechSynthesis?.cancel?.();
  $('#dPlayIco').textContent = '▶'; $('#dPlay').classList.remove('on');
}
function startRead() {
  playing = true; $('#dPlayIco').textContent = '❚❚'; $('#dPlay').classList.add('on');
  readBait(cur, ++token);
}
function readBait(n, tk) {
  if (!playing || tk !== token) return;
  if (n > all.length) return stopRead();
  const b = $('#b' + n); clearKar();
  b.classList.remove('hidden-filter'); b.classList.add('in', 'playing');
  b.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const ws = [...b.querySelectorAll('.verse .w')];
  const base = 1500 / (+$('#spd').value * .25 + .5);
  let i = 0, timerDone = false, speechDone = !voiceOn || !voices().length;
  const next = () => { if (timerDone && speechDone && playing && tk === token) timer = setTimeout(() => readBait(n + 1, tk), 650); };
  if (!speechDone && window.SpeechSynthesisUtterance) {
    const u = new SpeechSynthesisUtterance(b.querySelector('.verse').textContent.replace(/۞/g, '،'));
    u.lang = 'ar'; u.voice = voices()[0]; u.rate = .78;
    u.onend = u.onerror = () => { speechDone = true; next(); };
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
  }
  setTimeout(() => {
    const tick = () => {
      if (!playing || tk !== token) return;
      ws[i - 1]?.classList.remove('kar');
      setRing(i / Math.max(1, ws.length));
      if (i >= ws.length) { timerDone = true; return next(); }
      const w = ws[i++]; w.classList.add('kar');
      timer = setTimeout(tick, base * (.45 + strip(w.textContent).length * .13));
    };
    tick();
  }, 550);
}
$('#dPlay').onclick = () => playing ? stopRead() : startRead();
$('#dVoice').onclick = () => {
  if (!voices().length) return toast('Suara Arab tidak tersedia di perangkat ini');
  voiceOn = !voiceOn; $('#dVoice').classList.toggle('voice-on', voiceOn); toast(voiceOn ? 'Suara Arab aktif' : 'Suara Arab mati');
};
window.speechSynthesis?.getVoices?.();

/* ===== Visual FX: Spotlight, 3D Tilt, Ripple, Particle Canvas ===== */
if (fine && !reduce) {
  let raf, mx = -999, my = -999;
  addEventListener('pointermove', e => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      $('#spot').style.setProperty('--mx', e.clientX + 'px');
      $('#spot').style.setProperty('--my', e.clientY + 'px');
      const r = $('.rosette'); if (r) r.style.transform = `translate(${(e.clientX / innerWidth - .5) * 22}px,${(e.clientY / innerHeight - .5) * 14}px)`;
      mx = e.clientX; my = e.clientY;
    });
  });
  document.addEventListener('pointermove', e => {
    const b = e.target.closest?.('.bait'); if (!b || !b.classList.contains('in')) return;
    const r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    b.classList.add('tilting');
    b.style.setProperty('--ry', ((x - .5) * 4.5).toFixed(2) + 'deg');
    b.style.setProperty('--rx', ((.5 - y) * 3.5).toFixed(2) + 'deg');
    b.style.setProperty('--gx', x * 100 + '%'); b.style.setProperty('--gy', y * 100 + '%');
  });
  document.addEventListener('pointerout', e => {
    const b = e.target.closest?.('.bait'); if (!b || b.contains(e.relatedTarget)) return;
    b.classList.remove('tilting'); b.style.setProperty('--rx', '0deg'); b.style.setProperty('--ry', '0deg');
  });

  const cv = $('#fx'), cx = cv.getContext('2d');
  let W, H, P = [], C = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#d9b25f';
  const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; P = Array.from({ length: Math.min(75, (W * H / 20000) | 0) }, () => mk(true)); };
  const mk = init => ({ x: Math.random() * W, y: init ? Math.random() * H : H + 10, r: Math.random() * 1.9 + .5, v: Math.random() * .32 + .1, ph: Math.random() * 6.28, s: Math.random() * .02 + .005, star: Math.random() < .12 });
  new MutationObserver(() => C = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#d9b25f')
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const drawStar = (x, y, r) => { cx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * .4 : r; cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } cx.closePath(); cx.fill(); };
  const loop = () => {
    cx.clearRect(0, 0, W, H); cx.fillStyle = C;
    for (const p of P) {
      p.y -= p.v; p.ph += p.s; p.x += Math.sin(p.ph) * .28;
      const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
      if (d < 110) { p.x += dx / d * (110 - d) * .02; p.y += dy / d * (110 - d) * .02; }
      if (p.y < -10) Object.assign(p, mk(false));
      cx.globalAlpha = (.22 + .35 * Math.sin(p.ph * 3) ** 2) * (p.y < 120 ? p.y / 120 : 1);
      p.star ? drawStar(p.x, p.y, p.r * 3) : (cx.beginPath(), cx.arc(p.x, p.y, p.r, 0, 6.28), cx.fill());
    }
    requestAnimationFrame(loop);
  };
  size(); addEventListener('resize', size); requestAnimationFrame(loop);
}

document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.icon,.modes button,.fbtn,.focus-nav button,dialog button,.dock button,.cta'); if (!b) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height), s = document.createElement('i');
  s.className = 'rip'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.appendChild(s); setTimeout(() => s.remove(), 650);
});

/* ===== Keyboard Shortcuts ===== */
addEventListener('keydown', e => {
  if (e.target.matches('input,select,textarea') || document.querySelector('dialog[open]')) return;
  if (!$('#focus').hidden) {
    if (e.key === 'ArrowLeft') openFocus(fo + 1);
    else if (e.key === 'ArrowRight') openFocus(fo - 1);
    else if (e.key === 'Escape') closeFocus();
    return;
  }
  if (e.key === '/') { e.preventDefault(); $('#searchBtn').click(); }
  else if (e.key === 't' || e.key === 'T') $('#themeBtn').click();
  else if (e.key === 'f' || e.key === 'F') openFocus(cur);
  else if (e.key === 'm' || e.key === 'M') openToc(!$('#toc').classList.contains('open'));
  else if (e.key === 'j') go(cur + 1);
  else if (e.key === 'k') go(cur - 1);
  else if (e.code === 'Space' && !e.target.matches('button')) { e.preventDefault(); $('#dPlay').click(); }
});

function toast(m) {
  const t = $('#toast'); t.textContent = m; t.hidden = false;
  clearTimeout(t._t); t._t = setTimeout(() => t.hidden = true, 2000);
}

render(); apply();
const pos = +localStorage.getItem('syair-pos');
if (pos > 1) {
  const t = $('#toast');
  t.innerHTML = `Lanjut baca bait ${pos}? <a href="#b${pos}" style="color:inherit;font-weight:700;text-decoration:underline">Lanjutkan</a>`;
  t.hidden = false; setTimeout(() => t.hidden = true, 5500);
}
if (S.mode === 'fokus') { S.mode = 'lengkap'; apply(); }
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && location.hostname !== '127.0.0.1' && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => reg.update()).catch(() => {});
}
})();
