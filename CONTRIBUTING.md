# Cómo contribuir

Gracias por revisar «Log de trinchera». Puedes escribir en español o en inglés.

## Si algo falla o un número no cuadra

Abre un [issue](https://github.com/henryconteron/log-trinchera/issues/new/choose). Sirve de mucho el enlace que copia la página o el archivo que usaste, y el valor que esperabas con su fuente. **Los issues son públicos: no pegues coordenadas ni datos que no quieras divulgar.**

## Si quieres cambiar el código

Para un cambio grande, abre primero un issue y lo conversamos.

- Una ecuación, un coeficiente o un valor por defecto lleva su fuente publicada, con la tabla o la ecuación, y sus límites de uso.
- Cada cambio de cálculo lleva una prueba contra un valor independiente: un ejemplo publicado, otro programa o una solución exacta.
- Si un resultado cambia, anótalo en negrita en `CHANGELOG.md`.
- El código es JavaScript del navegador, sin compilar y sin dependencias que se instalen. Los textos y nombres van en español.
- No copies código de proyectos GPL: este repositorio es MIT. Puedes comparar resultados con ellos.
- `vendor/nucleo/nucleo.js` es una copia de [geo-nucleo](https://github.com/henryconteron/geo-nucleo). Los cambios se hacen allá.
- Si cambias un archivo de la página, corre `node tests/version.cjs --poner`. Actualiza la huella con la que se piden los archivos y la copia sin conexión.

Antes de enviar un pull request, corre las mismas pruebas que GitHub:

```
node tests/nucleo.cjs
node tests/pruebas.js
node tests/regresiones.cjs
node tests/version.cjs
node tests/sinconexion.cjs
node tests/pagina.mjs
```

`tests/pagina.mjs` abre la página en Chrome y necesita Node 22, sin instalar nada más. Con `CALCULADORA=../calculadora-paleosismica`, `tests/pruebas.js` compara además las edades con las de la calculadora: `leerEdad` debe ser igual en las dos.

Al enviar un cambio aceptas que se publique con la [licencia MIT](LICENSE) del proyecto.
