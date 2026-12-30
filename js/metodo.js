/* Log de trinchera: texto de «Cómo se calcula» (convenciones, cálculos y referencias). */
(function (raiz) {
  "use strict";
  var tabla = (raiz.Log ? raiz.Log.EVIDENCIAS : []).filter(function (e) { return e.calidad !== null; })
    .map(function (e) { return "<tr><td>" + e.calidad + "</td><td>" + e.nombre + "</td></tr>"; }).join("");
  raiz.Metodo = [
    "<p>La herramienta reemplaza el papel milimetrado del log de campo: dibujas sobre una rejilla en metros, a escala real, y el dibujo queda ligado a las unidades, los eventos y las muestras para calcular edades y desplazamientos. No interpreta la trinchera por ti; ordena y hace explícitos los criterios.</p>",
    "<p>Las fichas y las secciones de «Más detalle» son dos vistas de los mismos datos, con el mismo orden, nombre y color. Puedes empezar por cualquiera. Una muestra o una separación anotada en su ficha cuenta en los cálculos, pero no sale en el dibujo hasta que le des su lugar con «Ubicar en el dibujo».</p>",
    "<p>El corte de las fichas y del informe es un esquema sin escala: todas las capas tienen el mismo grosor y el salto solo indica cuántos sismos cortan cada una. No se mide sobre él. El dibujo de la pared sí está a escala.</p>",

    "<h3>1. Rejilla y coordenadas</h3>",
    "<p>x crece a lo largo de la pared y z hacia arriba, en metros. La rejilla imita las cuerdas clavadas en la pared, que suelen ir cada 1 m en horizontal y cada 0.5 m en vertical (Scharer et al., 2014). La figura exportada no tiene exageración vertical y se dibuja a la escala que elijas (1:10 a 1:100).</p>",
    "<p>Si la pared está inclinada, las distancias que mides sobre ella no son verticales; corrígelas antes de comparar espesores con otras paredes.</p>",

    "<h3>2. Simbología</h3>",
    "<ul><li>Líneas según la certeza de su ubicación, como en la norma FGDC-STD-013-2006: exacta, línea continua; aproximada, trazos largos; inferida, trazos cortos; oculta, puntos. Si dudas de la identidad del contacto, la línea lleva «?».</li>",
    "<li>Fallas en rojo y más gruesas. La barra en el extremo alto marca una terminación superior observada, es decir, la falla corta una capa y la siguiente la sella.</li>",
    "<li>Horizontes de evento en un color por evento, con su etiqueta E1, E2…</li>",
    "<li>Muestras: cuadrado para radiocarbono, círculo para luminiscencia y triángulo para otros métodos. Una muestra excluida se dibuja hueca.</li>",
    "<li>Los tramados de litología son propios, en el estilo de los patrones de la sección 37 de la norma FGDC; no reproducen sus archivos.</li></ul>",

    "<h3>3. Las capas y su orden</h3>",
    "<p>La lista de capas (unidades) va de la más joven (arriba) a la más antigua. Ese orden es la base de todos los cálculos: decide qué muestras quedan por debajo o por encima de cada evento. Marca como «cuña coluvial» los depósitos derivados del escarpe; su arquitectura (elementos detríticos y de lavado) se describe en Nelson (1992) y McCalpin (2009).</p>",

    "<h3>4. Los sismos y la calidad de la evidencia</h3>",
    "<p>Un horizonte de evento es la superficie del terreno en el momento del sismo; en la pared se ve como una discordancia (McCalpin, 2009). En la herramienta cada evento se define por la unidad más joven que deforma: el sismo ocurrió después de depositarse esa unidad y antes de la siguiente.</p>",
    "<p>Cada evidencia se califica de 0 a 5 con la tabla 1 de Scharer et al. (2014), basada en Scharer et al. (2007). La calidad sube cuanto más seguro es que la deformación vino de un sismo distinto y que se identifica el horizonte exacto:</p>",
    "<table class='tabla'><thead><tr><th>Calidad</th><th>Evidencia</th></tr></thead><tbody>" + tabla + "</tbody></table>",
    "<p>Para cada evento se resumen el número de observaciones (Obs), la suma (Rs), el máximo (Rm) y el promedio (Ra) de la calidad, como en Scharer et al. (2007). Ellos encontraron que Rs, Rm y la suma de los indicadores de mejor calidad son los que mejor se relacionan con la calidad del sismo interpretado, pero que ninguna medida da un umbral claro. La herramienta no decide si un evento es real; te da los números para defenderlo. «Otra» sirve para evidencias fuera de la tabla, como la licuefacción; ahí la calidad la asignas tú.</p>",

    "<h3>5. Edad de los sismos</h3>",
    "<p>Cada muestra se convierte en un rango de edad calendario en años AP (antes de 1950):</p>",
    "<ul><li>Radiocarbono: el rango calibrado a 2σ que escribas (de OxCal, CALIB o el laboratorio). La edad ¹⁴C sin calibrar no se usa en el cálculo simple; sí en el modelo OxCal.</li>",
    "<li>Luminiscencia: la edad se cuenta desde el año del muestreo, así que en años AP es edad − (año del muestreo − 1950), con ± 2σ.</li>",
    "<li>Otro: el rango que conozcas, por ejemplo una tefra de edad conocida.</li></ul>",
    "<p>Un evento es más joven que todas las muestras de la unidad que deforma y de las unidades más antiguas, y más antiguo que todas las muestras de las unidades más jóvenes. Con los rangos 2σ:</p>",
    "<p><b>límite antiguo</b> = mínimo de las edades máximas de las muestras de abajo<br><b>límite joven</b> = máximo de las edades mínimas de las muestras de arriba</p>",
    "<p>Es una envolvente conservadora: no supone nada sobre dónde cae el evento dentro del intervalo. Si las muestras de arriba resultan más antiguas que las de abajo, la herramienta avisa: lo más común es carbón detrítico retrabajado, que da edades más viejas que la capa. Puedes excluir esa muestra o escribir la edad del evento a mano.</p>",
    "<p>Para un resultado más ajustado, la sección «Los sismos» genera un modelo de secuencia para OxCal: las unidades en orden como fases, sus muestras (R_Date para radiocarbono, C_Date para luminiscencia en años calendario) y cada evento como una fecha sin datar entre ellas, que es el enfoque de Lienkaemper y Bronk Ramsey (2009). La curva de calibración se elige en OxCal; en Ecuador, cerca del ecuador térmico, conviene revisar cuál corresponde.</p>",
    "<p>En la tarjeta de cada evento eliges qué se supone sobre la capa que rompe. Si no eliges, el código sale con la primera opción y la página lo avisa:</p>",
    "<ul><li><b>En algún momento entre las dos capas</b> (<code>Date</code>): no supone nada más.</li>",
    "<li><b>Al terminar de formarse la capa que rompe</b> (<code>Boundary</code>): las muestras de esa capa se reparten por igual hasta el sismo.</li>",
    "<li><b>Poco después de sus muestras: enterró el suelo</b> (<code>Zero_Boundary</code> y <code>Boundary</code>): el suelo se formaba cuando el sismo lo sepultó, por ejemplo bajo una cuña coluvial, y las muestras se concentran cerca de esa fecha.</li></ul>",
    "<p><b>Comparar los tres supuestos.</b> Ese botón resuelve la secuencia tres veces, una con cada supuesto para todos los sismos, y muestra cuánto se mueve cada edad. Usa las mismas previas que OxCal (Bronk Ramsey, 2009) con un muestreo de Metropolis, y toma cada edad calibrada como una normal con ese rango 2σ, sin la curva. Sirve para saber si la elección importa; la edad que se publica es la de OxCal.</p>",
    "<p><b>Comprobación con una trinchera publicada.</b> Penrose Drive, en la falla Wasatch (DuRoss et al., 2014), tiene siete sismos y 20 muestras en el modelo. Con sus datos, el rango simple de esta página contiene la edad publicada de los siete. El modelo que genera la página se resolvió con un muestreador propio, que antes reprodujo el modelo original del informe con 10 años de diferencia o menos en los siete. Con «al terminar de formarse» y el suelo enterrado en E1, como lo plantearon los autores, seis edades medias quedan a menos de 20 años de las publicadas y E1 a 231. Con «en algún momento entre las dos capas», las medias se mueven entre 10 y 1700 años, casi siempre hacia el centro del hueco sin muestras. La cuenta de la página, con lo que supusieron los autores, da seis de las siete medias a menos de 90 años de las publicadas y E1 a unos 170. No es un error de cálculo: es lo que se supone. Escoge según lo que viste en la pared y dilo en el informe.</p>",

    "<h3>6. El desplazamiento de cada sismo</h3>",
    "<p>Con la herramienta Separación marcas el mismo nivel de una unidad (su base o su techo) a los dos lados de la falla; en la ficha escribes la medida directamente. La separación vertical aparente S es la diferencia de altura entre esos dos puntos. Un marcador de una unidad está desplazado por todos los eventos que deforman esa unidad o una más joven. Si S(k) es la separación de los marcadores desplazados por los k eventos más recientes:</p>",
    "<p><b>d(E<sub>k</sub>) = S(k) − S(k − 1)</b>, con S(0) = 0 y el error sumado en cuadratura.</p>",
    "<p>Es la idea de la retrodeformación en su versión más simple (McCalpin, 2009). Si das el buzamiento, el deslizamiento neto se estima como S / sen δ, lo que supone deslizamiento puro de buzamiento y una pared perpendicular al rumbo. En fallas de rumbo la separación vertical no mide el desplazamiento. No se estima el desplazamiento con el espesor de la cuña coluvial: Gray et al. (2022) advierten que depende de la geometría de la falla cerca de la superficie.</p>",

    "<h3>7. Enlace con la calculadora paleosísmica</h3>",
    "<p>«Abrir en la calculadora» envía las edades de los eventos completos, del más reciente al más antiguo, a su sección de recurrencia, como rangos uniformes. La calculadora impone el orden estratigráfico con Monte Carlo. «Magnitud con este desplazamiento» envía el desplazamiento de un evento y el tipo de falla a su sección de trinchera. Los datos viajan en el enlace y no pasan por ningún servidor.</p>",

    "<h3>8. Foto de la pared</h3>",
    "<p>La foto se ajusta con una transformación de semejanza (escala, giro y traslación) a partir de dos puntos de control. No corrige la distorsión del lente ni la perspectiva, así que sirve para calcar en campo, no como ortofoto. Para un fotomosaico a escala, el método habitual es el modelado 3D con estructura a partir del movimiento (Reitman et al., 2015).</p>",

    "<h3>9. El informe</h3>",
    "<p>Reúne lo que haya, aunque sea un solo dato, y separa cuatro cosas: los resultados, lo que se supuso para obtenerlos, lo que no cuadra y lo que falta. Las referencias son solo las de los métodos usados. No añade interpretación.</p>",

    "<h3>10. Guardado y privacidad</h3>",
    "<p>Todo se guarda en el navegador de este equipo (IndexedDB) y la página funciona sin conexión después de abrirla una vez. Nada se envía a ningún servidor. Si borras los datos del navegador se pierden los logs: exporta el .json como respaldo.</p>",

    "<h3>Referencias</h3><ul class='ref'>",
    "<li>Bronk Ramsey, C. (2009). Bayesian analysis of radiocarbon dates. Radiocarbon, 51(1), 337–360. doi:10.1017/S0033822200033865</li>",
    "<li>DuRoss, C. B., Hylland, M. D., McDonald, G. N., Crone, A. J., Personius, S. F., Gold, R. D. y Mahan, S. A. (2014). Holocene and latest Pleistocene paleoseismology of the Salt Lake City segment of the Wasatch fault zone, Utah, at the Penrose Drive trench site. Utah Geological Survey Special Study 149.</li>",
    "<li>Federal Geographic Data Committee (2006). FGDC Digital Cartographic Standard for Geologic Map Symbolization, FGDC-STD-013-2006. U.S. Geological Survey Techniques and Methods 11-A2.</li>",
    "<li>Gray, H. J., DuRoss, C. B., Nicovich, S. R. y Gold, R. D. (2022). A geomorphic-process-based cellular automata model of colluvial wedge morphology and stratigraphy. Earth Surface Dynamics, 10, 329–348. doi:10.5194/esurf-10-329-2022</li>",
    "<li>Lienkaemper, J. J. y Bronk Ramsey, C. (2009). OxCal: Versatile tool for developing paleoearthquake chronologies, a primer. Seismological Research Letters, 80(3), 431. doi:10.1785/gssrl.80.3.431</li>",
    "<li>McCalpin, J. P. (ed.) (2009). Paleoseismology, 2.ª ed. International Geophysics 95. Academic Press. ISBN 978-0-12-373576-8.</li>",
    "<li>Nelson, A. R. (1992). Lithofacies analysis of colluvial sediments: an aid in interpreting the recent history of Quaternary normal faults in the Basin and Range Province, western United States. Journal of Sedimentary Petrology, 62(4), 607–621. doi:10.1306/D426796F-2B26-11D7-8648000102C1865D</li>",
    "<li>Reitman, N. G. et al. (2015). High-resolution trench photomosaics from image-based modeling: Workflow and error analysis. Bulletin of the Seismological Society of America, 105(5), 2354–2366. doi:10.1785/0120150041</li>",
    "<li>Scharer, K. M., Weldon, R. J., Fumal, T. E. y Biasi, G. P. (2007). Paleoearthquakes on the southern San Andreas Fault, Wrightwood, California, 3000 to 1500 B.C.: A new method for evaluating paleoseismic evidence and earthquake horizons. Bulletin of the Seismological Society of America, 97(4), 1054–1093. doi:10.1785/0120060137</li>",
    "<li>Scharer, K. M., Fumal, T. E., Weldon, R. J. y Streig, A. R. (2014). Photomosaics and event evidence from the Frazier Mountain paleoseismic site, trench 1, cuts 1–4, San Andreas Fault Zone, southern California (2007–2009). U.S. Geological Survey Open-File Report 2014-1002.</li>",
    "</ul>"
  ].join("");
})(typeof self !== "undefined" ? self : this);
