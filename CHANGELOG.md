# Cambios

Lo más reciente va primero. En negrita, lo que puede cambiar un resultado anterior.

## Sin publicar

- En la tarjeta de cada evento puedes elegir cómo entra en el modelo de OxCal: en algún momento entre las capas (como hasta ahora), al terminar de formarse la capa que rompe, o poco después de sus muestras porque enterró un suelo. Si no eliges, el código es el mismo de antes, lo dice en un comentario y la página avisa.
- «Comparar los tres supuestos» muestra cuánto se mueve la edad de cada sismo según lo que elijas, sin salir de la página. La tabla entra en el informe. En Penrose Drive, E6 va de 11.900 a 14.400 años AP y E5 casi no cambia.
- Primera comprobación con una trinchera publicada: Penrose Drive, Utah (DuRoss et al., 2014), siete sismos y 20 muestras. El rango simple contiene las siete edades publicadas. Detalles en «Cómo se calcula».
- Un muestreador independiente (`tests/python/secuencia_oxcal.py`) resuelve los modelos que genera la página.

## 2026-12-29

- Una edad escrita a mano admite años de calendario y miles de años: `1797 d.C.`, `AD 1797`, `300 a.C.`, `1200-1300 d.C.`, `0,8 ka`. Se convierten a años AP. Antes se rechazaban. `1.200` y `1,200` se siguen rechazando porque pueden ser mil doscientos o 1,2.
- Sin conexión, la página ya no puede mezclar archivos de dos versiones después de una actualización a medias.
- **OxCal: si dos eventos deforman la misma capa, el más antiguo sale primero.** Antes salían al revés. Vuelve a exportar esos modelos.
- **Las edades y errores con decimales ya no se redondean al año** en los cálculos que se envían, el CSV y OxCal. Con números enteros no cambia nada.
- **El CSV deja vacías las edades de un evento cuyas muestras se contradicen** y lo marca como inconsistente. Antes daba un rango imposible.
- **En una falla de rumbo no se envía la separación vertical a la calculadora, tampoco desde un enlace.**
- Las edades posteriores a 1950 se muestran con su signo. Antes aparecían como 0.
- Con una sola edad límite, la tarjeta del evento decía lo contrario: ahora dice «más de» o «menos de».
- Al cambiar el método de una muestra se vacían las cifras del anterior. Deshacer las recupera.
- Dos pestañas con el mismo log ya no se pisan: la segunda avisa y conserva lo suyo para exportarlo.
- Si el equipo se queda sin espacio, avisa y no deja cambiar de log con cambios sin guardar.
- Una edad manual que no se entiende detiene el envío a la calculadora.
- Un archivo mal formado se rechaza con el motivo. Un log dañado ya no impide abrir la página.
- Se incorpora `geo-nucleo` 0.3.0. La caché de trinchera pasa a v9. Deja que termine la actualización antes de trabajar sin conexión. Las edades negativas siguen siendo números y las notas para hojas de cálculo llevan una sola protección.

## 2026-12-25

- **En una falla de rumbo ya no se calcula el deslizamiento neto ni se ofrece la magnitud con la separación vertical, porque esa separación no mide su desplazamiento.** En fallas normales e inversas no cambia ningún cálculo.
- Entrada nueva por fichas: el dibujo, las capas, las muestras, los sismos y el desplazamiento. Se pueden llenar sin dibujar, y un corte esquemático se arma con los datos.
- Las secciones completas tienen el mismo orden, nombre y color que las fichas. El desplazamiento pasa a tener sección propia.
- Informe: nombre de la falla y sitio al inicio, y al final un informe con lo que haya, aunque sea un solo dato, en PDF o texto.
- Las muestras y separaciones anotadas en una ficha se guardan sin coordenadas hasta que les das su lugar en el dibujo. Los logs anteriores se abren igual.
- El dibujo se vuelve a encuadrar al abrir o cerrar un panel, si no lo has movido.
- El botón «atrás» recorre fichas y secciones.
- Al actualizarse, el navegador ya no puede mezclar archivos de dos versiones.

## 2026-12-21

- **Una edad de muestra escrita como «1.200» se guardaba como 1,2 años. Ahora se rechaza con un aviso.** Si escribiste edades con separador de miles, revísalas.
- Los campos numéricos ya no guardan números a medias (`1.200,5`, `5 m`).
- Usa `geo-nucleo` 0.1.0 para lo común con las otras herramientas.
- Lee las edades igual que la calculadora paleosísmica y le envía el orden estratigráfico.
- Avisa si el log no tiene respaldo o cambió desde el último.
- Al actualizarse ya no borra la copia sin conexión de otras aplicaciones del mismo sitio.
- Los textos con apóstrofo (M. D'Elia) ya no se cortan al volver a abrir un panel.
- Política de seguridad de contenido en la página y pruebas automáticas en cada cambio.
