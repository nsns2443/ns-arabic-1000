// Builds the protected, deploy-ready files in ../public from the readable files in ../source.
// Run:  cd tools && npm install && npm run build
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import JavaScriptObfuscator from "javascript-obfuscator";
import CleanCSS from "clean-css";
import { minify as minifyHtml } from "html-minifier-terser";
import { minify as terser } from "terser";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (f) => fs.readFileSync(path.join(root, "source", f), "utf8");
const out = (f, data) => { fs.mkdirSync(path.dirname(path.join(root, "public", f)), { recursive: true }); fs.writeFileSync(path.join(root, "public", f), data); };

const obf = (code, seed) => JavaScriptObfuscator.obfuscate(code, {
  compact: true, simplify: true, target: "browser", seed,
  identifierNamesGenerator: "hexadecimal", renameGlobals: false,
  stringArray: true, stringArrayEncoding: ["base64"], stringArrayThreshold: 0.8,
  stringArrayRotate: true, stringArrayShuffle: true, stringArrayWrappersCount: 2,
  splitStrings: false, controlFlowFlattening: false, deadCodeInjection: false,
  disableConsoleOutput: true, selfDefending: false, debugProtection: false,
  transformObjectKeys: false, unicodeEscapeSequence: false,
}).getObfuscatedCode();

out("js/app.js", obf(src("app.src.js"), 11));
out("js/guard.js", obf(src("guard.src.js"), 22));
out("js/admin.js", obf(src("admin.src.js"), 33));
out("sw.js", (await terser(src("sw.src.js"), { compress: true, mangle: true })).code);
out("css/style.css", new CleanCSS({ level: 2 }).minify(src("style.src.css")).styles);
const htmlOpts = { collapseWhitespace: true, removeComments: true, minifyCSS: true, minifyJS: false };
out("index.html", await minifyHtml(src("index.src.html"), htmlOpts));
out("admin.html", await minifyHtml(src("admin.src.html"), htmlOpts));
console.log("Build finished: public/ is ready to deploy.");
