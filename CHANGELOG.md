# Cambios

Lo más reciente va primero. En negrita, lo que puede cambiar un resultado anterior.

## 2026-12-21

- **Una edad de muestra escrita como «1.200» se guardaba como 1,2 años. Ahora se rechaza con un aviso.** Si escribiste edades con separador de miles, revísalas.
- Los campos numéricos ya no guardan números a medias (`1.200,5`, `5 m`).
- Usa `geo-nucleo` 0.1.0 para lo común con las otras herramientas.
- Lee las edades igual que la calculadora paleosísmica y le envía el orden estratigráfico.
- Avisa si el log no tiene respaldo o cambió desde el último.
- Al actualizarse ya no borra la copia sin conexión de otras aplicaciones del mismo sitio.
- Los textos con apóstrofo (M. D'Elia) ya no se cortan al volver a abrir un panel.
- Política de seguridad de contenido en la página y pruebas automáticas en cada cambio.
