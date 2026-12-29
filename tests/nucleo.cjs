// La copia de geo-nucleo no se edita a mano: debe ser idéntica a la versión declarada aquí.
const { createHash } = require("node:crypto"), { readFileSync } = require("node:fs"), { join } = require("node:path");
const VERSION = "0.3.0", HUELLA = "c6b91d629e7d5fcdfe32ce8a0fa762f8853e4a5a321e0843e15a132969ade4d2";
const ruta = join(__dirname, "../vendor/nucleo/nucleo.js");
const huella = createHash("sha256").update(readFileSync(ruta, "utf8").replace(/\r\n/g, "\n")).digest("hex");
if (require(ruta).VERSION !== VERSION || huella !== HUELLA) { console.error("vendor/nucleo/nucleo.js no es geo-nucleo " + VERSION); process.exit(1); }
console.log("geo-nucleo " + VERSION + " OK");
