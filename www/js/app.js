/* Duit Tracker - antarmuka aplikasi */
(function () {
  const rp = DT.rp, esc = Charts.esc;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BUCKET_COLOR = { Kebutuhan: '#0f766e', Keinginan: '#f2a541', Investasi: '#4a6fa5' };

  let tab = 'dash';
  let catType = 'pengeluaran';
  let txFilter = { q: '', type: '' };
  let reportIdx = Math.floor(Math.random() * 11);

  const ICON = {
    dash: '<path d="M4 13h6V4H4v9zm0 7h6v-5H4v5zm10 0h6v-9h-6v9zm0-16v5h6V4h-6z"/>',
    tx: '<path d="M7 7h12l-3-3M17 17H5l3 3M19 7l-3 3M5 17l3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    cat: '<path d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm12.5 0a3.5 3.5 0 110 7 3.5 3.5 0 010-7z"/>',
    set: '<path d="M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zm8.4 5.2l1.6 1.2-2 3.4-1.9-.7a7.7 7.7 0 01-1.7 1l-.3 2h-4l-.3-2a7.7 7.7 0 01-1.7-1l-1.9.7-2-3.4 1.6-1.2a7.5 7.5 0 010-2l-1.6-1.2 2-3.4 1.9.7a7.7 7.7 0 011.7-1l.3-2h4l.3 2a7.7 7.7 0 011.7 1l1.9-.7 2 3.4-1.6 1.2a7.5 7.5 0 010 2z"/>',
    plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/>',
    trash: '<path d="M6 7h12M9 7V5h6v2m-8 0l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  };
  const svgIcon = (k, cls) => '<svg viewBox="0 0 24 24" class="ic ' + (cls || '') + '" fill="currentColor" aria-hidden="true">' + ICON[k] + '</svg>';

  /* ---------- util ---------- */
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600);
  }
  const parseAmt = (v) => parseInt(String(v).replace(/\D/g, ''), 10) || 0;
  const fmtAmt = (n) => (n ? n.toLocaleString('id-ID') : '');
  function bindAmount(el) {
    el.addEventListener('input', () => { el.value = fmtAmt(parseAmt(el.value)); });
  }
  function dateLabel(ds) {
    const d = new Date(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10));
    return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + DT.BULAN[d.getMonth()];
  }
  function delta(p, upGood) {
    if (p === null) return '<span class="dl nu">— vs bulan lalu</span>';
    const zero = Math.abs(p) < 0.5, up = p > 0;
    const cls = zero ? 'nu' : up === upGood ? 'gd' : 'bd';
    return '<span class="dl ' + cls + '">' + (zero ? '■' : up ? '▲' : '▼') + ' ' + Math.abs(p).toFixed(0) + '% vs bulan lalu</span>';
  }
  const empty = (t) => '<div class="empty">' + t + '</div>';

  /* ---------- sheet (dialog bawah) ---------- */
  let sheetOpen = false;
  function openSheet(html, mount) {
    const back = $('#sheet-back'), box = $('#sheet');
    box.innerHTML = '<div class="grab"></div>' + html;
    back.classList.remove('hidden');
    requestAnimationFrame(() => back.classList.add('show'));
    if (!sheetOpen) { try { history.pushState({ sheet: 1 }, ''); } catch (e) { /* abaikan */ } }
    sheetOpen = true;
    if (mount) mount(box);
  }
  function closeSheet(silent) {
    if (!sheetOpen) return;
    const back = $('#sheet-back');
    back.classList.remove('show'); back.classList.add('hidden');
    sheetOpen = false;
    if (!silent && history.state && history.state.sheet) history.back();
  }
  window.addEventListener('popstate', () => { if (sheetOpen) closeSheet(true); });
  $('#sheet-back').addEventListener('click', (e) => { if (e.target.id === 'sheet-back') closeSheet(); });

  function confirmSheet(title, msg, okLabel) {
    return new Promise((res) => {
      openSheet('<h3>' + esc(title) + '</h3><p class="muted">' + esc(msg) + '</p><div class="row-btns"><button class="btn ghost" id="c-no">Batal</button><button class="btn danger" id="c-ok">' + esc(okLabel || 'Hapus') + '</button></div>', (b) => {
        $('#c-no', b).onclick = () => { closeSheet(); res(false); };
        $('#c-ok', b).onclick = () => { closeSheet(); res(true); };
      });
    });
  }

  /* ---------- pemilih bulan ---------- */
  function monthBar() {
    const sel = DT.S.sel;
    const yrs = new Set(); const nowY = new Date().getFullYear();
    for (let i = nowY - 2; i <= nowY + 5; i++) yrs.add(i);
    DT.S.tx.forEach((t) => yrs.add(DT.txY(t)));
    yrs.add(sel.y);
    const ys = [...yrs].sort((a, b) => a - b);
    return '<div class="monthbar"><select id="sel-m" aria-label="Bulan">' + DT.BULAN.map((b, i) => '<option value="' + i + '"' + (i === sel.m ? ' selected' : '') + '>' + b + '</option>').join('') +
      '</select><select id="sel-y" aria-label="Tahun">' + ys.map((y) => '<option' + (y === sel.y ? ' selected' : '') + '>' + y + '</option>').join('') + '</select></div>';
  }
  function bindMonthBar() {
    const f = () => { DT.S.sel = { y: +$('#sel-y').value, m: +$('#sel-m').value }; DT.save(); render(); };
    $('#sel-m').onchange = f; $('#sel-y').onchange = f;
  }

  /* ---------- DASHBOARD ---------- */
  function rank(items, max, color) {
    if (!items.length) return empty('Belum ada data');
    return '<ol class="rank">' + items.map((x, i) =>
      '<li><span class="rk-n">' + (i + 1) + '</span><div class="rk-b"><div class="rk-t"><span>' + esc(x.k) + '</span><b>' + rp(x.v) + '</b></div>' + Charts.bar(x.v, max, color) + '</div></li>').join('') + '</ol>';
  }
  function cmpTable(rows) {
    if (!rows.length) return empty('Belum ada data');
    return '<div class="tbl-w"><table class="tbl"><thead><tr><th></th><th>Sub kategori</th><th class="r">Bulan ini</th><th class="r">Bulan lalu</th><th class="r">%</th></tr></thead><tbody>' +
      rows.map((r) => {
        const sym = r.cur > r.prev ? '▲' : r.cur < r.prev ? '▼' : '■';
        const p = r.pct === null ? (r.cur > 0 ? 'baru' : '–') : (r.pct > 0 ? '+' : '') + r.pct.toFixed(0) + '%';
        return '<tr><td class="sym s' + (sym === '▲' ? 'u' : sym === '▼' ? 'd' : 'n') + '">' + sym + '</td><td>' + esc(r.k) + '</td><td class="r">' + rp(r.cur) + '</td><td class="r">' + rp(r.prev) + '</td><td class="r">' + p + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function viewDash() {
    const s = DT.S.sel, A = DT.analyze(s.y, s.m);
    let h = monthBar();
    if (!DT.S.tx.length) {
      h += '<div class="welcome"><b>Aplikasi masih kosong 🎉</b><span>Tekan tombol <b>+</b> di kanan bawah untuk mencatat transaksi pertama. Kategori sudah siap dan bisa kamu ubah di tab Kategori.</span></div>';
    }
    // budget
    const bmsg = !A.budget ? 'Target pengeluaran belum diisi 👉' : A.budget < 1000000 ? 'Yakin cuma ' + rp(A.budget) + '?' : '✅ Target pengeluaran terisi';
    h += '<section class="card"><div class="bud-row"><label for="budget">🎯 Target pengeluaran bulan ini</label><div class="bud-in"><span>Rp</span><input id="budget" inputmode="numeric" placeholder="0" value="' + fmtAmt(A.budget) + '"></div></div>' +
      '<div class="muted sm">' + bmsg + '</div>' +
      (A.budget ? '<div class="bud-used"><div class="rk-t"><span>Budget terpakai</span><b>' + A.used.toFixed(0) + '%</b></div>' + Charts.bar(A.exp, A.budget, '#e4572e', true) + '<div class="muted sm">' + (A.sisaBudget >= 0 ? 'Sisa budget ' + rp(A.sisaBudget) : 'Melebihi budget ' + rp(-A.sisaBudget)) + '</div></div>' : '') +
      '</section>';
    // KPI
    h += '<div class="kpis">' +
      '<div class="kpi k-in"><span>Total pemasukan</span><b>' + rp(A.inc) + '</b>' + delta(A.dInc, true) + '</div>' +
      '<div class="kpi k-out"><span>Total pengeluaran</span><b>' + rp(A.exp) + '</b>' + delta(A.dExp, false) + '</div>' +
      '<div class="kpi k-bal"><span>Sisa saldo</span><b class="' + (A.sisa < 0 ? 'neg' : '') + '">' + rp(A.sisa) + '</b>' + delta(A.dSisa, true) + '</div>' +
      '<div class="kpi"><span>Total transaksi</span><b>' + A.n + '</b>' + delta(A.dN, true) + '</div></div>';
    // mini report
    const rep = A.reports[reportIdx % A.reports.length];
    h += '<section class="card report" id="mini"><h2>📜 Mini reports <small>ketuk untuk ganti</small></h2><p>' + esc(rep) + '</p></section>';
    // harian
    h += '<section class="card"><h2>Grafik pengeluaran harian</h2>' + Charts.daily(A.daily, '#e4572e') + '</section>';
    // alokasi kategori
    h += '<section class="card"><h2>Alokasi kategori pengeluaran</h2>' + Charts.donut(A.expCat.slice(0, 10), rp, { label: 'Alokasi kategori pengeluaran' }) + '</section>';
    // top sub
    const maxE = A.expSub.length ? A.expSub[0].v : 1;
    h += '<section class="card"><h2>21 pengeluaran tertinggi <small>per sub kategori</small></h2>' + rank(A.expSub.slice(0, 21), maxE, '#e4572e') +
      (A.expSub.length ? '<div class="muted sm">Total transaksi pengeluaran bulan ini: ' + A.nExp + '</div>' : '') + '</section>';
    h += '<section class="card"><h2>Pengeluaran bulan ini vs bulan lalu</h2>' + cmpTable(A.expSubCmp.slice(0, 21)) + '</section>';
    // pemasukan
    h += '<section class="card"><h2>Kategori pemasukan</h2>' + Charts.donut(A.incCat.slice(0, 10), rp, { label: 'Kategori pemasukan' }) + '</section>';
    const maxI = A.incSub.length ? A.incSub[0].v : 1;
    h += '<section class="card"><h2>10 pemasukan tertinggi <small>per sub kategori</small></h2>' + rank(A.incSub.slice(0, 10), maxI, '#0f766e') +
      (A.incSub.length ? '<div class="muted sm">Transaksi pemasukan bulan ini: ' + A.nInc + '</div>' : '') + '</section>';
    h += '<section class="card"><h2>Pemasukan bulan ini vs bulan lalu</h2>' + cmpTable(A.incSubCmp.slice(0, 10)) + '</section>';
    // 50/30/20
    h += '<section class="card"><h2>Budgeting 50/30/20</h2>' + (A.budget ? '' : '<div class="muted sm">Isi target pengeluaran di atas agar rencana 50/30/20 terhitung.</div>');
    DT.BUCKETS.forEach((b) => {
      const x = A.buckets[b], p = Math.round(x.target * 100);
      h += '<div class="bk"><div class="rk-t"><span><i class="dot" style="background:' + BUCKET_COLOR[b] + '"></i>' + p + '% ' + b + '</span><b>' + rp(x.spent) + '</b></div>' +
        Charts.bar(x.spent, x.planRp, BUCKET_COLOR[b], true) +
        '<div class="muted sm">Rencana ' + rp(x.planRp) + ' · realita ' + (A.budget ? Math.round(x.share * 100) + '% dari budget' : '–') + '</div>' +
        (x.subs.length ? '<details><summary>Rincian ' + x.subs.length + ' sub kategori</summary>' + x.subs.map((u) => '<div class="mini-r"><span>' + esc(u.k) + '</span><span>' + rp(u.v) + '</span></div>').join('') + '</details>' : '') + '</div>';
    });
    h += '</section>';
    // 6 bulan
    h += '<section class="card"><h2>Keuangan 6 bulan terakhir</h2>' +
      Charts.grouped(A.six, [{ key: 'inc', name: 'Pemasukan', color: '#0f766e' }, { key: 'exp', name: 'Pengeluaran', color: '#e4572e' }, { key: 'sisa', name: 'Sisa saldo', color: '#4a6fa5' }]) +
      '<div class="tbl-w"><table class="tbl"><thead><tr><th>Bulan</th><th class="r">Masuk</th><th class="r">Keluar</th><th class="r">Sisa</th><th class="r">Trx</th></tr></thead><tbody>' +
      A.six.map((r) => '<tr><td>' + r.label + '</td><td class="r">' + rp(r.inc) + '</td><td class="r">' + rp(r.exp) + '</td><td class="r ' + (r.sisa < 0 ? 'neg' : '') + '">' + rp(r.sisa) + '</td><td class="r">' + r.n + '</td></tr>').join('') +
      '<tr class="avg"><td>Rata-rata</td><td class="r">' + rp(A.sixAvg.inc) + '</td><td class="r">' + rp(A.sixAvg.exp) + '</td><td class="r">' + rp(A.sixAvg.sisa) + '</td><td class="r">' + A.sixAvg.n.toFixed(1) + '</td></tr></tbody></table></div></section>';
    // notifikasi
    h += '<section class="card"><h2>🔔 Notifikasi & anomali</h2><ul class="notes">' + A.notifs.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul></section>';
    h += '<div class="foot-space"></div>';
    $('#view').innerHTML = h;
    bindMonthBar();
    const bi = $('#budget'); bindAmount(bi);
    bi.addEventListener('change', () => { DT.setBudget(s.y, s.m, parseAmt(bi.value)); render(true); });
    $('#mini').onclick = () => { reportIdx++; render(true); };
  }

  /* ---------- TRANSAKSI ---------- */
  function viewTx() {
    const s = DT.S.sel;
    const q = txFilter.q.trim().toLowerCase();
    const list = DT.S.tx.map((t, i) => ({ t, i }))
      .filter(({ t }) => DT.txY(t) === s.y && DT.txM(t) === s.m)
      .filter(({ t }) => !txFilter.type || t.type === txFilter.type)
      .filter(({ t }) => !q || (t.desc + ' ' + t.sub + ' ' + DT.lookup(t).cat).toLowerCase().includes(q))
      .sort((a, b) => b.t.date.localeCompare(a.t.date) || b.i - a.i).map((x) => x.t);
    const inc = list.filter((t) => t.type === 'pemasukan').reduce((a, t) => a + t.amount, 0);
    const exp = list.filter((t) => t.type === 'pengeluaran').reduce((a, t) => a + t.amount, 0);
    let h = monthBar() +
      '<div class="filters"><input id="q" type="search" placeholder="Cari deskripsi / kategori" value="' + esc(txFilter.q) + '">' +
      '<div class="chips">' + [['', 'Semua'], ['pemasukan', 'Pemasukan'], ['pengeluaran', 'Pengeluaran']].map(([v, l]) => '<button class="chip' + (txFilter.type === v ? ' on' : '') + '" data-t="' + v + '">' + l + '</button>').join('') + '</div></div>' +
      '<div class="sum-line"><span class="gd">+' + rp(inc) + '</span><span class="bd">−' + rp(exp) + '</span><b>' + list.length + ' transaksi</b></div>';
    if (!list.length) {
      h += empty(DT.S.tx.length ? 'Tidak ada transaksi pada filter ini.' : 'Belum ada transaksi.<br>Tekan tombol <b>+</b> untuk mencatat.');
    } else {
      let last = '';
      list.forEach((t) => {
        if (t.date !== last) { last = t.date; h += '<div class="day">' + dateLabel(t.date) + '</div>'; }
        const info = DT.lookup(t);
        h += '<button class="tx" data-id="' + t.id + '"><span class="tx-i ' + (t.type === 'pemasukan' ? 'in' : 'out') + '">' + (t.type === 'pemasukan' ? '↓' : '↑') + '</span><span class="tx-m"><b>' + esc(t.desc || t.sub) + '</b><small>' + esc(t.sub) + ' · ' + esc(info.cat) + (info.bucket ? ' · ' + info.bucket : '') + '</small></span><span class="tx-a ' + (t.type === 'pemasukan' ? 'gd' : 'bd') + '">' + (t.type === 'pemasukan' ? '+' : '−') + rp(t.amount) + '</span></button>';
      });
    }
    h += '<div class="foot-space"></div>';
    $('#view').innerHTML = h;
    bindMonthBar();
    $('#q').oninput = (e) => { txFilter.q = e.target.value; const pos = e.target.selectionStart; viewTx(); const el = $('#q'); el.focus(); el.setSelectionRange(pos, pos); };
    $$('.chip').forEach((c) => (c.onclick = () => { txFilter.type = c.dataset.t; viewTx(); }));
    $$('.tx').forEach((b) => (b.onclick = () => txForm(DT.S.tx.find((t) => t.id === b.dataset.id))));
  }

  function subOptions(type, selected) {
    const cats = DT.catNames(type);
    let h = '';
    cats.forEach((c) => {
      const subs = DT.subsOf(type, c);
      if (subs.length) h += '<optgroup label="' + esc(c) + '">' + subs.map((x) => '<option value="' + esc(x.name) + '"' + (x.name === selected ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</optgroup>';
    });
    if (selected && !DT.S.subs.some((x) => x.type === type && x.name === selected)) h = '<option value="' + esc(selected) + '" selected>' + esc(selected) + ' (tidak ada di daftar)</option>' + h;
    return h || '<option value="">(belum ada sub kategori)</option>';
  }

  function txForm(t) {
    const s = DT.S.sel, today = new Date();
    let date = t ? t.date : (today.getFullYear() === s.y && today.getMonth() === s.m ? DT.ymd(today) : s.y + '-' + DT.pad(s.m + 1) + '-01');
    let type = t ? t.type : 'pengeluaran';
    openSheet('<h3>' + (t ? 'Edit transaksi' : 'Catat transaksi') + '</h3>' +
      '<div class="seg" id="f-type"><button data-v="pengeluaran">Pengeluaran</button><button data-v="pemasukan">Pemasukan</button></div>' +
      '<label>Tanggal<input type="date" id="f-date" value="' + date + '"></label>' +
      '<label>Jumlah (Rp)<input id="f-amt" inputmode="numeric" placeholder="0" value="' + (t ? fmtAmt(t.amount) : '') + '"></label>' +
      '<label>Sub kategori<select id="f-sub"></select></label><div class="muted sm" id="f-info"></div>' +
      '<label>Deskripsi<input id="f-desc" type="text" maxlength="120" placeholder="mis. beli bensin motor" value="' + esc(t ? t.desc : '') + '"></label>' +
      '<div class="err" id="f-err"></div>' +
      '<div class="row-btns">' + (t ? '<button class="btn danger-o" id="f-del">' + svgIcon('trash') + ' Hapus</button>' : '') + (t ? '' : '<button class="btn ghost" id="f-more">Simpan & tambah lagi</button>') + '<button class="btn" id="f-save">Simpan</button></div>', (b) => {
        bindAmount($('#f-amt', b));
        const fill = () => {
          $('#f-sub', b).innerHTML = subOptions(type, t && t.type === type ? t.sub : '');
          $$('#f-type button', b).forEach((x) => x.classList.toggle('on', x.dataset.v === type));
          info();
        };
        const info = () => {
          const name = $('#f-sub', b).value;
          const sub = DT.S.subs.find((x) => x.type === type && x.name === name);
          $('#f-info', b).textContent = sub ? 'Kategori: ' + sub.cat + (sub.bucket ? ' · 50/30/20: ' + sub.bucket : '') : '';
        };
        $$('#f-type button', b).forEach((x) => (x.onclick = () => { type = x.dataset.v; fill(); }));
        $('#f-sub', b).onchange = info;
        fill();
        const collect = () => {
          const d = $('#f-date', b).value, amt = parseAmt($('#f-amt', b).value), sub = $('#f-sub', b).value;
          const er = !d ? 'Tanggal wajib diisi' : !(amt > 0) ? 'Jumlah harus lebih dari 0' : !sub ? 'Pilih sub kategori (tambahkan dulu di tab Kategori)' : '';
          $('#f-err', b).textContent = er;
          return er ? null : { date: d, amount: amt, sub, type, desc: $('#f-desc', b).value.trim() };
        };
        const save = (again) => {
          const v = collect(); if (!v) return;
          if (t) DT.updateTx(t.id, v); else DT.addTx(v);
          const [yy, mm] = [+v.date.slice(0, 4), +v.date.slice(5, 7) - 1];
          if (yy !== DT.S.sel.y || mm !== DT.S.sel.m) { DT.S.sel = { y: yy, m: mm }; DT.save(); }
          toast(t ? 'Transaksi diperbarui' : 'Transaksi tersimpan');
          if (again) { render(); $('#f-amt', b).value = ''; $('#f-desc', b).value = ''; $('#f-amt', b).focus(); } else { closeSheet(); render(); }
        };
        $('#f-save', b).onclick = () => save(false);
        if (!t) $('#f-more', b).onclick = () => save(true);
        if (t) $('#f-del', b).onclick = async () => { if (await confirmSheet('Hapus transaksi?', (t.desc || t.sub) + ' · ' + rp(t.amount), 'Hapus')) { DT.delTx(t.id); toast('Transaksi dihapus'); render(); } };
      });
  }

  /* ---------- KATEGORI ---------- */
  function viewCat() {
    let h = '<div class="seg big" id="cat-type"><button data-v="pengeluaran">Pengeluaran</button><button data-v="pemasukan">Pemasukan</button></div>' +
      '<div class="muted sm pad">Ubah daftar sesuai kebutuhanmu. Menghapus kategori atau sub kategori tidak menghapus transaksi lama.</div>';
    DT.catNames(catType).forEach((c, ci) => {
      const subs = DT.subsOf(catType, c);
      h += '<section class="card cat"><div class="cat-h"><h2>' + esc(c) + ' <small>' + subs.length + '</small></h2><div class="cat-a"><button class="icon-b" data-ren="' + ci + '" aria-label="Ubah nama kategori">' + svgIcon('edit') + '</button><button class="icon-b" data-del="' + ci + '" aria-label="Hapus kategori">' + svgIcon('trash') + '</button></div></div>';
      h += subs.length ? subs.map((x) => '<button class="sub" data-sub="' + x.id + '"><span>' + esc(x.name) + '</span>' + (x.bucket ? '<em class="bk-' + x.bucket + '">' + x.bucket + '</em>' : '') + '</button>').join('') : '<div class="muted sm">Belum ada sub kategori</div>';
      h += '<button class="add-sub" data-add="' + ci + '">+ Tambah sub kategori</button></section>';
    });
    h += '<button class="btn wide" id="add-cat">+ Tambah kategori ' + (catType === 'pengeluaran' ? 'pengeluaran' : 'pemasukan') + '</button><div class="foot-space"></div>';
    $('#view').innerHTML = h;
    $$('#cat-type button').forEach((b) => { b.classList.toggle('on', b.dataset.v === catType); b.onclick = () => { catType = b.dataset.v; viewCat(); }; });
    const cats = DT.catNames(catType);
    $$('[data-add]').forEach((b) => (b.onclick = () => subForm(null, cats[+b.dataset.add])));
    $$('[data-sub]').forEach((b) => (b.onclick = () => subForm(DT.S.subs.find((x) => x.id === b.dataset.sub))));
    $$('[data-ren]').forEach((b) => (b.onclick = () => catForm(cats[+b.dataset.ren])));
    $$('[data-del]').forEach((b) => (b.onclick = async () => {
      const name = cats[+b.dataset.del], n = DT.subsOf(catType, name).length;
      if (await confirmSheet('Hapus kategori "' + name + '"?', n ? 'Ikut terhapus ' + n + ' sub kategori di dalamnya. Transaksi lama tetap tersimpan.' : 'Kategori ini kosong.', 'Hapus')) { DT.delCat(catType, name); toast('Kategori dihapus'); render(); }
    }));
    $('#add-cat').onclick = () => catForm(null);
  }

  function catForm(old) {
    openSheet('<h3>' + (old ? 'Ubah nama kategori' : 'Kategori baru') + '</h3><label>Nama kategori<input id="cn" type="text" maxlength="40" value="' + esc(old || '') + '"></label><div class="err" id="ce"></div><div class="row-btns"><button class="btn" id="cs">Simpan</button></div>', (b) => {
      $('#cs', b).onclick = () => {
        const v = $('#cn', b).value;
        const er = old ? DT.renameCat(catType, old, v) : DT.addCat(catType, v);
        if (er) { $('#ce', b).textContent = er; return; }
        closeSheet(); toast('Kategori disimpan'); render();
      };
      $('#cn', b).focus();
    });
  }

  function subForm(sub, presetCat) {
    const cats = DT.catNames(catType);
    let bucket = sub ? sub.bucket : 'Kebutuhan';
    openSheet('<h3>' + (sub ? 'Edit sub kategori' : 'Sub kategori baru') + '</h3>' +
      '<label>Nama<input id="sn" type="text" maxlength="60" value="' + esc(sub ? sub.name : '') + '"></label>' +
      '<label>Kategori<select id="sc">' + cats.map((c) => '<option' + (c === (sub ? sub.cat : presetCat) ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></label>' +
      (catType === 'pengeluaran' ? '<div class="lbl">Masuk golongan 50/30/20</div><div class="seg" id="sb">' + DT.BUCKETS.map((x) => '<button data-v="' + x + '">' + x + '</button>').join('') + '</div>' : '') +
      '<div class="err" id="se"></div>' +
      '<div class="row-btns">' + (sub ? '<button class="btn danger-o" id="sd">' + svgIcon('trash') + ' Hapus</button>' : '') + '<button class="btn" id="ss">Simpan</button></div>', (b) => {
        $$('#sb button', b).forEach((x) => { x.classList.toggle('on', x.dataset.v === bucket); x.onclick = () => { bucket = x.dataset.v; $$('#sb button', b).forEach((y) => y.classList.toggle('on', y === x)); }; });
        $('#ss', b).onclick = () => {
          const er = sub ? DT.updateSub(sub.id, $('#sc', b).value, $('#sn', b).value, bucket) : DT.addSub(catType, $('#sc', b).value, $('#sn', b).value, bucket);
          if (er) { $('#se', b).textContent = er; return; }
          closeSheet(); toast('Sub kategori disimpan'); render();
        };
        if (sub) $('#sd', b).onclick = async () => {
          const n = DT.usedCount(sub.type, sub.name);
          if (await confirmSheet('Hapus "' + sub.name + '"?', n ? 'Dipakai di ' + n + ' transaksi. Transaksi tetap tersimpan, hanya hilang dari daftar pilihan.' : 'Sub kategori ini belum dipakai.', 'Hapus')) { DT.delSub(sub.id); toast('Sub kategori dihapus'); render(); }
        };
        $('#sn', b).focus();
      });
  }

  /* ---------- PENGATURAN & pengingat ---------- */
  const cap = () => (window.Capacitor && window.Capacitor.Plugins) || {};
  const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

  async function applyReminder() {
    const R = DT.S.reminder, LN = cap().LocalNotifications;
    if (!isNative() || !LN) return { ok: false, reason: 'web' };
    try {
      await LN.cancel({ notifications: [{ id: 1001 }] });
      if (!R.on) return { ok: true };
      let p = await LN.checkPermissions();
      if (p.display !== 'granted') p = await LN.requestPermissions();
      if (p.display !== 'granted') return { ok: false, reason: 'denied' };
      await LN.schedule({ notifications: [{ id: 1001, title: 'Duit Tracker', body: R.text || 'Sudah catat transaksi hari ini? 📝', schedule: { on: { hour: R.hour, minute: R.minute }, allowWhileIdle: true } }] });
      return { ok: true };
    } catch (e) { return { ok: false, reason: 'error' }; }
  }

  async function shareFile(name, text, mime) {
    const P = cap();
    if (isNative() && P.Filesystem && P.Share) {
      const r = await P.Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
      await P.Share.share({ title: name, url: r.uri, dialogTitle: 'Simpan atau bagikan file' });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: mime }));
      a.download = name; document.body.appendChild(a); a.click(); a.remove();
    }
  }

  function viewSet() {
    const R = DT.S.reminder, hh = DT.pad(R.hour) + ':' + DT.pad(R.minute);
    $('#view').innerHTML =
      '<section class="card"><h2>🔔 Pengingat harian</h2><p class="muted sm">Notifikasi di HP agar kamu tidak lupa mencatat transaksi.</p>' +
      '<label class="sw"><span>Aktifkan pengingat</span><input type="checkbox" id="r-on"' + (R.on ? ' checked' : '') + '><i></i></label>' +
      '<label>Jam pengingat<input type="time" id="r-time" value="' + hh + '"></label>' +
      '<label>Isi pesan<input type="text" id="r-text" maxlength="80" value="' + esc(R.text) + '"></label>' +
      '<div class="muted sm" id="r-st"></div></section>' +
      '<section class="card"><h2>💾 Cadangan data</h2><p class="muted sm">Semua data tersimpan di HP ini. Buat cadangan sebelum ganti HP atau hapus aplikasi.</p>' +
      '<div class="btns-col"><button class="btn" id="b-json">Cadangkan semua data (JSON)</button><button class="btn ghost" id="b-csv">Ekspor transaksi (CSV)</button>' +
      '<button class="btn ghost" id="b-imp">Impor cadangan (JSON) / transaksi (CSV)</button><input type="file" id="b-file" accept=".json,.csv,text/csv,application/json" hidden></div>' +
      '<p class="muted sm">Format CSV: Tanggal, Deskripsi, Tipe Transaksi, Jumlah, Sub Kategori, Kategori, 50/30/20 — sama dengan kolom di Excel Duit Tracker.</p></section>' +
      '<section class="card"><h2>⚠️ Zona hati-hati</h2><div class="btns-col"><button class="btn danger-o" id="z-cat">Kembalikan kategori ke bawaan</button><button class="btn danger-o" id="z-tx">Hapus semua transaksi</button></div></section>' +
      '<p class="muted sm center">Duit Tracker 1.0 · data tersimpan offline di perangkat</p><div class="foot-space"></div>';

    const upd = async () => {
      R.on = $('#r-on').checked;
      const [h, m] = ($('#r-time').value || '20:00').split(':').map(Number);
      R.hour = h; R.minute = m; R.text = $('#r-text').value.trim() || 'Sudah catat transaksi hari ini? 📝';
      DT.save();
      const r = await applyReminder();
      const st = $('#r-st');
      if (!R.on) st.textContent = 'Pengingat nonaktif.';
      else if (r.ok) st.textContent = '✅ Pengingat aktif setiap hari pukul ' + DT.pad(h) + ':' + DT.pad(m) + '.';
      else if (r.reason === 'denied') st.textContent = '⚠️ Izin notifikasi ditolak. Aktifkan di Pengaturan HP → Aplikasi → Duit Tracker → Notifikasi.';
      else if (r.reason === 'web') st.textContent = 'Pengingat hanya berjalan di aplikasi Android.';
      else st.textContent = '⚠️ Pengingat gagal diatur. Coba lagi.';
    };
    ['r-on', 'r-time', 'r-text'].forEach((id) => $('#' + id).addEventListener('change', upd));
    $('#r-st').textContent = R.on ? (isNative() ? 'Pengingat aktif setiap hari pukul ' + hh + '.' : 'Pengingat hanya berjalan di aplikasi Android.') : 'Pengingat nonaktif.';

    const stamp = () => DT.ymd(new Date());
    $('#b-json').onclick = () => shareFile('duit-tracker-cadangan-' + stamp() + '.json', DT.exportJSON(), 'application/json').catch(() => toast('Gagal membuat cadangan'));
    $('#b-csv').onclick = () => shareFile('duit-tracker-transaksi-' + stamp() + '.csv', DT.exportCSV(), 'text/csv').catch(() => toast('Gagal mengekspor'));
    $('#b-imp').onclick = () => $('#b-file').click();
    $('#b-file').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const text = await f.text();
      try {
        if (/\.json$/i.test(f.name)) {
          if (!(await confirmSheet('Impor cadangan?', 'Semua data saat ini akan diganti dengan isi file cadangan.', 'Ganti data'))) return;
          DT.importJSON(text); toast('Cadangan dipulihkan');
        } else {
          const r = DT.importCSV(text); toast(r.ok + ' transaksi diimpor' + (r.skip ? ', ' + r.skip + ' baris dilewati' : ''));
        }
        render();
      } catch (err) { toast('Gagal impor: ' + err.message); }
      e.target.value = '';
    };
    $('#z-cat').onclick = async () => { if (await confirmSheet('Kembalikan kategori?', 'Daftar kategori dan sub kategori kembali ke bawaan. Transaksi tidak berubah.', 'Kembalikan')) { DT.resetCats(); toast('Kategori dikembalikan'); } };
    $('#z-tx').onclick = async () => { if (await confirmSheet('Hapus semua transaksi?', 'Semua catatan transaksi akan dihapus permanen. Buat cadangan dulu bila perlu.', 'Hapus semua')) { DT.clearTx(); toast('Semua transaksi dihapus'); render(); } };
  }

  /* ---------- router ---------- */
  function render(keepScroll) {
    const sc = $('#view').scrollTop;
    ({ dash: viewDash, tx: viewTx, cat: viewCat, set: viewSet })[tab]();
    $$('.tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $('#fab').style.display = tab === 'dash' || tab === 'tx' ? 'flex' : 'none';
    $('#title').textContent = { dash: 'Dashboard', tx: 'Transaksi', cat: 'Kategori', set: 'Pengaturan' }[tab];
    $('#view').scrollTop = keepScroll ? sc : 0;
  }

  $('.tabbar').innerHTML = [['dash', 'Dashboard'], ['tx', 'Transaksi'], ['cat', 'Kategori'], ['set', 'Pengaturan']]
    .map(([k, l]) => '<button data-tab="' + k + '">' + svgIcon(k) + '<span>' + l + '</span></button>').join('');
  $$('.tabbar button').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; closeSheet(); render(); }));
  $('#fab').innerHTML = svgIcon('plus');
  $('#fab').onclick = () => txForm(null);

  render();
  if (DT.S.reminder.on) applyReminder();
})();
