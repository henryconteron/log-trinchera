/*
 * El inicio y las fichas. Cada ficha pregunta una sola cosa y escribe en el mismo proyecto que el dibujo
 * y las secciones completas, así que da igual por dónde se entre.
 */
(function () {
  "use strict";
  var L = window.Log, D = window.Dibujo, T = window.Trinchera, I = window.Informe, esc = T.esc, m2 = I.m2, miles = I.miles, plural = I.plural;
  function $(id) { return document.getElementById(id); }
  var TINTA = "#1c1a3a", elegida = { muestra: "", evento: "" };
  function muestras() { return T.p().elementos.filter(function (e) { return e.tipo === "muestra"; }); }
  function conEdad(m) { return !L.edadMuestra(m, T.p().anioMuestreo).error; }
  function chip(attr, valor, texto, activa, extra) { return "<button type='button' " + attr + "='" + esc(valor) + "' aria-pressed='" + (activa ? "true" : "false") + "'" + (extra || "") + ">" + texto + "</button>"; }
  function punto(u) { return "<i class='pinta' style='background:" + u.color + "'></i>"; }
  function entrada(o, c, tipo, valor, et, u, extra) {
    return "<label class='f-campo'>" + et + "<span class='f-num'><input data-o='" + o + "' data-c='" + c + "' data-t='" + tipo + "' inputmode='decimal' autocomplete='off' value='" + esc(valor == null ? "" : valor) + "'" + (extra || "") + ">" + (u ? "<span class='f-u'>" + u + "</span>" : "") + "</span></label>";
  }
  function chipsCapas(marcada) { return "<div class='f-chips capas' role='group' aria-label='Capas'>" + T.p().unidades.map(function (u) { return chip("data-elegir-capa", u.id, punto(u) + esc(u.codigo), u.id === marcada, u.nombre ? " title='" + esc(u.nombre) + "'" : ""); }).join("") + "</div>"; }
  function sinCapas(t) { return "<div class='f-falta'><p>" + t + "</p><button type='button' class='boton oscuro' data-paso='capas'>Poner las capas</button></div>"; }

  var MATERIALES = ["suelo", "limo", "arena", "grava", "arcilla", "coluvion", "organico", "tefra", "roca", "relleno", "otra"];
  var CORTO = { suelo: "Suelo", organico: "Turba", tefra: "Ceniza", roca: "Roca", relleno: "Relleno" };

  // ---------------------------------------------------------------- dibujos de las tarjetas
  function arte(d) { return "<svg viewBox='0 0 380 170' preserveAspectRatio='xMidYMax slice' aria-hidden='true'>" + d + "</svg>"; }
  var ARTE = {
    dibujo: "<path d='M0 96H380V170H0Z' fill='#7a5236'/><path d='M0 74C60 66 120 80 190 72S320 80 380 70V104H0Z' fill='#5fae3a'/><path d='M0 104H176L188 128H0Z' fill='#e0b06c'/><path d='M200 128 212 152H380V122H198Z' fill='#e0b06c'/><path d='M172 74 218 170' stroke='" + TINTA + "' stroke-width='7' stroke-linecap='round'/><g stroke='#fff' stroke-width='2.5' opacity='.85'><path d='M44 60V170M120 60V170M268 60V170M340 60V170M0 116H380M0 146H380'/></g><path d='M300 20 246 88 236 112 258 100 318 36Z' fill='#ffd84d' stroke='" + TINTA + "' stroke-width='5' stroke-linejoin='round'/>",
    capas: "<path d='M0 62C70 50 130 74 200 62S330 52 380 64V170H0Z' fill='#6b4a35'/><path d='M0 88C80 78 130 98 210 88S330 80 380 90V170H0Z' fill='#e9d59a'/><path d='M0 114C70 106 140 122 210 114S320 108 380 116V170H0Z' fill='#c98a4b'/><path d='M0 142C80 134 140 150 220 142S330 136 380 144V170H0Z' fill='#7d472b'/><g fill='#7d472b' opacity='.55'><circle cx='60' cy='100' r='3'/><circle cx='130' cy='106' r='3'/><circle cx='246' cy='98' r='3'/><circle cx='320' cy='104' r='3'/></g>",
    muestras: "<path d='M0 104C80 96 150 112 230 104S330 98 380 106V170H0Z' fill='#d9688f'/><path d='M0 138C80 130 150 146 230 138S330 132 380 140V170H0Z' fill='#b84a72'/><path d='M150 128V34' stroke='" + TINTA + "' stroke-width='6' stroke-linecap='round'/><path d='M150 36H232L214 57 232 78H150Z' fill='#fff'/><path d='M168 52H200M168 64H190' stroke='" + TINTA + "' stroke-width='5' stroke-linecap='round'/><path d='M282 122 304 112 318 128 306 146 284 142Z' fill='" + TINTA + "'/>",
    sismos: "<path d='M0 74H172L160 100H0Z' fill='#ffc2a8'/><path d='M0 100H184L196 134H0Z' fill='#e2583b'/><path d='M0 134H200L212 170H0Z' fill='#a93a24'/><path d='M166 74H380V110H180Z' fill='#ffc2a8'/><path d='M186 110H380V144H200Z' fill='#e2583b'/><path d='M204 144H380V170H212Z' fill='#a93a24'/><path d='M166 74 212 170' stroke='" + TINTA + "' stroke-width='8' stroke-linecap='round'/><path d='M20 40H92L106 18 122 60 138 30 148 40H212L224 26 236 40H360' fill='none' stroke='" + TINTA + "' stroke-width='5' stroke-linejoin='round' stroke-linecap='round'/>",
    desplazamiento: "<path d='M0 56H178L196 100H0Z' fill='#8fb01f'/><path d='M0 100H196L224 170H0Z' fill='#5f7a10'/><path d='M196 98H380V142H214Z' fill='#8fb01f'/><path d='M214 142H380V170H224Z' fill='#5f7a10'/><path d='M178 56 224 170' stroke='" + TINTA + "' stroke-width='8' stroke-linecap='round'/><path d='M300 56V96M286 68 300 54 314 68M286 84 300 98 314 84' fill='none' stroke='" + TINTA + "' stroke-width='6' stroke-linecap='round' stroke-linejoin='round'/><path d='M190 56H330' stroke='" + TINTA + "' stroke-width='4' stroke-dasharray='3 9' stroke-linecap='round'/>"
  };

  // ---------------------------------------------------------------- fichas
  var F = {
    dibujo: {
      nombre: "El dibujo", da: "Dibuja la pared con el dedo, a escala",
      estado: function () { var n = L.ubicados(T.p()).length; return { hay: n > 0, texto: plural(n, "elemento dibujado", "elementos dibujados") }; }
    },
    capas: {
      nombre: "Las capas", da: "Te da el orden de los depósitos", panel: "unidades", sigue: "Siguiente: las muestras",
      estado: function () { var n = T.p().unidades.length; return { hay: n > 0, texto: plural(n, "capa en orden", "capas en orden") }; },
      datos: function (p) {
        return "<h2 tabindex='-1'>¿Qué capas ves, de arriba hacia abajo?</h2>" +
          (p.unidades.length ? "<ol class='f-lista'>" + p.unidades.map(function (u, i) {
            return "<li>" + punto(u) + "<b>" + esc(u.codigo) + "</b><input data-o='u:" + u.id + "' data-c='nombre' data-t='txt' value='" + esc(u.nombre) + "' placeholder='" + esc(L.buscar(L.LITOLOGIAS, u.litologia).nombre) + "' aria-label='Nombre de " + esc(u.codigo) + "' autocomplete='off'>" +
              "<button type='button' data-sube='" + u.id + "' aria-label='Subir " + esc(u.codigo) + "'" + (i ? "" : " disabled") + "><svg viewBox='0 0 24 24'><path d='M6 15l6-6 6 6'/></svg></button><button type='button' data-quita-capa='" + u.id + "' aria-label='Quitar " + esc(u.codigo) + "'><svg viewBox='0 0 24 24'><path d='M7 7l10 10M17 7L7 17'/></svg></button></li>";
          }).join("") + "</ol>" : "") +
          "<p class='f-et'>" + (p.unidades.length ? "Toca la siguiente, más abajo:" : "Empieza por la de encima:") + "</p><div class='f-chips'>" + MATERIALES.map(function (id) { var l = L.buscar(L.LITOLOGIAS, id); return "<button type='button' data-material='" + l.id + "'>" + punto(l) + (CORTO[l.id] || l.nombre) + "</button>"; }).join("") + "</div>";
      },
      resultado: function (p) {
        var n = p.unidades.length;
        if (!n) return { tit: "Tu trinchera", vacio: "Aún sin capas", nota: "Aquí se arma el corte con lo que vayas poniendo." };
        return { tit: "Tu trinchera tiene", valor: n, u: n === 1 ? "capa" : "capas", nota: n > 1 ? "De " + p.unidades[0].codigo + ", la más joven, a " + p.unidades[n - 1].codigo + ", la más vieja. Ese orden decide qué muestras van antes y después de cada sismo." : "Es la más joven. Lo que añadas quedará debajo." };
      }
    },
    muestras: {
      nombre: "Las muestras", da: "Te da la edad de cada capa", panel: "muestras", sigue: "Siguiente: los sismos",
      estado: function () { var l = muestras(), n = l.filter(conEdad).length; return { hay: n > 0, parcial: l.length > 0 && !n, texto: n ? (n === l.length ? plural(n, "muestra con edad", "muestras con edad") : n + " de " + l.length + " con edad") : "Falta la edad" }; },
      datos: function (p) {
        var l = muestras(), m = actual("muestra", l), o = m && "l:" + m.id;
        return "<h2 tabindex='-1'>¿Qué muestra dataste y de qué capa salió?</h2>" + pestanas("muestra", l, m, function (z) { return z.codigo; }, "Muestra") + (!m ? "" :
          (p.unidades.length ? "<p class='f-et'>Capa de " + esc(m.codigo) + ". También puedes tocarla en el corte.</p>" + chipsCapas(m.unidad) : sinCapas("Sin capas, la edad se guarda igual, pero no acota ningún sismo.")) +
          "<div class='f-chips' role='group' aria-label='Método'>" + [["14C", "Radiocarbono"], ["OSL", "Luminiscencia"], ["otro", "Otro"]].map(function (z) { return chip("data-metodo", z[0], z[1], m.metodo === z[0]); }).join("") + "</div>" +
          (m.metodo === "OSL" ? "<div class='f-dos'>" + entrada(o, "edad", "anios", m.edad, "Edad de laboratorio", "años") + entrada(o, "sigma", "anios", m.sigma, "± 1σ", "años") + "</div>" :
            "<div class='f-dos'>" + entrada(o, "calMin", "anios", m.calMin, m.metodo === "14C" ? "Calibrada 2σ, desde" : "Desde", "") + entrada(o, "calMax", "anios", m.calMax, "hasta", "años AP") + "</div>"));
      },
      corte: function () { var m = actual("muestra", muestras()); return { marcada: m && m.unidad, muestra: m && m.id }; },
      resultado: function (p) {
        var m = actual("muestra", muestras());
        if (!m) return { tit: "La edad de la capa", vacio: "Sin muestras", nota: "AP significa años antes de 1950." };
        var e = L.edadMuestra(m, p.anioMuestreo), u = T.unidad(m.unidad);
        if (e.error) return { tit: esc(m.codigo), vacio: "Falta la edad", nota: m.metodo === "14C" ? "Escribe el rango calibrado a 2σ que te dio el laboratorio, OxCal o CALIB. La edad sin calibrar no sirve para acotar." : m.metodo === "OSL" ? "Escribe la edad y su error. Se pasa a años AP con " + p.anioMuestreo + " como año de muestreo." : "Escribe el rango, por ejemplo el de una ceniza conocida." };
        return { tit: esc(m.codigo) + (u ? ", en " + esc(u.codigo) + ", tiene" : " tiene"), valor: miles(e.min) + " a " + miles(e.max), u: "años AP", nota: (m.metodo === "OSL" ? "Rango de 2σ, contado desde 1950 y no desde el muestreo." : "Años antes de 1950.") + (m.excluir ? " Está excluida de los cálculos." : ""), aviso: u ? "" : p.unidades.length ? "Elige de qué capa salió." : "" };
      }
    },
    sismos: {
      nombre: "Los sismos", da: "Te da cuándo rompió la falla", panel: "eventos", sigue: "Siguiente: el desplazamiento",
      estado: function () {
        var p = T.p(), l = L.eventosOrdenados(p), x = l.map(function (e) { var r = L.edadEvento(p, e); return r.inconsistente ? null : I.edadTexto(r); }), con = x.filter(Boolean)[0], i = x.indexOf(con);
        return { hay: l.some(function (e) { return e.unidadInferior || e.edadManual; }), parcial: l.length > 0, texto: con ? "E" + (i + 1) + ", " + con.valor + " " + con.u : l.length ? plural(l.length, "sismo", "sismos") + " sin edad" : "" };
      },
      datos: function (p) {
        var l = L.eventosOrdenados(p), e = actual("evento", l), cod = L.codigosEventos(p), v = e && e.evidencias[0];
        return "<h2 tabindex='-1'>¿Hasta qué capa rompió la falla?</h2>" + pestanas("evento", l, e, function (z) { return cod[z.id]; }, "Sismo") + (!e ? "" :
          (p.unidades.length ? "<p class='f-et'>Toca la capa más joven que quedó cortada o doblada, aquí o en el corte.</p>" + chipsCapas(e.unidadInferior) : sinCapas("Para saber qué rompió hacen falta las capas.")) +
          (e.evidencias.length < 2 ? "<label class='f-campo'>¿Qué lo muestra?<select data-evidencia><option value=''>Elegir la evidencia</option>" + L.EVIDENCIAS.map(function (z) { return "<option value='" + z.id + "'" + (v && v.tipo === z.id ? " selected" : "") + ">" + (z.calidad == null ? "" : z.calidad + " de 5. ") + esc(z.nombre) + "</option>"; }).join("") + "</select></label>" : "<p class='f-et'>" + e.evidencias.length + " evidencias anotadas. Se editan en Más detalle.</p>") +
          "<label class='f-campo'>¿Ya tienes su edad? <small>Si no, sale de las muestras</small><input class='f-texto' data-o='e:" + e.id + "' data-c='edadManual' data-t='txt' value='" + esc(e.edadManual) + "' placeholder='1280 ± 40, 1797 d.C. o 0,8 ka' autocomplete='off'></label>");
      },
      corte: function (p) { var e = actual("evento", L.eventosOrdenados(p)); return { marcada: e && e.unidadInferior }; },
      resultado: function (p) {
        var l = L.eventosOrdenados(p), e = actual("evento", l), cod = L.codigosEventos(p);
        if (!e) return { tit: "Cuándo rompió", vacio: "Sin sismos", nota: "El sismo ocurrió después de la última capa que rompió y antes de la primera que quedó intacta." };
        var r = L.edadEvento(p, e), t = I.edadTexto(r), c = cod[e.id];
        if (r.inconsistente) return { tit: c, vacio: "No cuadra", aviso: "Las muestras de encima son más viejas que las de abajo. Revisa la capa de cada una o excluye la dudosa." };
        if (!t) return { tit: c, vacio: "Sin edad todavía", nota: !e.unidadInferior && p.unidades.length ? "Primero toca hasta qué capa rompió." : p.unidades.length ? "Hace falta una muestra con edad en alguna capa." : "Escribe la edad, o pon las capas y las muestras." };
        var li = I.limites(r), malEscrita = e.edadManual && r.fuente !== "manual";
        return { tit: c + " ocurrió hace", valor: t.valor, u: t.u, aviso: malEscrita ? "No pude leer la edad que escribiste, así que usé las muestras. Vale 1200-1350, 1280 ± 40, 1797 d.C., 300 a.C. o 0,8 ka. Los miles van sin punto." : "",
          nota: r.fuente === "manual" ? "Es la edad que escribiste." : li.abajo && li.arriba ? li.abajo + " ya estaba enterrada cuando rompió, y " + li.arriba + " quedó encima después." : li.abajo ? li.abajo + " ya estaba cuando rompió. Para el otro límite falta una muestra de una capa de encima." : li.arriba + " quedó encima después. Para el otro límite falta una muestra de la capa que rompió o de abajo." };
      }
    },
    desplazamiento: {
      nombre: "El desplazamiento", da: "Te da cuánto se movió en cada sismo", panel: "desplazamiento", sigue: "Ver el informe",
      estado: function () {
        var p = T.p(), l = L.desplazamientoPorEvento(p).eventos.filter(function (d) { return d.vertical != null; }), s = p.elementos.some(function (e) { return e.tipo === "separacion"; });
        return { hay: l.length > 0, parcial: s, texto: l.length ? l.slice(0, 2).map(function (d) { return d.codigo + " " + m2(d.vertical) + " m"; }).join(", ") : "Falta otra medida" };
      },
      datos: function (p) {
        var c = p.unidades.map(function (u) { return { u: u, n: L.eventosQueAfectan(p, u.id) }; }).filter(function (z) { return z.n > 0; }), cod = L.codigosEventos(p);
        var h = "<h2 tabindex='-1'>¿Cuánto se separó cada capa?</h2>";
        if (!c.length) return h + "<div class='f-falta'><p>" + (p.unidades.length ? "Primero toca hasta qué capa rompió la falla." : "Primero hacen falta las capas y hasta dónde rompió la falla.") + "</p><button type='button' class='boton oscuro' data-paso='" + (p.unidades.length ? "sismos" : "capas") + "'>" + (p.unidades.length ? "Ir a los sismos" : "Poner las capas") + "</button></div>";
        return h + "<p class='f-et'>Mide en vertical el mismo nivel a los dos lados de la falla. Basta una capa por sismo.</p><ul class='f-medidas'>" + c.map(function (z) {
          var s = separaciones(z.u.id), v = s.length ? s.reduce(function (a, x) { return a + L.separacion(x).vertical; }, 0) / s.length : "", uno = s.length === 1 && s[0].sinUbicar, libre = !s.length || uno;
          return "<li>" + punto(z.u) + "<b>" + esc(z.u.codigo) + "<small>" + (z.n === 1 ? "La movió " + codigosDe(p, z.n, cod) : "La movieron " + codigosDe(p, z.n, cod)) + "</small></b>" +
            (libre ? "<span class='f-num'><input data-sep-capa='" + z.u.id + "' inputmode='decimal' autocomplete='off' value='" + (v === "" ? "" : L.metros(v)) + "' aria-label='Separación vertical de " + esc(z.u.codigo) + " en metros'><span class='f-u'>m</span></span><span class='f-num menor'><span class='f-u'>±</span><input data-sig-capa='" + z.u.id + "' inputmode='decimal' autocomplete='off' value='" + (uno && s[0].sigma ? s[0].sigma : "") + "' aria-label='Error de " + esc(z.u.codigo) + " en metros'></span>" :
              "<span class='f-hecho'>" + m2(v) + " m<small>" + (s.length > 1 ? "media de " + s.length : "del dibujo") + "</small></span>") + "</li>";
        }).join("") + "</ul><div class='f-chips' role='group' aria-label='Tipo de falla'>" + [["N", "Normal"], ["R", "Inversa"], ["SS", "De rumbo"]].map(function (z) { return chip("data-tipo", z[0], z[1], p.tipoFalla === z[0]); }).join("") + "</div>" +
          (p.tipoFalla === "SS" ? "" : "<div class='f-dos una'>" + entrada("p", "buzamiento", "num", p.buzamiento, "Buzamiento de la falla", "°") + "</div>");
      },
      resultado: function (p) {
        var r = L.desplazamientoPorEvento(p), l = r.eventos.filter(function (d) { return d.vertical != null; }), neg = l.filter(function (d) { return d.aviso; })[0];
        if (!l.length) return { tit: "Salto en cada sismo", vacio: "Sin medidas", nota: r.eventos.length > 1 && Object.keys(r.acumuladas).length > 1 ? "Falta otra capa: el salto de cada sismo es la diferencia entre capas de distinta edad." : "Con una capa por sismo sale cuánto saltó en cada uno." };
        return { tit: l.length > 1 ? "Saltó en vertical" : l[0].codigo + " saltó en vertical", filas: l.length > 1 ? l.map(function (d) { return [d.codigo, m2(d.vertical), d.evento]; }) : null, valor: m2(l[0].vertical), u: "m",
          nota: l.some(function (d) { return d.neto != null; }) ? "A lo largo de la falla: " + l.map(function (d) { return (l.length > 1 ? d.codigo + " " : "") + m2(d.neto) + " m"; }).join(", ") + "." : p.tipoFalla === "SS" ? "" : "Con el buzamiento sale también el movimiento a lo largo de la falla.",
          aviso: neg ? neg.codigo + " sale negativo: una capa vieja no puede haberse separado menos que una joven." : p.tipoFalla === "SS" ? "En una falla de rumbo la separación vertical no mide el desplazamiento." : "" };
      }
    }
  };
  var ORDEN = ["dibujo", "capas", "muestras", "sismos", "desplazamiento"];
  function separaciones(u) { return T.p().elementos.filter(function (e) { return e.tipo === "separacion" && !e.pendiente && e.unidad === u; }); }
  function codigosDe(p, n, cod) { return I.unir(L.eventosOrdenados(p).slice(0, n).map(function (e) { return cod[e.id]; })); }

  // Muestra o sismo abierto en la ficha; si se borró, el último de la lista.
  function actual(que, lista) { var x = lista.filter(function (z) { return z.id === elegida[que]; })[0] || lista[lista.length - 1] || null; elegida[que] = x ? x.id : ""; return x; }
  function pestanas(que, lista, sel, nombre, uno) {
    return "<div class='f-tabs' role='group' aria-label='" + uno + "s'>" + lista.map(function (z) { return chip("data-abre-" + que, z.id, esc(nombre(z)), sel && z.id === sel.id); }).join("") +
      "<button type='button' class='mas' data-nuevo='" + que + "'>" + (lista.length ? "Otr" + (que === "muestra" ? "a" : "o") : "Añadir " + (que === "muestra" ? "una muestra" : "un sismo")) + "</button>" +
      (sel ? "<button type='button' class='quita' data-borra='" + que + "'>Quitar " + esc(nombre(sel)) + "</button>" : "") + "</div>";
  }

  // ---------------------------------------------------------------- ficha abierta
  var abierta = null, v = $("vista-ficha");
  function abrir(k, sinPaso) {
    if (k === "dibujo") return T.abrirPanel("");
    abierta = k; T.vista("ficha", "ficha-" + k, sinPaso); armar();
    if (!sinPaso) { var h = v.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
  }
  function armar() {
    var x = F[abierta];
    v.innerHTML = "<nav class='f-ruta' aria-label='Fichas'>" + ORDEN.map(function (o) { return "<button type='button' data-paso='" + o + "' style='--tono:" + I.COLOR[o] + "'" + (o === abierta ? " aria-current='step'" : "") + " title='" + F[o].nombre + "'></button>"; }).join("") + "</nav>" +
      "<div class='f-caja' style='--tono:" + I.COLOR[abierta] + "'><div class='f-datos'>" + x.datos(T.p()) + "</div><div class='f-corte'></div><div class='f-res' aria-live='polite'></div>" +
      "<div class='f-mas'><button type='button' class='boton claro' data-sigue>" + x.sigue + "</button><button type='button' class='boton contorno' data-detalle>Más detalle</button></div></div>";
    T.enlazar(v); pintar();
  }
  // Lo que cambia al escribir: el corte, la respuesta y los pasos. Los campos no se tocan para no perder el cursor.
  function pintar() {
    var x = F[abierta], p = T.p(), r = x.resultado(p), o = x.corte ? x.corte(p) : {};
    var tocable = abierta === "muestras" ? muestras().length : abierta === "sismos" ? p.eventos.length : 0;
    v.querySelector(".f-res").innerHTML = "<p class='f-tit'>" + r.tit + "</p>" + (r.filas ? "<ul class='f-filas'>" + r.filas.map(function (z) { return "<li><span style='background:" + D.colorEvento(p, z[2]) + "'>" + z[0] + "</span><b>" + z[1] + "<small> m</small></b></li>"; }).join("") + "</ul>" :
      "<p class='f-valor" + (r.vacio ? " vacio" : String(r.valor).length > 7 ? " largo" : "") + "'>" + (r.vacio || r.valor + (r.u ? "<small> " + r.u + "</small>" : "")) + "</p>") + (r.nota ? "<p class='f-nota'>" + esc(r.nota) + "</p>" : "") + (r.aviso ? "<p class='f-aviso'>" + esc(r.aviso) + "</p>" : "");
    // Después del resultado, porque su alto define el espacio que le queda al corte.
    var caja = v.querySelector(".f-corte"), alto = caja.clientHeight || 330, ancho = Math.max(300, Math.min(1500, 330 * (caja.clientWidth || 480) / alto)), letra = (alto < 250 ? 13 : 18) / 12 * 330 / alto;
    caja.innerHTML = p.unidades.length ? D.corte(p, { w: ancho, h: 330, u: letra, pre: "f-", marcada: o.marcada, muestra: o.muestra, tocable: tocable > 0 }) : "<svg viewBox='0 0 480 330' preserveAspectRatio='xMidYMax slice' aria-hidden='true'><path d='M0 120C90 104 170 132 250 118S410 104 480 122V330H0Z' fill='#5fae3a'/><path d='M0 142C90 126 170 154 250 140S410 126 480 144V330H0Z' fill='#7a5236'/></svg>";
    v.querySelectorAll(".f-ruta [data-paso]").forEach(function (b) { var hay = F[b.dataset.paso].estado().hay; b.classList.toggle("lista", hay); b.setAttribute("aria-label", F[b.dataset.paso].nombre + (hay ? ", con datos" : "")); });
  }

  function ponerCapa(id) {
    var l = muestras(), e;
    if (abierta === "muestras") { e = actual("muestra", l); if (e) T.cambiar(function () { e.unidad = e.unidad === id ? "" : id; }); }
    if (abierta === "sismos") { e = actual("evento", L.eventosOrdenados(T.p())); if (e) T.cambiar(function () { e.unidadInferior = e.unidadInferior === id ? "" : id; }); }
  }
  v.addEventListener("click", function (ev) {
    var capa = ev.target.closest("[data-capa]"); if (capa) return ponerCapa(capa.dataset.capa);
    var b = ev.target.closest("button"); if (!b) return;
    var d = b.dataset, p = T.p();
    if (d.paso) abrir(d.paso);
    else if ("sigue" in d) { var i = ORDEN.indexOf(abierta) + 1; if (i < ORDEN.length) abrir(ORDEN[i]); else I.abrir(); }
    else if ("detalle" in d) T.abrirPanel(F[abierta].panel);
    else if (d.elegirCapa) ponerCapa(d.elegirCapa);
    else if (d.material) T.cambiar(function () {
      var u = T.nuevaUnidad(), l = L.buscar(L.LITOLOGIAS, d.material);
      u.litologia = l.id; u.color = l.color; u.tipo = l.id === "suelo" ? "suelo" : l.id === "roca" ? "sustrato" : "deposito";
    });
    else if (d.sube) T.cambiar(function () { T.mover(p.unidades, d.sube, -1); });
    else if (d.quitaCapa) T.accion("unidad-borrar", d.quitaCapa);
    else if (d.abreMuestra) { elegida.muestra = d.abreMuestra; armar(); }
    else if (d.abreEvento) { elegida.evento = d.abreEvento; armar(); }
    else if (d.nuevo === "muestra") T.cambiar(function () { elegida.muestra = T.nuevaMuestra().id; });
    else if (d.nuevo === "evento") T.cambiar(function () { elegida.evento = T.nuevoEvento().id; });
    else if (d.borra === "muestra") T.accion("elemento-quitar", elegida.muestra);
    else if (d.borra === "evento") T.accion("evento-borrar", elegida.evento);
    else if (d.metodo) T.cambiar(function () { T.cambiarMetodo(T.elemento(elegida.muestra), d.metodo); });
    else if (d.tipo) T.cambiar(function () { p.tipoFalla = d.tipo; });
  });
  v.addEventListener("change", function (ev) {
    var t = ev.target, d = t.dataset;
    if ("evidencia" in d) T.cambiar(function () {
      var e = T.evento(elegida.evento), z = L.buscar(L.EVIDENCIAS, t.value);
      e.evidencias = z ? [{ id: L.nuevoId("v"), tipo: z.id, calidad: z.calidad, elemento: "", nota: "" }] : [];
    });
    if (d.sepCapa || d.sigCapa) {
      var u = d.sepCapa || d.sigCapa, s = separaciones(u)[0], n = t.value.trim() === "" ? null : L.leerCampo(t.value);
      if (n !== null && !(n >= 0)) { T.toast("Escribe solo el número en metros, por ejemplo 0,8."); t.value = !s ? "" : d.sepCapa ? L.redondear(L.separacion(s).vertical, 3) : s.sigma || ""; return; }
      if (d.sigCapa && !s) { T.toast("Primero escribe cuánto se separó la capa."); t.value = ""; return; }
      var antes = T.instantanea(), p = T.p(), g = p.rejilla;
      if (d.sigCapa) s.sigma = n || 0;
      else if (n === null) p.elementos = p.elementos.filter(function (e) { return e !== s; });
      else if (s) s.puntos = [[g.x0, g.z0 + n], [g.x0, g.z0]];
      else T.nuevaSeparacion(u, n, 0);
      T.confirmar(antes); T.guardar(); T.refrescar(); pintar();
    }
  });
  window.addEventListener("resize", function () { if (document.body.dataset.vista === "ficha" && abierta) pintar(); });
  document.addEventListener("cambio", function (ev) {
    var cual = document.body.dataset.vista;
    if (cual === "inicio" && ev.detail !== "campo") inicio();
    if (cual !== "ficha") return;
    if (ev.detail === "campo") pintar(); else armar();
  });

  // ---------------------------------------------------------------- inicio
  function inicio() {
    var p = T.p(); if (!p) return;
    var campo = function (c, et, tipo, extra) { return "<label>" + et + "<input data-o='p' data-c='" + c + "' data-t='" + (tipo || "txt") + "' value='" + esc(p[c]) + "' autocomplete='off'" + (extra || "") + "></label>"; };
    var abierto = $("f-mas-datos") && $("f-mas-datos").open, n = ["pared", "azimut", "autores", "notas", "lat"].filter(function (c) { return p[c] !== ""; }).length;
    $("estudio").innerHTML = "<div class='est-tit'><h2>Tu trinchera</h2><p>Opcional. Sale en el informe.</p></div>" + campo("falla", "Falla", "", " maxlength='80' placeholder='Por ejemplo, Pallatanga'") + campo("sitio", "Sitio o trinchera", "", " maxlength='80' placeholder='Por ejemplo, Rumipamba T1'") +
      "<details id='f-mas-datos'" + (abierto ? " open" : "") + "><summary>Más datos" + (n ? " (" + n + ")" : "") + "</summary><div class='est-mas'>" + campo("nombre", "Nombre con que se guarda") + campo("pared", "Pared", "", " placeholder='Norte, T1E…'") + campo("azimut", "Azimut de la pared (°)", "num", " inputmode='decimal'") + campo("fecha", "Fecha de campo", "", " type='date'") + campo("autores", "Quién la describió") +
      "<div class='est-gps'><span>Coordenadas</span><button type='button' class='boton suave' data-gps>" + (p.lat !== "" && p.lon !== "" ? esc(p.lat + ", " + p.lon) : "Usar mi ubicación") + "</button></div><label class='est-notas'>Notas<textarea data-o='p' data-c='notas' data-t='txt' rows='3'>" + esc(p.notas) + "</textarea></label></div></details>";
    T.enlazar($("estudio"));
    $("fichas").innerHTML = ORDEN.map(function (k) {
      var x = F[k], e = x.estado(), svg = arte(ARTE[k]);
      if (k === "dibujo" && e.hay) { var g = p.rejilla, W = (g.x1 - g.x0) * 100, u = W / 520; svg = "<svg class='mini' viewBox='" + [g.x0 * 100 - 8 * u, -g.z1 * 100 - 8 * u, W + 16 * u, (g.z1 - g.z0) * 100 + 16 * u].join(" ") + "' preserveAspectRatio='xMidYMid meet' aria-hidden='true'><defs>" + D.patrones(u, "m-") + "</defs>" + D.contenido(p, { k: 100, u: u, pre: "m-", foto: null, edades: false, etiquetasRejilla: false }) + "</svg>"; }
      return "<button type='button' class='ficha" + (e.hay ? " lista" : e.parcial ? " parcial" : "") + "' data-ficha='" + k + "' style='--tono:" + I.COLOR[k] + "'><span class='ficha-nombre'>" + x.nombre + "</span><span class='ficha-da'>" + (e.hay || e.parcial ? esc(e.texto) : x.da) + "</span>" + svg + "</button>";
    }).join("");
    var c = ORDEN.filter(function (k) { return F[k].estado().hay; }).length, b = $("ini-informe"), copia = L.respaldoPendiente(p);
    b.classList.toggle("con", c > 0);
    b.innerHTML = c ? "<p><b>" + c + " de " + ORDEN.length + "</b> con datos" + (copia ? "<small>" + esc(copia === "Sin respaldo" ? "Sin copia de seguridad" : copia) + "</small>" : "") + "</p><button type='button' class='boton claro' data-informe>Ver el informe</button>" : "<p>Tu informe se arma con lo que pongas.</p>";
  }
  document.addEventListener("vista", function (ev) { if (ev.detail === "inicio") inicio(); });
  $("fichas").addEventListener("click", function (ev) { var b = ev.target.closest("[data-ficha]"); if (b) abrir(b.dataset.ficha); });
  $("ini-informe").addEventListener("click", function (ev) { if (ev.target.closest("[data-informe]")) I.abrir(); });
  $("estudio").addEventListener("click", function (ev) { if (ev.target.closest("[data-gps]")) T.gps(); });
  document.querySelector(".ini-pie").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-hacer]"); if (!b) return;
    ({ ejemplo: function () { T.accion("proy-ejemplo"); }, copia: function () { T.accion("copia"); }, exportar: function () { T.abrirPanel("exportar"); }, metodo: function () { T.abrirPanel("metodo"); } })[b.dataset.hacer]();
  });
  window.Fichas = { abrir: abrir, existe: function (k) { return k !== "dibujo" && F.hasOwnProperty(k); }, lista: ORDEN, datos: function (k) { return F[k]; } };
})();
