/* Light protection: blocks right-click, copy, drag and the common "view source / dev tools"
   shortcuts. This only discourages casual copying; it cannot make browser code 100% secret. */
(function () {
  "use strict";
  var admin = (document.currentScript && document.currentScript.getAttribute("data-mode")) === "admin";
  function isField(t) {
    return !!(t && t.closest && t.closest("input, textarea, select, [contenteditable='true']"));
  }
  function stop(e) { e.preventDefault(); e.stopPropagation(); return false; }

  document.addEventListener("contextmenu", function (e) { if (!isField(e.target)) return stop(e); }, true);
  document.addEventListener("dragstart", stop, true);
  if (!admin) {
    document.addEventListener("selectstart", function (e) { if (!isField(e.target)) return stop(e); }, true);
    document.addEventListener("copy", function (e) { if (!isField(e.target)) return stop(e); }, true);
    document.addEventListener("cut", function (e) { if (!isField(e.target)) return stop(e); }, true);
  }
  document.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase();
    var ctrl = e.ctrlKey || e.metaKey;
    if (e.key === "F12" || e.keyCode === 123) return stop(e);
    if (ctrl && e.shiftKey && (k === "i" || k === "j" || k === "c" || k === "k")) return stop(e);
    if (ctrl && e.altKey && (k === "i" || k === "j" || k === "u" || k === "c")) return stop(e);
    if (ctrl && (k === "u" || k === "s")) return stop(e);
    if (!admin && ctrl && (k === "p" || k === "a")) { if (!isField(e.target)) return stop(e); }
  }, true);
  // never let the app be shown inside someone else's page
  try { if (window.top !== window.self) window.top.location = window.self.location; } catch (e) {}
})();
