// Suggestions in the search box: the names in /_search.json that match what is
// typed. Without this script the box sends its text to /_search.
(function () {
  "use strict";
  var form = document.querySelector("form.search");
  if (!form || !window.fetch) return;
  var input = form.elements.q, list = document.createElement("ul");
  var places = [], state = "none", shown = [], at = -1;

  list.id = "search-names";
  list.hidden = true;
  list.setAttribute("role", "listbox");
  form.appendChild(list);
  input.autocomplete = "off";
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-controls", list.id);
  input.setAttribute("aria-expanded", "false");

  function load() {
    if (state === "asked" || state === "complete") return;
    state = "asked";
    fetch("/_search.json").then(function (r) { return r.json(); }).then(function (d) {
      places = d.places.map(function (p) {
        var title = p[2].toLowerCase();
        return { url: d.pages[p[0]][0] + (p[1] ? "#" + p[1] : ""), page: d.pages[p[0]][1],
                 title: p[2], kind: p[3], lower: title, words: title.split(/\s+/),
                 parts: title.split(/[^\p{L}\p{N}]+/u) };
      });
      state = d.complete ? "complete" : "none";
      if (document.activeElement === input) update();
    }).catch(function () { state = "none"; });
  }

  // The same order as the server's, for names alone.
  function score(p, words, all) {
    var sum = p.lower === all ? 100 : 0, name = p.kind !== "";
    for (var i = 0; i < words.length; i++) {
      var w = words[i], starts = function (x) { return x.startsWith(w); };
      if (p.words.includes(w)) sum += name ? 100 : 60;
      else if (p.parts.includes(w)) sum += name ? 80 : 60;
      else if (p.words.some(starts) || p.parts.some(starts)) sum += name ? 60 : 50;
      else if (p.lower.includes(w)) sum += name ? 40 : 30;
      else return -1;
    }
    return sum - Math.min(p.title.length, 60) / 10;
  }

  function choose(i) {
    at = i;
    Array.prototype.forEach.call(list.children, function (li, k) {
      li.setAttribute("aria-selected", k === at ? "true" : "false");
    });
    if (at >= 0) {
      input.setAttribute("aria-activedescendant", list.children[at].id);
      list.children[at].scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }

  function close() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    choose(-1);
  }

  function update() {
    var all = input.value.trim().toLowerCase(), words = all.split(/\s+/);
    shown = all === "" ? [] : places.map(function (p, i) { return [score(p, words, all), i, p]; })
      .filter(function (x) { return x[0] >= 0; })
      .sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }).slice(0, 12);
    list.textContent = "";
    shown.forEach(function (x, k) {
      var li = document.createElement("li"), a = document.createElement("a"), where = document.createElement("span");
      li.id = "search-name-" + k;
      li.setAttribute("role", "option");
      a.href = x[2].url;
      a.tabIndex = -1;
      a.textContent = x[2].title;
      where.className = "where";
      where.textContent = x[2].page === x[2].title ? "" : x[2].page;
      a.appendChild(where);
      li.appendChild(a);
      list.appendChild(li);
    });
    choose(-1);
    list.hidden = shown.length === 0;
    input.setAttribute("aria-expanded", list.hidden ? "false" : "true");
  }

  input.addEventListener("focus", function () { load(); update(); });
  input.addEventListener("input", function () { load(); update(); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Escape") close();
    else if (list.hidden) return;
    else if (e.key === "ArrowDown") choose(at + 1 < shown.length ? at + 1 : -1);
    else if (e.key === "ArrowUp") choose(at < 0 ? shown.length - 1 : at - 1);
    else if (e.key === "Enter" && at >= 0) { var url = shown[at][2].url; close(); location.href = url; }
    else return;
    e.preventDefault();
  });
  form.addEventListener("focusout", function (e) { if (!form.contains(e.relatedTarget)) close(); });
  list.addEventListener("mousedown", function (e) { e.preventDefault(); });
  list.addEventListener("click", function () { close(); });
  document.addEventListener("keydown", function (e) {
    var t = e.target;
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || t.isContentEditable
        || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    e.preventDefault();
    input.focus();
    input.select();
  });
})();
