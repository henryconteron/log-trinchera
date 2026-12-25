# Log de trinchera

Herramienta web para dibujar en el celular, en campo, el log de una trinchera paleosísmica: unidades, contactos, fallas, cuñas coluviales, muestras de datación y horizontes de evento, sobre una rejilla en metros y a escala real. Exporta la figura (PDF, SVG, PNG) y pasa las edades y el desplazamiento de los eventos a la [calculadora paleosísmica](https://henryconteron.github.io/calculadora-paleosismica/).

Página: https://henryconteron.github.io/log-trinchera/

## Cómo se usa

La página abre con cinco fichas: el dibujo, las capas, las muestras, los sismos y el desplazamiento. Eliges lo que tienes, respondes una pregunta y un corte de la trinchera se arma con tus datos. Se pueden llenar en cualquier orden y sin dibujar nada.

«Más detalle» abre la misma sección completa, con los mismos datos, y «Menos detalle» vuelve a la ficha. Lo que anotes en una ficha cuenta en los cálculos y puedes darle su lugar en el dibujo después.

Al inicio puedes poner el nombre de la falla y el sitio. Con eso y lo que haya, aunque sea un solo dato, sale un informe: resultados, qué se supuso, qué no cuadra, qué falta y las referencias de los métodos usados. Se guarda en PDF o se copia como texto.

## Qué hace

- Dibujo táctil: toques para poner vértices o trazo a mano alzada, pellizco para acercar, imán a vértices, líneas y rejilla para que los contactos se toquen, deshacer y rehacer.
- Unidades en orden estratigráfico con litología (tramado), tipo (depósito, cuña coluvial, relleno de fisura, suelo…), color y Munsell.
- Líneas con la certeza de ubicación de la norma FGDC-STD-013-2006 (exacta, aproximada, inferida, oculta) e identidad dudosa con «?». Terminación superior de fallas.
- Eventos definidos por la unidad más joven que deforman, con su evidencia calificada de 0 a 5 según la tabla de Scharer et al. (2014) y los resúmenes Obs, Rs, Rm y Ra de Scharer et al. (2007).
- Edad de cada evento acotada por las muestras de arriba y de abajo (radiocarbono calibrado, luminiscencia, otros), con aviso de inversiones; modelo de secuencia para OxCal (Lienkaemper y Bronk Ramsey, 2009).
- Desplazamiento por evento a partir de la separación vertical de marcadores de distinta edad, y deslizamiento neto con el buzamiento.
- Foto de la pared de fondo, calibrada con dos puntos de control.
- Exporta la figura a escala (1:10 a 1:100) con leyenda y barra de escala, el proyecto en .json (con la foto), muestras y eventos en .csv y el modelo .oxcal.
- Funciona sin conexión (PWA) y guarda todo en el navegador (IndexedDB). Nada se envía a ningún servidor.

La sección **Cómo se calcula** explica las convenciones, los cálculos y sus límites, con referencias.

## Pruebas

```
node tests/pruebas.js
```

176 comprobaciones del modelo, la figura y el corte esquemático: normalización de archivos, geometría, calibración de la foto, edades de muestras y eventos (calculadas a mano con el ejemplo), desplazamiento por evento, enlace con la calculadora, OxCal, CSV y SVG bien formado. Con `CALCULADORA=../calculadora-paleosismica` compara además el lector de edades con el de la calculadora.

```
node tests/cache.js
```

Comprueba que el trabajador de servicio borra solo sus propias cachés (otras aplicaciones del mismo dominio guardan ahí su copia sin conexión) y que guarda todos los archivos que pide la página. Al publicar cambios hay que subir el número de versión en `sw.js` y en `index.html`; esta prueba falla si no coinciden.

```
npx http-server -p 8123 .
npx http-server -p 8124 ../calculadora-paleosismica
NODE_PATH=/ruta/a/node_modules CALC_URL=http://127.0.0.1:8124/ node tests/interfaz.js
```

35 comprobaciones de la interfaz en Chrome sin ventana con pantalla y toques de celular (necesita `puppeteer`): dibujar unidades, contactos y fallas a mano alzada, imán, muestras, deshacer, selección, pellizco, guardado al recargar, enlace con la calculadora real (la calculadora recibe las edades y el desplazamiento), exportaciones (PDF de una página al tamaño de la figura, PNG dentro del límite de iOS), importación, calibración de la foto y carga sin conexión.

## Archivos

```
index.html            página
js/modelo.js          datos, geometría, edades, desplazamientos, OxCal, CSV, enlace
js/dibujo.js          dibujo SVG en pantalla y figura para exportar
js/app.js             dibujo táctil y secciones completas
js/fichas.js          inicio y fichas
js/informe.js         informe
js/almacen.js         guardado en IndexedDB
js/metodo.js          texto de «Cómo se calcula»
vendor/letras/        letras Fredoka y Nunito Sans
sw.js                 uso sin conexión
tests/                pruebas
```

## Licencia

MIT. Las letras Fredoka y Nunito Sans llevan licencia SIL OFL 1.1 (`vendor/letras/`).

## Citar y cambios

Los datos para citar están en [CITATION.cff](CITATION.cff) (GitHub los muestra en «Cite this repository») y los cambios, en [CHANGELOG.md](CHANGELOG.md). Cada cambio corre las pruebas de cálculo y `node tests/pagina.mjs`, que abre la página en Chrome y recorre todas las secciones, las fichas y el informe (necesita Node 22, sin instalar nada más).
