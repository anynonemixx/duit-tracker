/* Duit Tracker - penyimpanan data & semua perhitungan (setara sheet Data di Excel) */
window.DT = (function () {
  const KEY = 'duit_tracker_v1';
  const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const BUCKETS = ['Kebutuhan', 'Keinginan', 'Investasi'];
  const TARGET = { Kebutuhan: 0.5, Keinginan: 0.3, Investasi: 0.2 };
  let S;

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function defaultCats() {
    return {
      cats: clone(window.DEFAULTS.cats),
      subs: window.DEFAULTS.subs.map((s) => Object.assign({ id: uid() }, s)),
    };
  }
  function fresh() {
    const d = defaultCats();
    const now = new Date();
    return {
      v: 1,
      budgets: {},
      reminder: { on: false, hour: 20, minute: 0, text: 'Sudah catat transaksi hari ini? 📝' },
      cats: d.cats,
      subs: d.subs,
      tx: [],
      sel: { y: now.getFullYear(), m: now.getMonth() },
    };
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { S = JSON.parse(raw); }
    } catch (e) { S = null; }
    if (!S || !S.tx) S = fresh();
    const now = new Date();
    if (!S.sel) S.sel = { y: now.getFullYear(), m: now.getMonth() };
    if (!S.budgets) S.budgets = {};
    if (!S.reminder) S.reminder = fresh().reminder;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* abaikan */ } }
  load();

  /* ---------- helper tanggal & format ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const txY = (t) => +t.date.slice(0, 4);
  const txM = (t) => +t.date.slice(5, 7) - 1;
  const txD = (t) => +t.date.slice(8, 10);
  const prevOf = (y, m) => (m === 0 ? [y - 1, 11] : [y, m - 1]);
  const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
  const mkey = (y, m) => y + '-' + pad(m + 1);
  const rp = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
  const num1 = (n) => (Math.round(n * 10) / 10).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pct = (cur, prev) => (prev === 0 ? null : ((cur - prev) / Math.abs(prev)) * 100);

  /* ---------- budget (per bulan, mengikuti bulan terakhir yang diisi) ---------- */
  function budgetFor(y, m) {
    const k = mkey(y, m);
    const keys = Object.keys(S.budgets).filter((x) => x <= k).sort();
    return keys.length ? S.budgets[keys[keys.length - 1]] : 0;
  }
  function setBudget(y, m, v) { S.budgets[mkey(y, m)] = v; save(); }

  /* ---------- kategori ---------- */
  function lookup(t) {
    const s = S.subs.find((x) => x.type === t.type && x.name === t.sub);
    if (s) return { cat: s.cat, bucket: s.bucket || '' };
    return { cat: t.cat || '-', bucket: t.bucket || '' };
  }
  const monthTx = (y, m) => S.tx.filter((t) => txY(t) === y && txM(t) === m);
  const sumOf = (arr, type) => arr.filter((t) => t.type === type).reduce((a, t) => a + t.amount, 0);
  function group(arr, type, keyFn) {
    const mp = new Map();
    arr.filter((t) => t.type === type).forEach((t) => {
      const k = keyFn(t);
      mp.set(k, (mp.get(k) || 0) + t.amount);
    });
    return [...mp.entries()].map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v);
  }
  function compare(curList, prevList) {
    const prevMap = new Map(prevList.map((x) => [x.k, x.v]));
    const keys = [...new Set([...curList.map((x) => x.k), ...prevList.map((x) => x.k)])];
    const curMap = new Map(curList.map((x) => [x.k, x.v]));
    return keys.map((k) => {
      const c = curMap.get(k) || 0, p = prevMap.get(k) || 0;
      return { k, cur: c, prev: p, diff: c - p, pct: pct(c, p) };
    }).sort((a, b) => b.cur - a.cur || b.prev - a.prev);
  }

  /* ---------- analisis lengkap satu bulan ---------- */
  function analyze(y, m) {
    const [py, pm] = prevOf(y, m);
    const cur = monthTx(y, m), prv = monthTx(py, pm);
    const A = { y, m, py, pm };
    A.inc = sumOf(cur, 'pemasukan'); A.exp = sumOf(cur, 'pengeluaran');
    A.pInc = sumOf(prv, 'pemasukan'); A.pExp = sumOf(prv, 'pengeluaran');
    A.sisa = A.inc - A.exp; A.pSisa = A.pInc - A.pExp;
    A.n = cur.length; A.pN = prv.length;
    A.nExp = cur.filter((t) => t.type === 'pengeluaran').length;
    A.nInc = cur.filter((t) => t.type === 'pemasukan').length;
    A.dInc = pct(A.inc, A.pInc); A.dExp = pct(A.exp, A.pExp);
    A.dSisa = pct(A.sisa, A.pSisa); A.dN = pct(A.n, A.pN);
    A.budget = budgetFor(y, m);
    A.used = A.budget > 0 ? (A.exp / A.budget) * 100 : 0;
    A.sisaBudget = A.budget - A.exp;

    const subKey = (t) => t.sub, catKey = (t) => lookup(t).cat, bucketKey = (t) => lookup(t).bucket || 'Kebutuhan';
    A.expSub = group(cur, 'pengeluaran', subKey);
    A.expCat = group(cur, 'pengeluaran', catKey);
    A.incSub = group(cur, 'pemasukan', subKey);
    A.incCat = group(cur, 'pemasukan', catKey);
    A.expSubCmp = compare(A.expSub, group(prv, 'pengeluaran', subKey));
    A.incSubCmp = compare(A.incSub, group(prv, 'pemasukan', subKey));
    A.expCatCmp = compare(A.expCat, group(prv, 'pengeluaran', catKey));

    A.buckets = {};
    BUCKETS.forEach((b) => {
      const subs = group(cur.filter((t) => bucketKey(t) === b), 'pengeluaran', subKey);
      const spent = subs.reduce((a, x) => a + x.v, 0);
      A.buckets[b] = {
        target: TARGET[b], planRp: A.budget * TARGET[b], spent, subs,
        share: A.budget > 0 ? spent / A.budget : 0,
      };
    });

    A.daily = Array.from({ length: daysIn(y, m) }, () => 0);
    A.dailyInc = Array.from({ length: daysIn(y, m) }, () => 0);
    cur.forEach((t) => {
      if (t.type === 'pengeluaran') A.daily[txD(t) - 1] += t.amount;
      else A.dailyInc[txD(t) - 1] += t.amount;
    });

    // 6 bulan terakhir (berakhir di bulan terpilih)
    A.six = [];
    let yy = y, mm = m;
    for (let i = 0; i < 6; i++) {
      const arr = monthTx(yy, mm);
      const inc = sumOf(arr, 'pemasukan'), ex = sumOf(arr, 'pengeluaran');
      A.six.unshift({ y: yy, m: mm, label: BULAN[mm].slice(0, 3) + ' ' + String(yy).slice(2), inc, exp: ex, sisa: inc - ex, n: arr.length });
      [yy, mm] = prevOf(yy, mm);
    }
    A.sixAvg = {
      inc: A.six.reduce((a, x) => a + x.inc, 0) / 6, exp: A.six.reduce((a, x) => a + x.exp, 0) / 6,
      sisa: A.six.reduce((a, x) => a + x.sisa, 0) / 6, n: A.six.reduce((a, x) => a + x.n, 0) / 6,
    };

    A.notifs = notifs(A);
    A.reports = reports(A);
    return A;
  }

  /* ---------- notifikasi & mini report (port dari rumus Excel) ---------- */
  const EMPTY = '💡 Belum ada notifikasi';
  const NOPREV = '💡 Belum ada data bulan sebelumnya';
  function topOf(A, bucket) { const s = A.buckets[bucket].subs; return s.length ? s[0] : null; }

  function notifs(A) {
    if (A.inc === 0 && A.exp === 0) return [EMPTY];
    const out = [];
    out.push(A.exp > A.inc
      ? '⚠️ Waduh, pengeluaranmu lebih besar dari pemasukan nih! Coba cek lagi biar nggak boncos.'
      : '🎉 Yes, keuanganmu aman! Pemasukan lebih besar dari pengeluaran. Pertahankan!');
    if (A.budget <= 0) out.push('💡 Isi target pengeluaran di Dashboard supaya budget bisa dipantau.');
    else if (A.exp > A.budget) out.push('⚠️ Yah, budgetmu udah jebol! Kamu overspending ' + num1(A.used - 100) + '% dari budget yang ditetapkan! Keuanganmu minus ' + rp(A.exp - A.budget) + ', harus cari pemasukan tambahan!');
    else out.push('🤓👍 Alhamdulillah, pengeluaranmu masih aman! Sisa budget ' + rp(A.sisaBudget) + ' atau ' + num1(100 - A.used) + '% lagi. Jangan sampai kecolongan!');
    out.push(A.pExp === 0 ? NOPREV : (A.exp < A.pExp
      ? '👏 Keren! Kamu lebih hemat ' + num1(Math.abs(A.dExp)) + '% dibanding bulan lalu. Pertahankan!'
      : '😩 Wah, pengeluaranmu bulan ini lebih boros ' + num1(Math.max(A.dExp, 0)) + '% dari bulan lalu. Sadar nggak?'));
    out.push(A.pInc === 0 ? NOPREV : (A.inc > A.pInc
      ? '🤩 Wah, pemasukanmu bulan ini lebih besar dari bulan lalu! Total ' + rp(A.inc) + ' lebih banyak ' + num1(A.dInc) + '%. Bisa lebih banyak ditabung nih!'
      : '🥺 Pemasukanmu bulan ini ' + rp(A.inc) + ' tidak lebih besar dari bulan lalu ' + rp(A.pInc) + '. Tenang aja, yuk cek lagi biar bulan depan lebih baik.'));
    out.push(A.pN === 0 ? NOPREV : (A.n > A.pN
      ? '🤔 Bulan ini kamu lebih aktif bertransaksi! Total ada ' + A.n + ' transaksi (naik ' + num1(A.dN) + '% dari bulan lalu ' + A.pN + ' transaksi). Jangan lupa cek pengeluarannya ya!'
      : '📉 Hmm, transaksimu bulan ini tidak lebih banyak. Total ' + A.n + ' transaksi (bulan lalu ' + A.pN + '). Hemat atau ada yang belum dicatat?'));
    out.push(A.pSisa === 0 ? NOPREV : (A.sisa > A.pSisa
      ? '💰 Alhamdulillah! Uangmu sisa lebih banyak bulan ini: ' + rp(A.sisa) + ' vs ' + rp(A.pSisa) + ' (bulan lalu). Bisa ditabung atau buat goals lain nih!'
      : '⚠️ Hmm, sisa uangmu ' + rp(A.sisa) + ' lebih sedikit dari bulan lalu ' + rp(A.pSisa) + '. Ada pengeluaran tak terduga?'));
    return out;
  }

  function reports(A) {
    if (A.inc === 0 && A.exp === 0) return [EMPTY];
    const out = [];
    out.push(A.inc > A.exp
      ? '🎉 Alhamdulillah! Uangmu aman. Pemasukan ' + rp(A.inc) + ' lebih besar dari pengeluaran ' + rp(A.exp) + '. Sisa ' + rp(A.inc - A.exp) + ' bisa ditabung!'
      : '⚠️ Hati-hati! Pengeluaran ' + rp(A.exp) + ' melebihi pemasukan ' + rp(A.inc) + '. Defisit ' + rp(A.exp - A.inc) + '!');
    if (A.pInc > 0) out.push(A.inc > A.pInc
      ? '📈 Pemasukan naik ' + num1(((A.inc / A.pInc) - 1) * 100) + '% menjadi ' + rp(A.inc) + ' vs bulan lalu ' + rp(A.pInc) + '. Mantap!'
      : A.inc < A.pInc
        ? '📉 Pemasukan turun ' + num1((1 - A.inc / A.pInc) * 100) + '% (' + rp(A.inc) + ' vs ' + rp(A.pInc) + '). Cari sumber baru!'
        : '⚖️ Pemasukan sama dengan bulan lalu: ' + rp(A.inc));
    if (A.pExp > 0) out.push(A.exp < A.pExp
      ? '🟢 Pengeluaran turun ' + num1((1 - A.exp / A.pExp) * 100) + '% (' + rp(A.exp) + ' vs ' + rp(A.pExp) + '). Hemat!'
      : '🔴 Pengeluaran naik ' + num1((A.exp / A.pExp - 1) * 100) + '% (' + rp(A.exp) + ' vs ' + rp(A.pExp) + '). Evaluasi pengeluaranmu!');
    if (A.pN > 0) out.push(A.n > A.pN
      ? '🔺 Transaksi naik ' + num1((A.n / A.pN - 1) * 100) + '% (' + A.n + ' vs ' + A.pN + '). Jangan lupa cek pengeluaran ya!'
      : '🔻 Transaksi turun ' + num1((1 - A.n / A.pN) * 100) + '% (' + A.n + ' vs ' + A.pN + '). Hemat atau ada yang belum dicatat nih?');
    out.push(A.nExp > A.nInc
      ? '💸 Dominasi transaksi pengeluaran atas pemasukan (' + A.nExp + '/' + A.nInc + '). Prioritaskan kebutuhan!'
      : '💹 Dominasi transaksi pemasukan atas pengeluaran (' + A.nInc + '/' + A.nExp + '). Arus kas sehat!');
    if (A.pSisa !== 0) out.push(A.sisa > A.pSisa
      ? '🚀 Sisa uang bulan ini naik ' + num1((A.sisa / A.pSisa - 1) * 100) + '% (' + rp(A.sisa) + ' vs ' + rp(A.pSisa) + '). Ditabung ya kak!'
      : '📉 Sisa uang bulan ini turun ' + num1((1 - A.sisa / A.pSisa) * 100) + '% (' + rp(A.sisa) + ' vs ' + rp(A.pSisa) + '). Ada pengeluaran tak terduga atau perlu evaluasi budget?');
    if (A.budget > 0) {
      const b = A.buckets;
      const ok = b.Kebutuhan.spent <= 0.5 * A.budget && b.Keinginan.spent <= 0.3 * A.budget && b.Investasi.spent <= 0.2 * A.budget;
      const p = (x) => Math.round((x.spent / A.budget) * 100);
      out.push((ok ? '✅ Budget ideal! ' : '⚠️ Budget melampaui! ') + 'Kebutuhan (' + p(b.Kebutuhan) + '%), Keinginan (' + p(b.Keinginan) + '%), Investasi (' + p(b.Investasi) + '%).');
    }
    out.push(A.inc > A.exp
      ? '🎉 LAPORAN SEHAT! Pemasukan ' + rp(A.inc) + ', pengeluaran ' + rp(A.exp) + '. Sisa ' + rp(A.sisa) + '.'
      : '🔴 LAPORAN KRISIS! Defisit ' + rp(A.exp - A.inc) + '. Segera evaluasi pengeluaran!');
    if (A.expSub.length) out.push('🏆 Juara pengeluaran bulan ini: ' + A.expSub[0].k + ' (' + rp(A.expSub[0].v) + ')');
    const k = topOf(A, 'Keinginan');
    if (k) out.push(k.v > 300000
      ? "✨ Wah, '" + k.k + "' " + rp(k.v) + ' lumayan besar nih, coba direview lagi, apakah ini benar-benar bermanfaat?'
      : "🌿 '" + k.k + "' " + rp(k.v) + ' masih oke, tapi ingat untuk dahulukan kebutuhan dibanding keinginan.');
    const iv = topOf(A, 'Investasi');
    if (iv) out.push("💰 Kamu berinvestasi di '" + iv.k + "' sebesar " + rp(iv.v) + ' bulan ini' + (iv.v > 100000 ? '. Wow, jumlah keren! Konsisten ya!' : '. Mulai dari kecil itu keren kok!'));
    return out;
  }

  /* ---------- CRUD transaksi ---------- */
  function addTx(t) {
    const info = lookup(t);
    S.tx.push({ id: uid(), date: t.date, desc: t.desc || '', type: t.type, amount: t.amount, sub: t.sub, cat: info.cat, bucket: info.bucket });
    save();
  }
  function updateTx(id, t) {
    const i = S.tx.findIndex((x) => x.id === id);
    if (i < 0) return;
    const info = lookup(t);
    S.tx[i] = { id, date: t.date, desc: t.desc || '', type: t.type, amount: t.amount, sub: t.sub, cat: info.cat, bucket: info.bucket };
    save();
  }
  function delTx(id) { S.tx = S.tx.filter((x) => x.id !== id); save(); }

  /* ---------- CRUD kategori ---------- */
  const catNames = (type) => S.cats[type];
  const subsOf = (type, cat) => S.subs.filter((s) => s.type === type && s.cat === cat);
  function addCat(type, name) {
    name = name.trim();
    if (!name) return 'Nama kategori tidak boleh kosong';
    if (S.cats[type].some((c) => c.toLowerCase() === name.toLowerCase())) return 'Kategori sudah ada';
    S.cats[type].push(name); save(); return null;
  }
  function renameCat(type, old, name) {
    name = name.trim();
    if (!name) return 'Nama kategori tidak boleh kosong';
    if (name !== old && S.cats[type].some((c) => c.toLowerCase() === name.toLowerCase())) return 'Kategori sudah ada';
    S.cats[type] = S.cats[type].map((c) => (c === old ? name : c));
    S.subs.forEach((s) => { if (s.type === type && s.cat === old) s.cat = name; });
    S.tx.forEach((t) => { if (t.type === type && t.cat === old) t.cat = name; });
    save(); return null;
  }
  function delCat(type, name) {
    S.cats[type] = S.cats[type].filter((c) => c !== name);
    S.subs = S.subs.filter((s) => !(s.type === type && s.cat === name));
    save();
  }
  function addSub(type, cat, name, bucket) {
    name = name.trim();
    if (!name) return 'Nama sub kategori tidak boleh kosong';
    if (S.subs.some((s) => s.type === type && s.name.toLowerCase() === name.toLowerCase())) return 'Sub kategori sudah ada';
    S.subs.push({ id: uid(), name, type, cat, bucket: type === 'pengeluaran' ? bucket || 'Kebutuhan' : '' });
    save(); return null;
  }
  function updateSub(id, cat, name, bucket) {
    const s = S.subs.find((x) => x.id === id);
    if (!s) return null;
    name = name.trim();
    if (!name) return 'Nama sub kategori tidak boleh kosong';
    if (S.subs.some((x) => x.id !== id && x.type === s.type && x.name.toLowerCase() === name.toLowerCase())) return 'Sub kategori sudah ada';
    const old = s.name;
    s.name = name; s.cat = cat; s.bucket = s.type === 'pengeluaran' ? bucket || 'Kebutuhan' : '';
    S.tx.forEach((t) => { if (t.type === s.type && t.sub === old) { t.sub = name; t.cat = s.cat; t.bucket = s.bucket; } });
    save(); return null;
  }
  function delSub(id) { S.subs = S.subs.filter((s) => s.id !== id); save(); }
  const usedCount = (type, sub) => S.tx.filter((t) => t.type === type && t.sub === sub).length;
  function resetCats() { const d = defaultCats(); S.cats = d.cats; S.subs = d.subs; save(); }

  /* ---------- backup / impor ---------- */
  function exportJSON() { return JSON.stringify(S, null, 1); }
  function importJSON(text) {
    const o = JSON.parse(text);
    if (!o || !Array.isArray(o.tx) || !Array.isArray(o.subs) || !o.cats) throw new Error('Format cadangan tidak dikenali');
    S = o;
    const now = new Date();
    if (!S.sel) S.sel = { y: now.getFullYear(), m: now.getMonth() };
    if (!S.budgets) S.budgets = {};
    if (!S.reminder) S.reminder = fresh().reminder;
    save();
  }
  const csvCell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  function exportCSV() {
    const head = ['Tanggal', 'Deskripsi', 'Tipe Transaksi', 'Jumlah', 'Sub Kategori', 'Kategori', '50/30/20'];
    const rows = S.tx.slice().sort((a, b) => a.date.localeCompare(b.date)).map((t) => {
      const i = lookup(t);
      return [t.date, t.desc, t.type, t.amount, t.sub, i.cat, i.bucket];
    });
    return '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  }
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    const delim = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim() !== ''));
  }
  function normDate(s) {
    s = String(s).trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]);
    m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
    if (m) return m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]);
    return null;
  }
  function importCSV(text) {
    const rows = parseCSV(text);
    if (rows.length < 2) throw new Error('File CSV kosong');
    let ok = 0, skip = 0;
    rows.slice(1).forEach((r) => {
      const date = normDate(r[0] || '');
      const type = String(r[2] || '').trim().toLowerCase();
      const amount = parseFloat(String(r[3] || '').replace(/[^\d.-]/g, ''));
      const sub = String(r[4] || '').trim();
      if (!date || !['pemasukan', 'pengeluaran'].includes(type) || !(amount > 0) || !sub) { skip++; return; }
      const known = S.subs.find((s) => s.type === type && s.name === sub);
      S.tx.push({ id: uid(), date, desc: String(r[1] || '').trim(), type, amount, sub, cat: known ? known.cat : String(r[5] || '-').trim() || '-', bucket: known ? known.bucket : String(r[6] || '').trim() });
      ok++;
    });
    save();
    return { ok, skip };
  }
  function clearTx() { S.tx = []; save(); }

  return {
    get S() { return S; }, save, BULAN, BUCKETS, TARGET, rp, num1, pad, ymd, daysIn, mkey, lookup, analyze,
    budgetFor, setBudget, addTx, updateTx, delTx, catNames, subsOf, addCat, renameCat, delCat, addSub, updateSub, delSub,
    usedCount, resetCats, exportJSON, importJSON, exportCSV, importCSV, clearTx, txY, txM, txD,
  };
})();
