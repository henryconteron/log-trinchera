/*
 * Resuelve la secuencia de una trinchera para ver cuánto pesa lo que se supone de cada sismo.
 * No reemplaza a OxCal: usa las edades calibradas como normales (rango 2σ) y no la curva.
 * Previas de Bronk Ramsey (2001, 2009): muestras repartidas por igual entre límites, límite cero (rampa) y factor
 * de tramo total. Muestreo de Metropolis, un parámetro a la vez, varias cadenas y semilla fija: se repite igual.
 * Corre en segundo plano (Worker) o desde Node.
 */
(function (root, fabrica) {
  if (typeof module !== "undefined" && module.exports) module.exports = fabrica();
  else root.Secuencia = fabrica();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var MIN = -49950, MAX = 70; // años con signo: −AP. Los mismos topes que tests/python/secuencia_oxcal.py.

  /* piezas: de la más antigua a la más joven, cada una con
       { k: "limite" | "cero" | "fecha", n: nombre } o { k: "grupo", m: [{ media, sigma } | { min, max }] } en años AP.
     Devuelve { nombre: { media, p5, p50, p95 } } en años AP para límites y fechas. */
  function resolver(piezas, op) {
    op = op || {};
    var cadenas = op.cadenas || 40, vueltas = op.vueltas || 4000, quema = op.quema || 1500, s = op.semilla || 7;
    function azar() { s = (s * 1664525 + 1013904223) % 4294967296; return (s + 0.5) / 4294967296; }
    function normal() { return Math.sqrt(-2 * Math.log(azar())) * Math.cos(2 * Math.PI * azar()); }
    var P = [], pos = [];
    piezas.forEach(function (z, p) {
      pos[p] = [];
      (z.k === "grupo" ? z.m : [z]).forEach(function (q) {
        pos[p].push(P.length);
        P.push(z.k === "grupo" ? { p: p, k: "muestra", mu: q.media !== undefined ? -q.media : null, s: q.sigma, lo: q.min !== undefined ? -q.max : null, hi: q.min !== undefined ? -q.min : null } : { p: p, k: z.k, n: z.n, mu: null, lo: null });
      });
    });
    var N = P.length, lim = [], grupos = [], de = P.map(function () { return []; });
    P.forEach(function (e, i) { if (e.k === "limite" || e.k === "cero") lim.push(i); });
    for (var q = 0; q + 1 < lim.length; q++) {
      var g = { a: lim[q], b: lim[q + 1], m: [], cero: P[lim[q]].k === "cero" };
      P.forEach(function (e, i) { if (e.p > P[g.a].p && e.p < P[g.b].p) g.m.push(i); });
      g.m.concat([g.a, g.b]).forEach(function (i) { de[i].push(grupos.length); });
      grupos.push(g);
    }
    var pri = lim[0], ult = lim[lim.length - 1];
    function veros(i, x) {
      var e = P[i];
      if (e.mu !== null) { var d = (x - e.mu) / e.s; return -0.5 * d * d; }
      return e.lo === null ? 0 : x >= e.lo && x <= e.hi ? 0 : -Infinity;
    }
    function previa(g, X) {
      var A = X[g.a], L = X[g.b] - A, r = 0;
      if (!(L > 0)) return -Infinity;
      if (!g.m.length) return 0;
      if (!g.cero) return -g.m.length * Math.log(L);
      g.m.forEach(function (i) { r += Math.log(Math.max(2 * (X[i] - A), 1e-300)); });
      return r - 2 * g.m.length * Math.log(L);
    }
    function total(i, X) {
      var r = veros(i, X[i]);
      for (var k = 0; k < de[i].length; k++) r += previa(grupos[de[i][k]], X);
      if (i === pri || i === ult) r -= (lim.length - 2) * Math.log(Math.max(X[ult] - X[pri], 1e-9));
      return r;
    }
    // Comienzo ordenado: el centro de cada grupo, interpolado donde no hay muestras.
    var y = pos.map(function (l) { var c = l.map(function (i) { return P[i].mu !== null ? P[i].mu : P[i].lo !== null ? (P[i].lo + P[i].hi) / 2 : null; }).filter(function (v) { return v !== null; }); return c.length ? c.reduce(function (a, b) { return a + b; }, 0) / c.length : null; });
    var con = []; y.forEach(function (v, p) { if (v !== null) con.push(p); });
    if (!con.length) return null;
    y = y.map(function (v, p) {
      if (v !== null) return v;
      var a = con.filter(function (c) { return c < p; }).pop(), b = con.filter(function (c) { return c > p; })[0];
      return a === undefined ? y[b] - 300 * (b - p) : b === undefined ? y[a] + 300 * (p - a) : y[a] + (y[b] - y[a]) * (p - a) / (b - a);
    });
    for (var p = 1; p < y.length; p++) y[p] = Math.max(y[p], y[p - 1] + 1);
    var corr = Math.max(0, y[y.length - 1] - (MAX - 5)); if (corr) for (p = y.length - 1; p >= 0; p--) y[p] = Math.min(y[p], p === y.length - 1 ? MAX - 5 : y[p + 1] - 1);
    var paso = P.map(function () { return 200; }), guard = P.map(function () { return []; });
    for (var c = 0; c < cadenas; c++) {
      var X = P.map(function (e) { return y[e.p]; }), ac = P.map(function () { return 0; });
      for (var t = 0; t < vueltas; t++) {
        for (var i = 0; i < N; i++) {
          var e = P[i], lo = MIN, hi = MAX, k;
          if (e.p > 0) { lo = -Infinity; for (k = 0; k < pos[e.p - 1].length; k++) lo = Math.max(lo, X[pos[e.p - 1][k]]); }
          if (e.p < pos.length - 1) { hi = Infinity; for (k = 0; k < pos[e.p + 1].length; k++) hi = Math.min(hi, X[pos[e.p + 1][k]]); }
          var x0 = X[i], x1 = x0 + paso[i] * (azar() < 0.2 ? 8 : 1) * normal();
          if (x1 <= lo || x1 >= hi) continue;
          var v0 = total(i, X); X[i] = x1; var v1 = total(i, X);
          if (Math.log(azar()) < v1 - v0) ac[i]++; else X[i] = x0;
        }
        if (t < quema && t % 50 === 49) for (i = 0; i < N; i++) { var r = ac[i] / 50; paso[i] = Math.min(8000, Math.max(2, paso[i] * (r > 0.45 ? 1.5 : r < 0.2 ? 0.6 : 1))); ac[i] = 0; }
        if (t >= quema && t % 5 === 0) for (i = 0; i < N; i++) if (P[i].n) guard[i].push(-X[i]);
      }
      if (op.alAvanzar) op.alAvanzar((c + 1) / cadenas);
    }
    var sal = {};
    P.forEach(function (e, i) {
      if (!e.n) return;
      var v = guard[i].sort(function (a, b) { return a - b; }), cu = function (f) { return v[Math.min(v.length - 1, Math.floor(f * v.length))]; };
      sal[e.n] = { media: v.reduce(function (a, b) { return a + b; }, 0) / v.length, p5: cu(0.05), p50: cu(0.5), p95: cu(0.95) };
    });
    return sal;
  }

  if (typeof WorkerGlobalScope !== "undefined" && typeof self !== "undefined" && self instanceof WorkerGlobalScope) {
    self.onmessage = function (ev) {
      try { self.postMessage({ res: ev.data.modelos.map(function (m) { return resolver(m, ev.data.op); }) }); }
      catch (e) { self.postMessage({ error: String(e.message || e) }); }
    };
  }
  return { resolver: resolver };
});
