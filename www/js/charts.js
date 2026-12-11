/* Grafik SVG ringan tanpa library (offline penuh) */
window.Charts = (function () {
  const PALETTE = ['#0f766e', '#e4572e', '#f2a541', '#4a6fa5', '#9a5b9e', '#7ab648', '#d1496b', '#2d9cdb', '#8d6e63', '#607d8b', '#b8a100', '#5e8c61'];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const short = (n) => {
    const a = Math.abs(n);
    if (a >= 1e9) return (n / 1e9).toFixed(a >= 1e10 ? 0 : 1).replace('.0', '') + ' M';
    if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.0', '') + ' jt';
    if (a >= 1e3) return (n / 1e3).toFixed(0) + ' rb';
    return String(Math.round(n));
  };
  const niceMax = (v) => {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  };

  /* donut + legenda. items: [{k, v}] */
  function donut(items, rp, opts) {
    opts = opts || {};
    const total = items.reduce((a, x) => a + x.v, 0);
    if (!total) return '<div class="empty small">Belum ada data</div>';
    const R = 52, C = 2 * Math.PI * R;
    let off = 0, segs = '';
    items.forEach((x, i) => {
      const len = (x.v / total) * C;
      segs += '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="' + PALETTE[i % PALETTE.length] + '" stroke-width="22" stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 70 70)"/>';
      off += len;
    });
    const svg = '<svg viewBox="0 0 140 140" class="donut" role="img" aria-label="' + esc(opts.label || 'Diagram donat') + '">' + segs +
      '<text x="70" y="66" text-anchor="middle" class="d-cap">Total</text><text x="70" y="82" text-anchor="middle" class="d-val">' + short(total) + '</text></svg>';
    const legend = '<ul class="legend">' + items.map((x, i) =>
      '<li><i style="background:' + PALETTE[i % PALETTE.length] + '"></i><span class="lg-n">' + esc(x.k) + '</span><span class="lg-v">' + rp(x.v) + ' · ' + Math.round((x.v / total) * 100) + '%</span></li>').join('') + '</ul>';
    return '<div class="donut-wrap">' + svg + legend + '</div>';
  }

  /* batang harian: values per hari */
  function daily(values, color) {
    const W = 340, H = 150, L = 34, B = 20, T = 8, n = values.length;
    const max = niceMax(Math.max.apply(null, values.concat([0])));
    if (!values.some((v) => v > 0)) return '<div class="empty small">Belum ada pengeluaran bulan ini</div>';
    const bw = (W - L) / n;
    let g = '';
    for (let i = 0; i <= 2; i++) {
      const v = (max / 2) * i, y = H - B - ((H - B - T) * v) / max;
      g += '<line x1="' + L + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (L - 4) + '" y="' + (y + 3) + '" text-anchor="end" class="ax">' + short(v) + '</text>';
    }
    let bars = '', xl = '';
    values.forEach((v, i) => {
      const h = ((H - B - T) * v) / max, x = L + i * bw;
      if (v > 0) bars += '<rect x="' + (x + 1).toFixed(1) + '" y="' + (H - B - h).toFixed(1) + '" width="' + Math.max(bw - 2, 1).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' + color + '"><title>Tgl ' + (i + 1) + ': ' + Math.round(v).toLocaleString('id-ID') + '</title></rect>';
      if ((i + 1) % 5 === 0 || i === 0) xl += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="ax">' + (i + 1) + '</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" role="img" aria-label="Pengeluaran harian">' + g + bars + xl + '</svg>';
  }

  /* batang berkelompok: rows [{label, a, b, c}] */
  function grouped(rows, series) {
    const W = 340, H = 170, L = 34, B = 22, T = 8;
    const max = niceMax(Math.max.apply(null, rows.flatMap((r) => series.map((s) => Math.max(r[s.key], 0))).concat([0])));
    if (rows.every((r) => series.every((s) => !r[s.key]))) return '<div class="empty small">Belum ada data 6 bulan terakhir</div>';
    const gw = (W - L) / rows.length, bw = (gw - 10) / series.length;
    let g = '';
    for (let i = 0; i <= 2; i++) {
      const v = (max / 2) * i, y = H - B - ((H - B - T) * v) / max;
      g += '<line x1="' + L + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (L - 4) + '" y="' + (y + 3) + '" text-anchor="end" class="ax">' + short(v) + '</text>';
    }
    let bars = '';
    rows.forEach((r, i) => {
      series.forEach((s, j) => {
        const v = Math.max(r[s.key], 0), h = ((H - B - T) * v) / max;
        bars += '<rect x="' + (L + i * gw + 5 + j * bw).toFixed(1) + '" y="' + (H - B - h).toFixed(1) + '" width="' + Math.max(bw - 1.5, 1).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' + s.color + '"><title>' + esc(s.name) + ' ' + esc(r.label) + ': ' + Math.round(r[s.key]).toLocaleString('id-ID') + '</title></rect>';
      });
      bars += '<text x="' + (L + i * gw + gw / 2).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle" class="ax">' + esc(r.label) + '</text>';
    });
    const key = '<div class="keys">' + series.map((s) => '<span><i style="background:' + s.color + '"></i>' + esc(s.name) + '</span>').join('') + '</div>';
    return key + '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" role="img" aria-label="Keuangan 6 bulan terakhir">' + g + bars + '</svg>';
  }

  /* bar progres horizontal; value & limit dalam satuan sama */
  function bar(value, limit, color, warnOver) {
    const p = limit > 0 ? (value / limit) * 100 : 0;
    const over = warnOver && p > 100;
    return '<div class="bar"><div class="bar-f' + (over ? ' over' : '') + '" style="width:' + Math.min(p, 100).toFixed(1) + '%;' + (over ? '' : 'background:' + color) + '"></div></div>';
  }

  return { PALETTE, donut, daily, grouped, bar, short, esc };
})();
