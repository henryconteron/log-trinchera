// La copia de geo-nucleo no se edita a mano: debe ser idéntica a la versión declarada aquí.
const { createHash } = require("node:crypto"), { readFileSync } = require("node:fs"), { join } = require("node:path");
const VERSION = "0.1.0", HUELLA = "3423a1260d2fa5d58f4f5781c279b84d581958b3e87079337d111d3c22dcb432";
const ruta = join(__dirname, "../vendor/nucleo/nucleo.js");
const huella = createHash("sha256").update(readFileSync(ruta, "utf8").replace(/\r\n/g, "\n")).digest("hex");
if (require(ruta).VERSION !== VERSION || huella !== HUELLA) { console.error("vendor/nucleo/nucleo.js no es geo-nucleo " + VERSION); process.exit(1); }
console.log("geo-nucleo " + VERSION + " OK");
