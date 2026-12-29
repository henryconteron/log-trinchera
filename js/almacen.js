/*
 * Log de trinchera: guardado en el navegador con IndexedDB (proyectos y fotos).
 * Si IndexedDB no está disponible (algunos modos privados), guarda en memoria y avisa.
 */
(function (raiz) {
  "use strict";
  var NOMBRE = "log-trinchera", VERSION = 1, db = null, memoria = { proyectos: {}, fotos: {} }, persistente = true;

  function abrir() {
    return new Promise(function (ok) {
      if (!raiz.indexedDB) { persistente = false; ok(null); return; }
      var r;
      try { r = raiz.indexedDB.open(NOMBRE, VERSION); } catch (e) { persistente = false; ok(null); return; }
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains("proyectos")) d.createObjectStore("proyectos", { keyPath: "id" });
        if (!d.objectStoreNames.contains("fotos")) d.createObjectStore("fotos");
      };
      r.onsuccess = function () { db = r.result; ok(db); };
      r.onerror = function () { persistente = false; ok(null); };
      r.onblocked = function () { persistente = false; ok(null); };
    });
  }
  function tx(almacen, modo, fn) {
    return new Promise(function (ok, mal) {
      if (!db) { ok(fn(null)); return; }
      var t = db.transaction(almacen, modo), s = t.objectStore(almacen), res;
      var r = fn(s);
      if (r && "onsuccess" in r) r.onsuccess = function () { res = r.result; };
      t.oncomplete = function () { ok(res); };
      t.onerror = function () { mal(t.error); };
      t.onabort = function () { mal(t.error || new Error("Se canceló el guardado")); };
    });
  }
  var Almacen = {
    iniciar: abrir,
    esPersistente: function () { return persistente; },
    pedirPersistencia: function () {
      try { if (navigator.storage && navigator.storage.persist) return navigator.storage.persist(); } catch (e) { /* nada */ }
      return Promise.resolve(false);
    },
    // Comprobar y escribir en la misma transacción. Otra pestaña puede haber
    // modificado o eliminado el proyecto desde que lo abrimos.
    guardarProyecto: function (p, esperada, foto) {
      function comprobar(actual) {
        var version = actual ? actual.revision || actual.modificado : null;
        if (esperada !== undefined && version !== esperada) {
          throw new Error("Otra pestaña cambió o borró este log. Guarda una copia JSON antes de recargar.");
        }
      }
      if (!db) {
        return Promise.resolve().then(function () {
          comprobar(memoria.proyectos[p.id]);
          if (foto && p.foto) memoria.fotos[p.foto.clave] = foto;
          memoria.proyectos[p.id] = JSON.parse(JSON.stringify(p));
        });
      }
      return new Promise(function (ok, mal) {
        var t = db.transaction(["proyectos", "fotos"], "readwrite");
        var proyectos = t.objectStore("proyectos"), fotos = t.objectStore("fotos");
        var leer = proyectos.get(p.id);
        leer.onsuccess = function () {
          var anterior = leer.result;
          try {
            comprobar(anterior);
            if (anterior && anterior.foto && (!p.foto || anterior.foto.clave !== p.foto.clave)) fotos.delete(anterior.foto.clave);
            // La foto pesa más que el log: se escribe solo si aún no está guardada.
            if (foto && p.foto && !(anterior && anterior.foto && anterior.foto.clave === p.foto.clave)) fotos.put(foto, p.foto.clave);
            proyectos.put(p);
          } catch (e) { mal(e); t.abort(); }
        };
        t.oncomplete = function () { ok(); };
        t.onabort = function () { mal(t.error || new Error("Guardado cancelado")); };
      });
    },
    leerProyecto: function (id) {
      if (!db) return Promise.resolve(memoria.proyectos[id] || null);
      return tx("proyectos", "readonly", function (s) { return s.get(id); });
    },
    listarProyectos: function () {
      if (!db) return Promise.resolve(Object.keys(memoria.proyectos).map(function (k) { return memoria.proyectos[k]; }));
      return tx("proyectos", "readonly", function (s) { return s.getAll(); });
    },
    borrarProyecto: function (id) {
      if (!db) { delete memoria.proyectos[id]; return Promise.resolve(); }
      return tx("proyectos", "readwrite", function (s) { return s.delete(id); });
    },
    guardarFoto: function (clave, blob) {
      if (!db) { memoria.fotos[clave] = blob; return Promise.resolve(); }
      return tx("fotos", "readwrite", function (s) { return s.put(blob, clave); });
    },
    leerFoto: function (clave) {
      if (!db) return Promise.resolve(memoria.fotos[clave] || null);
      return tx("fotos", "readonly", function (s) { return s.get(clave); });
    },
    borrarFoto: function (clave) {
      if (!db) { delete memoria.fotos[clave]; return Promise.resolve(); }
      return tx("fotos", "readwrite", function (s) { return s.delete(clave); });
    }
  };
  raiz.Almacen = Almacen;
})(typeof self !== "undefined" ? self : this);
