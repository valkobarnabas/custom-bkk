/**
 * Custom BKK-style poster editor. The form edits a plain poster (model.js)
 * and poster-core.js draws it. Nothing is uploaded.
 */
(function () {
  "use strict";

  const M = window.BKKCustom;
  const Poster = window.BKKPoster;
  const KEY = "bkk-custom-poster-v1";
  const editor = document.getElementById("editor");
  const sheet = document.getElementById("sheet");
  const metaEl = document.getElementById("meta");
  const errEl = document.getElementById("err");
  const fileJson = document.getElementById("file-json");
  const fileLogo = document.getElementById("file-logo");
  const fileMark = document.getElementById("file-mark");

  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  let state = loadLocal() || M.sample();
  let armed = null;
  let timer = null;
  let fontDataCss = null;

  function loadLocal() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      return M.normalize(JSON.parse(raw));
    } catch (e) {
      return null;
    }
  }
  function saveLocal() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: 1, poster: state }));
    } catch (e) {
      try {
        const copy = JSON.parse(JSON.stringify(state));
        if (copy.qr) copy.qr.logo = null;
        copy.mark = null;
        localStorage.setItem(KEY, JSON.stringify({ version: 1, poster: copy }));
      } catch (e2) {
        /* the poster still works for this visit */
      }
    }
  }

  function setPath(obj, path, value) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) cur = cur[keyOf(parts[i])];
    cur[keyOf(parts[parts.length - 1])] = value;
  }
  function getPath(obj, path) {
    return path.split(".").reduce((cur, k) => (cur == null ? cur : cur[keyOf(k)]), obj);
  }
  function keyOf(k) {
    return /^\d+$/.test(k) ? Number(k) : k;
  }

  function qrBits(text) {
    const qr = window.qrcode(0, "Q");
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let bits = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) bits += qr.isDark(r, c) ? "1" : "0";
    return bits;
  }

  function showErr(msg) {
    errEl.hidden = !msg;
    errEl.textContent = msg || "";
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(paint, 50);
  }

  function paint() {
    saveLocal();
    let bits = null;
    try {
      if (state.qr && state.qr.on && String(state.qr.url || "").trim()) bits = qrBits(String(state.qr.url).trim());
      const built = M.toCfg(state, bits);
      const opts = M.renderOpts(state, built.uw);
      if (state.qr && state.qr.on && state.qr.logo) opts.logo = state.qr.logo;
      if (state.mark) {
        opts.mark = state.mark;
        opts.markRatio = state.markRatio;
      }
      const res = Poster.render(built.cfg, opts);
      sheet.innerHTML = res.svg;
      const pct = res.info.scale < 0.995 ? `, ${Math.round(res.info.scale * 100)}%` : "";
      metaEl.textContent = `${res.info.pageIn}${pct}`;
      showErr("");
    } catch (err) {
      showErr(err && err.message ? err.message : String(err));
    }
  }

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function slug() {
    const route = (state.routes[0] && state.routes[0].label) || "route";
    return `${route}-${state.stopId || "stop"}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "poster";
  }
  async function embeddedFontCss() {
    if (fontDataCss) return fontDataCss;
    const files = Object.keys(Poster.METRICS).map((k) => Poster.METRICS[k].file);
    const uris = {};
    await Promise.all(
      files.map(async (f) => {
        const res = await fetch("fonts/" + f);
        const buf = await res.blob();
        uris[f] = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(buf);
        });
      })
    );
    fontDataCss = Poster.fontFaceCss((f) => uris[f]);
    return fontDataCss;
  }
  async function exportPoster(kind) {
    try {
      const bits = state.qr && state.qr.on && String(state.qr.url || "").trim() ? qrBits(String(state.qr.url).trim()) : null;
      const built = M.toCfg(state, bits);
      const opts = M.renderOpts(state, built.uw);
      opts.fontCss = await embeddedFontCss();
      if (state.qr && state.qr.on && state.qr.logo) opts.logo = state.qr.logo;
      if (state.mark) {
        opts.mark = state.mark;
        opts.markRatio = state.markRatio;
      }
      const res = Poster.render(built.cfg, opts);
      res.svg = res.svg.replace(/ data-e="[^"]*"/g, "");
      const base = slug();
      if (kind === "svg") download(base + ".svg", res.svg, "image/svg+xml");
      else if (kind === "html") download(base + ".html", Poster.htmlDocument(res, opts.fontCss), "text/html");
      else {
        const doc = Poster.htmlDocument(res, opts.fontCss).replace(
          "</body>",
          "<script>document.fonts.ready.then(function(){setTimeout(function(){window.print()},250)})<\/script></body>"
        );
        const url = URL.createObjectURL(new Blob([doc], { type: "text/html" }));
        const w = window.open(url, "_blank");
        if (!w) download(base + ".html", doc, "text/html");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      showErr("");
    } catch (err) {
      showErr(err && err.message ? err.message : String(err));
    }
  }

  // ---------------------------------------------------------------- form
  const pct = (n) => String(Math.round((Number(n) || 1) * 100));
  function field(label, inner) {
    return `<label class="field"><span>${label}</span>${inner}</label>`;
  }
  function textInput(path, value, extra) {
    return `<input type="text" data-bind="${path}" value="${esc(value)}"${extra || ""} />`;
  }

  function toolsHtml() {
    return (
      `<div class="tools">` +
      `<button type="button" data-act="sample" data-arm="sample">Load sample</button>` +
      `<button type="button" data-act="blank" data-arm="blank">New poster</button>` +
      `<button type="button" data-act="open-json">Open JSON</button>` +
      `<button type="button" data-act="save-json">Save JSON</button>` +
      `</div>` +
      `<p class="saved">Saved in this browser. Use Save JSON to keep a copy.</p>`
    );
  }

  function identityHtml() {
    const routes = state.routes
      .map((r, i) => {
        return (
          `<div class="inline route-line" data-route-row="${r.id}">` +
          textInput(`routes.${i}.label`, r.label, ` data-route-id="${r.id}" data-live="label" aria-label="Route code"`) +
          `<input type="color" data-bind="routes.${i}.color" value="${esc(M.hex(r.color, "#2272B5"))}" aria-label="Route color" />` +
          `<select data-bind="routes.${i}.text" aria-label="Letter color">` +
          `<option value="auto"${r.text !== "#ffffff" && r.text !== "#111111" ? " selected" : ""}>Auto text</option>` +
          `<option value="#ffffff"${r.text === "#ffffff" ? " selected" : ""}>White text</option>` +
          `<option value="#111111"${r.text === "#111111" ? " selected" : ""}>Black text</option>` +
          `</select>` +
          `<button type="button" class="icon" data-act="up" data-list="routes" data-i="${i}" aria-label="Move route up">↑</button>` +
          `<button type="button" class="icon" data-act="down" data-list="routes" data-i="${i}" aria-label="Move route down">↓</button>` +
          `<button type="button" class="icon danger" data-act="del-route" data-i="${i}" aria-label="Remove route" ${state.routes.length < 2 ? "disabled" : ""}>×</button>` +
          `</div>`
        );
      })
      .join("");
    return (
      `<details class="sec" data-sec="identity">` +
      `<summary>Stop and routes</summary>` +
      field("Stop name", textInput("stopName", state.stopName)) +
      `<div class="pair">` +
      field("Stop number", textInput("stopId", state.stopId)) +
      field("On the stop bar", textInput("street", state.street, ` placeholder="on eastbound Market"`)) +
      `</div>` +
      `<p class="hint">Leave the stop number blank when this agency does not use stop numbers. None are printed.</p>` +
      `<label class="check"><input type="checkbox" data-bind="startsHere"${state.startsHere ? " checked" : ""} /> Every trip starts at this stop</label>` +
      `<p class="lbl">Agency logo</p>` +
      (state.mark
        ? `<span class="logo-row"><img src="${state.mark}" alt="" /><button type="button" data-act="clear-mark">Remove logo</button></span>`
        : `<button type="button" data-act="pick-mark">Add a logo</button>`) +
      `<p class="hint">Sits at the top left, to the left of the route squares.</p>` +
      `<p class="lbl">Route squares</p>` +
      routes +
      `<button type="button" data-act="add-route">Add route</button>` +
      `<p class="hint">The first route colors the line and the stop bar. Add another when this poster covers more than one route.</p>` +
      `</details>`
    );
  }

  function groupHtml(sIndex, g, gi) {
    const routes = (g.routes || [])
      .map((r, ri) => {
        return (
          `<span class="xfer">` +
          textInput(`stops.${sIndex}.groups.${gi}.routes.${ri}.n`, r.n, ` aria-label="Transfer route" placeholder="4"`) +
          `<input type="color" data-bind="stops.${sIndex}.groups.${gi}.routes.${ri}.c" value="${esc(M.hex(r.c, "#333366"))}" aria-label="Transfer color" />` +
          `<button type="button" class="icon danger" data-act="del-xfer" data-stop="${sIndex}" data-group="${gi}" data-i="${ri}" aria-label="Remove transfer">×</button>` +
          `</span>`
        );
      })
      .join("");
    return (
      `<div class="group">` +
          `<div class="inline">${routes}<button type="button" data-act="add-xfer" data-stop="${sIndex}" data-group="${gi}">Add transfer</button></div>` +
      `<label class="walk-lab">Walk <input type="text" inputmode="numeric" data-bind="stops.${sIndex}.groups.${gi}.walk" value="${esc(g.walk || "")}" aria-label="Walking distance, blank if the transfer is at this stop" /> <span class="walk-unit">${esc(state.walkUnit || "ft")}</span></label>` +
      `</div>`
    );
  }

  function stopHtml(s, i) {
    const groups = (s.groups || []).map((g, gi) => groupHtml(i, g, gi)).join("");
    return (
      `<article class="card" id="stop-${s.id}">` +
      `<div class="trio">` +
      field("Min", `<input type="number" min="0" step="1" data-bind="stops.${i}.min" data-kind="num" value="${esc(s.min)}" aria-label="Minutes" />`) +
      field("Next stop", textInput(`stops.${i}.name`, s.name, ` data-stop-name="${i}"`)) +
      field("Number", textInput(`stops.${i}.stopId`, s.stopId)) +
      `</div>` +
      `<div class="card-bar">` +
      `<label class="check"><input type="checkbox" data-bind="stops.${i}.terminal"${s.terminal ? " checked" : ""} /> Trips end here</label>` +
      `<span class="spacer"></span>` +
      `<button type="button" class="icon" data-act="up" data-list="stops" data-i="${i}" aria-label="Move stop up">↑</button>` +
      `<button type="button" class="icon" data-act="down" data-list="stops" data-i="${i}" aria-label="Move stop down">↓</button>` +
      `<button type="button" class="icon" data-act="dup-stop" data-i="${i}" aria-label="Duplicate stop">Dup</button>` +
      `<button type="button" class="icon danger" data-act="del-stop" data-i="${i}" aria-label="Remove stop" ${state.stops.length < 2 ? "disabled" : ""}>×</button>` +
      `</div>` +
      `<div class="end-text"${s.terminal ? "" : " hidden"}>` +
      field("End note", textInput(`stops.${i}.endText`, s.endText, ` placeholder="(Trips to *Harbor* end here)"`)) +
      `</div>` +
      `<p class="lbl">Transfers</p>` +
      groups +
      `<button type="button" data-act="add-group" data-stop="${i}">Add transfer group</button>` +
      `<p class="hint">Routes in one group are at the same place. A walk distance puts a + and the distance after that group. Leave the walk blank when the transfer is at the stop.</p>` +
      `<details class="more" data-sec="more-${s.id}">` +
      `<summary>Branch, note, other name</summary>` +
      field(
        "Where it sits",
        `<select data-bind="stops.${i}.branch">` +
          `<option value=""${s.branch ? "" : " selected"}>On the main line</option>` +
          `<option value="spur"${s.branch === "spur" ? " selected" : ""}>Side branch</option>` +
          `<option value="rejoin"${s.branch === "rejoin" ? " selected" : ""}>Side branch, then rejoins</option>` +
          `</select>`
      ) +
      `<div class="pair">` +
      field("Marker letter", textInput(`stops.${i}.marker`, s.marker, ` maxlength="2" placeholder="a"`)) +
      field("Only trips towards", textInput(`stops.${i}.markerSign`, s.markerSign, ` placeholder="MUSEUM"`)) +
      `</div>` +
      field("Note under the stop", textInput(`stops.${i}.note`, s.note, ` placeholder="(Layover: departs 4’ later)"`)) +
      `<div class="pair">` +
      field("Or this stop", textInput(`stops.${i}.alsoName`, s.alsoName)) +
      field("Its number", textInput(`stops.${i}.alsoId`, s.alsoId)) +
      `</div>` +
      field("When that other stop is used", textInput(`stops.${i}.alsoWhen`, s.alsoWhen, ` placeholder="(Evenings and weekends)"`)) +
      `</details>` +
      `</article>`
    );
  }

  function timeChip(t, bi, bli) {
    const f = M.fmtLabel(t.h, t.m);
    const press = (act, on, label, title) =>
      `<button type="button" data-act="${act}" data-tid="${t.id}" aria-pressed="${on ? "true" : "false"}" title="${title}">${label}</button>`;
    return (
      `<span class="time${f.pm ? " pm" : ""}" data-tid="${t.id}">` +
      `<span class="time-label">${esc(f.label)}</span>` +
      press("pm", f.pm, f.pm ? "PM" : "AM", f.pm ? "Afternoon" : "Morning") +
      press("star", t.star === 1, "*", "Asterisk") +
      press("sect", t.star === 2, "§", "Section sign") +
      press("under", t.under, "U", "Underline") +
      press("paren", t.paren, "()", "Parentheses") +
      `<button type="button" class="icon danger" data-act="del-time" data-tid="${t.id}" aria-label="Remove time">×</button>` +
      `</span>`
    );
  }

  function blockHtml(bl, bi, bli) {
    const chips = (bl.times || []).map((t) => timeChip(t, bi, bli)).join("");
    return (
      `<div class="card" id="block-${bl.id}">` +
      field("Day heading", textInput(`bands.${bi}.blocks.${bli}.label`, bl.label)) +
      `<div class="times" data-times="${bi}:${bli}">${chips}</div>` +
      `<div class="add-row">` +
      `<input type="text" data-addtimes="${bi}:${bli}" placeholder="6:33, 7:04pm, (9:20), 5:14*" aria-label="Times to add" />` +
      `<button type="button" data-act="add-times" data-band="${bi}" data-block="${bli}">Add</button>` +
      `</div>` +
      field("Note under these times", `<textarea data-bind="bands.${bi}.blocks.${bli}.notes">${esc(bl.notes || "")}</textarea>`) +
      `<button type="button" class="danger" data-act="del-block" data-band="${bi}" data-block="${bli}" ${state.bands[bi].blocks.length < 2 ? "disabled" : ""}>Remove this day</button>` +
      `</div>`
    );
  }

  function bandHtml(b, i) {
    const reachOpts = state.stops
      .map((s, si) => `<option value="${si}"${Number(b.reach) === si ? " selected" : ""}>${si + 1}. ${esc(s.name || "Stop")}</option>`)
      .join("");
    const routes = state.routes
      .map((r) => {
        const on = (b.routeIds || []).includes(r.id);
        return `<label class="check"><input type="checkbox" data-act="band-route" data-band="${i}" data-route="${r.id}"${on ? " checked" : ""} /> <span data-route-name="${r.id}">${esc(r.label)}</span></label>`;
      })
      .join("");
    const blocks = (b.blocks || []).map((bl, bli) => blockHtml(bl, i, bli)).join("");
    return (
      `<article class="card" id="band-${b.id}">` +
      `<div class="card-bar"><strong>Band ${i + 1}</strong><span class="spacer"></span>` +
      `<button type="button" class="icon" data-act="up" data-list="bands" data-i="${i}" aria-label="Move band up">↑</button>` +
      `<button type="button" class="icon" data-act="down" data-list="bands" data-i="${i}" aria-label="Move band down">↓</button>` +
      `<button type="button" class="icon danger" data-act="del-band" data-i="${i}" aria-label="Remove band" ${state.bands.length < 2 ? "disabled" : ""}>×</button>` +
      `</div>` +
      field("Header title", textInput(`bands.${i}.title`, b.title)) +
      `<div class="pair">` +
      field("Sign on the band", textInput(`bands.${i}.sign`, b.sign)) +
      field("Band color", `<input type="color" data-bind="bands.${i}.color" value="${esc(M.hex(b.color, "#2272B5"))}" aria-label="Band color" />`) +
      `</div>` +
      field("Heading", textInput(`bands.${i}.heading`, b.heading, ` placeholder="Eastbound towards"`)) +
      `<p class="lbl">Route squares on this band</p><div class="checks">${routes}</div>` +
      field("Trips go as far as", `<select data-bind="bands.${i}.reach" data-kind="num">${reachOpts}</select>`) +
      field("Note under this band", `<textarea data-bind="bands.${i}.notes">${esc(b.notes || "")}</textarea>`) +
      blocks +
      `<button type="button" data-act="add-block" data-band="${i}">Add a day</button>` +
      `</article>`
    );
  }

  function legendHtml() {
    const L = state.legend;
    return (
      `<details class="sec" data-sec="legend">` +
      `<summary>Key and notes</summary>` +
      `<p class="hint">Notes under a day explain asterisks and section signs. The lines here are the key at the bottom of the timetable. Wrap a destination in *asterisks* in an end note to make it bold.</p>` +
      field("Minutes line", textInput("legend.minutes", L.minutes)) +
      field("Transfer line", textInput("legend.transfer", L.transfer)) +
      field("Walk line", textInput("legend.walk", L.walk)) +
      field("Parentheses line", textInput("legend.paren", L.paren)) +
      field("Side-branch line", textInput("legend.onlyTrips", L.onlyTrips)) +
      field("Extra key lines", `<textarea data-bind="legend.extra" placeholder="* Runs on Fridays only.">${esc(L.extra || "")}</textarea>`) +
      `</details>`
    );
  }

  function footerHtml() {
    const b = state.brand;
    const n = state.notice;
    const q = state.qr;
    const logo = q.logo
      ? `<span class="logo-row"><img src="${q.logo}" alt="" /><button type="button" data-act="clear-logo">Remove logo</button></span>`
      : `<button type="button" data-act="pick-logo">Add a logo in the QR code</button>`;
    return (
      `<details class="sec" data-sec="footer">` +
      `<summary>Footer, key bar, and QR code</summary>` +
      field("Agency", textInput("brand.name", b.name)) +
      field("Website", textInput("brand.url", b.url)) +
      `<div class="pair">` +
      field("Phone", textInput("brand.phone", b.phone)) +
      field("Email", textInput("brand.email", b.email)) +
      `</div>` +
      `<div class="pair">` +
      field("Yellow bar", textInput("notice.title", n.title)) +
      field("Yellow bar link", textInput("notice.url", n.url)) +
      `</div>` +
      field("Fine print", `<textarea data-bind="disclaimer.0">${esc(state.disclaimer[0] || "")}</textarea>`) +
      field("Fine print, second line", `<textarea data-bind="disclaimer.1">${esc(state.disclaimer[1] || "")}</textarea>`) +
      `<div class="pair">` +
      field("Valid from", textInput("validFrom", state.validFrom, ` placeholder="March 1, 2026"`)) +
      field("Valid until", textInput("validTo", state.validTo, ` placeholder="August 31, 2026"`)) +
      `</div>` +
      field("Vertical source line", textInput("source", state.source)) +
      `<label class="check"><input type="checkbox" data-bind="opts.noSource" data-invert="1"${state.opts.noSource ? "" : " checked"} /> Show the vertical source line</label>` +
      `<label class="check"><input type="checkbox" data-bind="opts.validFromOnly"${state.opts.validFromOnly ? " checked" : ""} /> Validity line says only “Valid from”, with no end date</label>` +
      field(
        "Walking distances",
        `<select data-bind="walkUnit"><option value="ft"${state.walkUnit !== "m" ? " selected" : ""}>Feet</option><option value="m"${state.walkUnit === "m" ? " selected" : ""}>Meters</option></select>`
      ) +
      `<label class="check"><input type="checkbox" data-bind="qr.on"${q.on ? " checked" : ""} /> QR code</label>` +
      field("QR link", textInput("qr.url", q.url, ` placeholder="https://..."`)) +
      field("QR caption", textInput("qr.caption", q.caption, ` placeholder="LIVE DEPARTURES"`)) +
      logo +
      `<p class="hint">Leave the QR box unticked for no code. A logo sits in the middle of the code; leave it off for a plain code.</p>` +
      `</details>`
    );
  }

  function typeHtml() {
    const sliders = [
      ["names", "Stop names", 70, 150],
      ["minutes", "Minutes", 70, 150],
      ["times", "Departure times", 70, 140],
      ["title", "Title", 70, 140],
    ]
      .map(([key, label, min, max]) => {
        const v = pct(state.sizes[key]);
        return `<label class="size">${label} <input type="range" data-bind="sizes.${key}" data-kind="factor" min="${min}" max="${max}" step="5" value="${v}" /> <output>${v}%</output></label>`;
      })
      .join("");
    const o = state.opts;
    const box = (path, on, label) =>
      `<label class="check"><input type="checkbox" data-bind="${path}"${on ? " checked" : ""} /> ${label}</label>`;
    return (
      `<details class="sec" data-sec="type">` +
      `<summary>Type size and page</summary>` +
      sliders +
      box("opts.letter", o.letter, "Fit on one US Letter page") +
      box("opts.landscape", o.landscape, "Landscape letter") +
      box("opts.stretch", o.stretch, "Stretch the route line down the page") +
      box("opts.bandRoutes", o.bandRoutes, "Route square on every band, even with one route") +
      box("opts.noIds", o.noIds, "No stop numbers on the diagram") +
      box("opts.plain", o.plain, "Plain transfers: no + and no walking distances") +
      box("opts.bw", o.bw, "Black and white") +
      `<p class="hint">Plain transfers draws nearby routes as outlined squares and changes the transfer line in the key.</p>` +
      `</details>`
    );
  }

  function formHtml() {
    return (
      `<h1>Custom poster</h1>` +
      `<p class="intro">A BKK-style stop poster for any line in any city. Set the colors, the stops, the transfers, the times, and the words.</p>` +
      toolsHtml() +
      identityHtml() +
      `<details class="sec" data-sec="stops"><summary>Next stops</summary>` +
      state.stops.map(stopHtml).join("") +
      `<button type="button" data-act="add-stop">Add stop</button></details>` +
      `<details class="sec" data-sec="bands"><summary>Headings and bands</summary>` +
      `<p class="hint">Each band is one destination: a title in the header, a colored bar, and its departure times. The title that goes farthest is the large one.</p>` +
      state.bands.map(bandHtml).join("") +
      `<button type="button" data-act="add-band">Add a band</button></details>` +
      legendHtml() +
      footerHtml() +
      typeHtml()
    );
  }

  function captureOpen() {
    const nodes = [...editor.querySelectorAll("details[data-sec]")];
    if (!nodes.length) return null;
    return new Set(nodes.filter((d) => d.open).map((d) => d.dataset.sec));
  }
  function applyOpen(prev) {
    const defaults = new Set(["identity", "stops", "bands", "legend", "footer", "type"]);
    const use = prev || defaults;
    editor.querySelectorAll("details[data-sec]").forEach((d) => {
      d.open = use.has(d.dataset.sec);
    });
  }
  function rerender(focus) {
    const prev = captureOpen();
    const top = editor.scrollTop;
    editor.innerHTML = formHtml();
    applyOpen(prev);
    if (focus) {
      const el = editor.querySelector(focus);
      if (el) el.scrollIntoView({ block: "nearest" });
    } else editor.scrollTop = top;
  }

  function repaintTimes(bi, bli) {
    const host = editor.querySelector(`[data-times="${bi}:${bli}"]`);
    const bl = state.bands[bi] && state.bands[bi].blocks[bli];
    if (!host || !bl) return;
    bl.times = M.sortTimes(bl.times);
    host.innerHTML = bl.times.map((t) => timeChip(t, bi, bli)).join("");
  }
  function findTime(id) {
    for (const b of state.bands) for (const bl of b.blocks) for (const t of bl.times) if (t.id === id) return t;
    return null;
  }
  function syncTime(t) {
    const chip = editor.querySelector(`.time[data-tid="${t.id}"]`);
    if (!chip) return;
    const f = M.fmtLabel(t.h, t.m);
    chip.classList.toggle("pm", f.pm);
    const label = chip.querySelector(".time-label");
    if (label) label.textContent = f.label;
    const set = (act, on) => {
      const btn = chip.querySelector(`[data-act="${act}"]`);
      if (btn) btn.setAttribute("aria-pressed", on ? "true" : "false");
    };
    set("pm", f.pm);
    const pmBtn = chip.querySelector(`[data-act="pm"]`);
    if (pmBtn) {
      pmBtn.textContent = f.pm ? "PM" : "AM";
      pmBtn.title = f.pm ? "Afternoon" : "Morning";
    }
    set("star", t.star === 1);
    set("sect", t.star === 2);
    set("under", !!t.under);
    set("paren", !!t.paren);
  }

  function onField(e) {
    const el = e.target.closest("[data-bind]");
    if (!el || !editor.contains(el)) return;
    const path = el.dataset.bind;
    const prev = getPath(state, path);
    let value = el.type === "checkbox" ? el.checked : el.value;
    if (el.dataset.invert) value = !el.checked;
    if (el.dataset.kind === "num") value = el.value === "" ? 0 : Number(el.value);
    if (el.dataset.kind === "factor") {
      value = Number(el.value) / 100;
      const out = el.parentElement && el.parentElement.querySelector("output");
      if (out) out.textContent = el.value + "%";
    }
    if (path.endsWith(".title")) {
      const band = getPath(state, path.replace(/\.title$/, ""));
      if (band && (!band.sign || band.sign === String(prev || "").toUpperCase())) {
        band.sign = String(value || "").toUpperCase();
        const sign = editor.querySelector(`[data-bind="${path.replace(/\.title$/, ".sign")}"]`);
        if (sign && document.activeElement !== sign) sign.value = band.sign;
      }
    }
    setPath(state, path, value);
    if (el.dataset.live === "label") {
      editor.querySelectorAll(`[data-route-name="${el.dataset.routeId}"]`).forEach((n) => {
        n.textContent = el.value || "—";
      });
    }
    if (path === "walkUnit") editor.querySelectorAll(".walk-unit").forEach((n) => (n.textContent = value || "ft"));
    if (el.dataset.stopName != null) {
      editor.querySelectorAll('select[data-bind$=".reach"]').forEach((sel) => {
        const opt = sel.querySelector(`option[value="${el.dataset.stopName}"]`);
        if (opt) opt.textContent = `${Number(el.dataset.stopName) + 1}. ${el.value || "Stop"}`;
      });
    }
    if (path.endsWith(".terminal")) {
      const box = el.closest("article");
      const end = box && box.querySelector(".end-text");
      if (end) end.hidden = !el.checked;
      if (el.checked) {
        const m = path.match(/^stops\.(\d+)\.terminal$/);
        const s = m && state.stops[Number(m[1])];
        if (s && !s.endText) {
          s.endText = `(Trips to *${s.name || "the end"}* end here)`;
          const input = box.querySelector(`[data-bind="stops.${m[1]}.endText"]`);
          if (input) input.value = s.endText;
        }
      }
    }
    schedule();
  }

  function addTimesFrom(bi, bli) {
    const input = editor.querySelector(`[data-addtimes="${bi}:${bli}"]`);
    if (!input) return;
    const parsed = M.parseTimes(input.value);
    if (!parsed.length) {
      showErr("No times in that text. Try 6:33, 7:04pm, (9:20), or 5:14*.");
      return;
    }
    const bl = state.bands[bi].blocks[bli];
    bl.times = bl.times.concat(parsed);
    input.value = "";
    repaintTimes(bi, bli);
    showErr("");
    schedule();
  }

  function freshen(o) {
    const copy = JSON.parse(JSON.stringify(o));
    const walk = (node) => {
      if (Array.isArray(node)) node.forEach(walk);
      else if (node && typeof node === "object") {
        if (Object.prototype.hasOwnProperty.call(node, "id")) node.id = M.uid();
        Object.keys(node).forEach((k) => walk(node[k]));
      }
    };
    walk(copy);
    return copy;
  }

  function remapReachDelete(i) {
    for (const b of state.bands) {
      if (Number(b.reach) === i) b.reach = Math.max(0, i - 1);
      else if (Number(b.reach) > i) b.reach -= 1;
    }
  }
  function remapReachSwap(i, j) {
    for (const b of state.bands) {
      if (Number(b.reach) === i) b.reach = j;
      else if (Number(b.reach) === j) b.reach = i;
    }
  }

  function move(list, i, dir, name) {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const [row] = list.splice(i, 1);
    list.splice(j, 0, row);
    if (name === "stops") remapReachSwap(i, j);
    rerender(name === "stops" ? `#stop-${row.id}` : name === "bands" ? `#band-${row.id}` : null);
    schedule();
  }

  function confirmArm(btn) {
    const key = btn.dataset.arm;
    if (armed !== key) {
      armed = key;
      const prev = btn.textContent;
      btn.textContent = "Replace the poster?";
      setTimeout(() => {
        if (armed === key && btn.isConnected) btn.textContent = prev;
        if (armed === key) armed = null;
      }, 2500);
      return false;
    }
    armed = null;
    return true;
  }

  editor.addEventListener("input", onField);
  editor.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.act === "band-route") {
      const band = state.bands[Number(el.dataset.band)];
      const id = el.dataset.route;
      if (!band) return;
      if (el.checked) {
        if (!band.routeIds.includes(id)) band.routeIds.push(id);
      } else band.routeIds = band.routeIds.filter((x) => x !== id);
      schedule();
      return;
    }
    if (el.matches("select, input[type=checkbox]")) onField(e);
  });

  editor.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const input = e.target.closest("[data-addtimes]");
    if (!input) return;
    e.preventDefault();
    const [bi, bli] = input.dataset.addtimes.split(":").map(Number);
    addTimesFrom(bi, bli);
  });

  editor.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn || btn.disabled) return;
    const act = btn.dataset.act;
    const i = Number(btn.dataset.i);
    if (act === "sample" || act === "blank") {
      if (!confirmArm(btn)) return;
      state = act === "sample" ? M.sample() : M.blank();
      editor.innerHTML = "";
      rerender();
      schedule();
      return;
    }
    if (act === "open-json") {
      fileJson.click();
      return;
    }
    if (act === "save-json") {
      download(slug() + ".json", JSON.stringify({ version: 1, poster: state }, null, 2), "application/json");
      return;
    }
    if (act === "add-route") {
      const r = M.route(String(state.routes.length + 1), "#333366");
      state.routes.push(r);
      for (const b of state.bands) if (!b.routeIds.includes(r.id)) b.routeIds.push(r.id);
      rerender(`[data-route-row="${r.id}"] input`);
      schedule();
      return;
    }
    if (act === "del-route" && state.routes.length > 1) {
      const id = state.routes[i].id;
      state.routes.splice(i, 1);
      for (const b of state.bands) b.routeIds = b.routeIds.filter((x) => x !== id);
      rerender();
      schedule();
      return;
    }
    if (act === "add-stop") {
      const prev = state.stops[state.stops.length - 1];
      const s = M.stop({ min: prev ? Number(prev.min) + 2 : 1, name: "New stop" });
      state.stops.push(s);
      rerender(`#stop-${s.id}`);
      schedule();
      return;
    }
    if (act === "dup-stop") {
      const copy = freshen(state.stops[i]);
      state.stops.splice(i + 1, 0, copy);
      for (const b of state.bands) if (Number(b.reach) > i) b.reach = Number(b.reach) + 1;
      rerender(`#stop-${copy.id}`);
      schedule();
      return;
    }
    if (act === "del-stop" && state.stops.length > 1) {
      state.stops.splice(i, 1);
      remapReachDelete(i);
      rerender();
      schedule();
      return;
    }
    if (act === "add-group") {
      const s = state.stops[Number(btn.dataset.stop)];
      s.groups.push(M.group());
      rerender(`#stop-${s.id}`);
      schedule();
      return;
    }
    if (act === "add-xfer") {
      const s = state.stops[Number(btn.dataset.stop)];
      s.groups[Number(btn.dataset.group)].routes.push(M.xfer());
      rerender(`#stop-${s.id}`);
      schedule();
      return;
    }
    if (act === "del-xfer") {
      const s = state.stops[Number(btn.dataset.stop)];
      const g = s.groups[Number(btn.dataset.group)];
      g.routes.splice(i, 1);
      if (!g.routes.length) s.groups.splice(Number(btn.dataset.group), 1);
      rerender(`#stop-${s.id}`);
      schedule();
      return;
    }
    if (act === "add-band") {
      const b = M.band({
        routeIds: state.routes.map((r) => r.id),
        color: state.routes[0] ? state.routes[0].color : "#2272B5",
        reach: Math.max(0, state.stops.length - 1),
        heading: "Towards",
      });
      state.bands.push(b);
      rerender(`#band-${b.id}`);
      schedule();
      return;
    }
    if (act === "del-band" && state.bands.length > 1) {
      state.bands.splice(i, 1);
      rerender();
      schedule();
      return;
    }
    if (act === "add-block") {
      const b = state.bands[Number(btn.dataset.band)];
      const bl = M.block();
      b.blocks.push(bl);
      rerender(`#block-${bl.id}`);
      schedule();
      return;
    }
    if (act === "del-block") {
      const b = state.bands[Number(btn.dataset.band)];
      if (b.blocks.length < 2) return;
      b.blocks.splice(Number(btn.dataset.block), 1);
      rerender(`#band-${b.id}`);
      schedule();
      return;
    }
    if (act === "add-times") {
      addTimesFrom(Number(btn.dataset.band), Number(btn.dataset.block));
      return;
    }
    if (act === "del-time") {
      const t = findTime(btn.dataset.tid);
      if (!t) return;
      for (const b of state.bands) for (const bl of b.blocks) bl.times = bl.times.filter((x) => x !== t);
      const chip = editor.querySelector(`.time[data-tid="${btn.dataset.tid}"]`);
      if (chip) chip.remove();
      schedule();
      return;
    }
    if (act === "pm" || act === "star" || act === "sect" || act === "under" || act === "paren") {
      const t = findTime(btn.dataset.tid);
      if (!t) return;
      if (act === "pm") t.h = (Number(t.h) || 0) + (M.fmtLabel(t.h, t.m).pm ? -12 : 12);
      else if (act === "star") t.star = t.star === 1 ? 0 : 1;
      else if (act === "sect") t.star = t.star === 2 ? 0 : 2;
      else if (act === "under") t.under = !t.under;
      else t.paren = !t.paren;
      if (act === "pm") {
        for (let bi = 0; bi < state.bands.length; bi++) {
          const bli = state.bands[bi].blocks.findIndex((bl) => bl.times.includes(t));
          if (bli >= 0) repaintTimes(bi, bli);
        }
      } else syncTime(t);
      schedule();
      return;
    }
    if (act === "pick-logo") {
      fileLogo.click();
      return;
    }
    if (act === "clear-logo") {
      state.qr.logo = null;
      rerender();
      schedule();
      return;
    }
    if (act === "pick-mark") {
      fileMark.click();
      return;
    }
    if (act === "clear-mark") {
      state.mark = null;
      rerender();
      schedule();
      return;
    }
    if (act === "up" || act === "down") {
      const list = state[btn.dataset.list];
      move(list, i, act === "up" ? -1 : 1, btn.dataset.list);
    }
  });

  sheet.addEventListener("click", (e) => {
    const el = e.target.closest("[data-e]");
    if (!el) return;
    const key = el.getAttribute("data-e") || "";
    if (!key.startsWith("uw:")) return;
    e.preventDefault();
    const [j, bi, k] = key.slice(3).split("|").map(Number);
    const vis = M.visible(state);
    const t = vis[j] && vis[j].blocks[bi] && vis[j].blocks[bi].times[k];
    if (!t) return;
    if (e.shiftKey) t.paren = !t.paren;
    else if (e.ctrlKey || e.metaKey) t.under = !t.under;
    else t.star = t.star === 1 ? 2 : t.star === 2 ? 0 : 1;
    syncTime(t);
    schedule();
  });

  document.getElementById("preview-bar").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    exportPoster(btn.dataset.act);
  });

  fileJson.addEventListener("change", () => {
    const file = fileJson.files && fileJson.files[0];
    fileJson.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        state = M.normalize(JSON.parse(String(reader.result)));
        editor.innerHTML = "";
        rerender();
        schedule();
        showErr("");
      } catch (err) {
        showErr(err && err.message ? err.message : "Could not read that file.");
      }
    };
    reader.readAsText(file);
  });

  function readImageFile(file, max, done) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      done(c.toDataURL("image/png"), c.width / c.height);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      showErr("Could not read that image.");
    };
    img.src = url;
  }
  fileLogo.addEventListener("change", () => {
    const file = fileLogo.files && fileLogo.files[0];
    fileLogo.value = "";
    if (!file) return;
    readImageFile(file, 128, (uri) => {
      state.qr.logo = uri;
      state.qr.on = true;
      rerender();
      schedule();
    });
  });
  fileMark.addEventListener("change", () => {
    const file = fileMark.files && fileMark.files[0];
    fileMark.value = "";
    if (!file) return;
    readImageFile(file, 256, (uri, ratio) => {
      state.mark = uri;
      state.markRatio = ratio;
      rerender();
      schedule();
    });
  });

  const st = document.createElement("style");
  st.textContent = Poster.fontFaceCss((f) => "fonts/" + f);
  document.head.appendChild(st);
  rerender();
  paint();
})();
