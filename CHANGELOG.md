# Cambios

Lo más reciente va primero. En negrita, lo que puede cambiar un resultado anterior.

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
