/**
 * Poster description for the custom editor. No DOM and no GTFS: a plain
 * object in, the cfg poster-core.js already knows how to draw out.
 *
 *   const { cfg, uw } = BKKCustom.toCfg(state, qrBits);
 *   BKKPoster.render(cfg, BKKCustom.renderOpts(state, uw));
 */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.BKKCustom = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function uid() {
    return Math.random().toString(36).slice(2, 10);
  }

  function contrast(hex) {
    const h = String(hex || "#000000").replace("#", "");
    const full = (h.length === 3 ? h.replace(/./g, "$&$&") : h).padEnd(6, "0").slice(0, 6);
    const lin = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const r = lin(parseInt(full.slice(0, 2), 16) / 255);
    const g = lin(parseInt(full.slice(2, 4), 16) / 255);
    const b = lin(parseInt(full.slice(4, 6), 16) / 255);
    const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return L > 0.62 ? "#111111" : "#ffffff";
  }

  function hex(color, fallback) {
    const s = String(color || "").trim();
    const m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return fallback;
    const h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1];
    return "#" + h.toLowerCase();
  }

  function route(label, color) {
    return { id: uid(), label: label || "1", color: hex(color, "#2272B5"), text: "auto" };
  }
  function xfer(n, c) {
    return { id: uid(), n: n || "", c: hex(c, "#333366") };
  }
  function group(routes, walk) {
    return { id: uid(), routes: routes && routes.length ? routes : [xfer()], walk: walk == null ? "" : String(walk) };
  }
  function stop(o) {
    o = o || {};
    return {
      id: uid(),
      min: o.min == null ? 1 : o.min,
      name: o.name || "New stop",
      stopId: o.stopId || "",
      branch: o.branch || "",
      terminal: !!o.terminal,
      endText: o.endText || "",
      note: o.note || "",
      marker: o.marker || "",
      markerSign: o.markerSign || "",
      alsoName: o.alsoName || "",
      alsoId: o.alsoId || "",
      alsoWhen: o.alsoWhen || "",
      groups: o.groups || [],
    };
  }
  function time(h, m, flags) {
    flags = flags || {};
    return {
      id: uid(),
      h: Number(h) || 0,
      m: Number(m) || 0,
      star: flags.star || 0,
      under: !!flags.under,
      paren: !!flags.paren,
    };
  }
  function block(label, times, notes) {
    return { id: uid(), label: label || "Monday\u2013Friday", notes: notes || "", times: times || [] };
  }
  function band(o) {
    o = o || {};
    return {
      id: uid(),
      title: o.title || "Destination",
      sign: o.sign || "DESTINATION",
      heading: o.heading || "Towards",
      color: hex(o.color, "#2272B5"),
      routeIds: o.routeIds ? o.routeIds.slice() : [],
      reach: o.reach == null ? 0 : o.reach,
      notes: o.notes || "",
      blocks: o.blocks || [block()],
    };
  }

  function blank() {
    const r = route("1", "#2272B5");
    return {
      stopName: "Main at 1st",
      stopId: "100",
      street: "on eastbound Main",
      startsHere: false,
      routes: [r],
      stops: [
        stop({ min: 2, name: "Main at 3rd", stopId: "110" }),
        stop({ min: 5, name: "Main at 6th", stopId: "120" }),
        stop({ min: 8, name: "Central Station", stopId: "200", terminal: true, endText: "(Trips to *Central Station* end here)" }),
      ],
      bands: [
        band({
          title: "Central Station",
          sign: "CENTRAL STATION",
          heading: "Eastbound towards",
          color: r.color,
          routeIds: [r.id],
          reach: 2,
          blocks: [block("Monday\u2013Friday", [time(7, 0), time(7, 30), time(8, 0), time(12, 15), time(17, 0)])],
        }),
      ],
      brand: { name: "City Transit", url: "example.com/transit", phone: "", email: "" },
      notice: { title: "Check for detours and holidays", url: "example.com/transit" },
      disclaimer: [
        "This is a citizen-made poster, not an official transit bulletin.",
        "Times are for information only. Please arrive a few minutes early.",
      ],
      validFrom: "",
      validTo: "",
      source: "",
      walkUnit: "ft",
      legend: {
        minutes: "Minutes of ride time from this stop",
        transfer: "Transfer to other routes at the listed stop",
        walk: "Walk to a nearby stop for this route",
        paren: "Trip runs only at the times in parentheses",
        onlyTrips: "Only trips towards",
        extra: "",
      },
      qr: { on: false, url: "", caption: "LIVE DEPARTURES", logo: null },
      mark: null,
      markRatio: 1,
      sizes: { names: 1, minutes: 1, times: 1, title: 1 },
      opts: {
        letter: true,
        landscape: false,
        plain: false,
        noIds: false,
        bandRoutes: true,
        stretch: true,
        bw: false,
        noSource: true,
        validFromOnly: false,
      },
    };
  }

  /** A filled-in example so the page is a poster the moment it opens. */
  function sample() {
    const r12 = route("12", "#2272B5");
    return {
      stopName: "Market at 3rd",
      stopId: "410",
      street: "on eastbound Market",
      startsHere: false,
      routes: [r12],
      stops: [
        stop({
          min: 2,
          name: "Market at 5th",
          stopId: "411",
          groups: [group([xfer("4", "#80BC00"), xfer("18", "#333366")])],
        }),
        stop({ min: 5, name: "Market at 8th", stopId: "418" }),
        stop({
          min: 7,
          name: "Center at Market",
          stopId: "220",
          groups: [group([xfer("4", "#80BC00")]), group([xfer("9", "#EE3325")], "80")],
        }),
        stop({
          min: 9,
          name: "Center at Museum",
          stopId: "250",
          terminal: true,
          endText: "(Trips to *Museum* end here)",
        }),
        stop({
          min: 12,
          name: "Harbor Terminal",
          stopId: "500",
          terminal: true,
          endText: "(Trips to *Harbor via Center* end here)",
          groups: [group([xfer("7", "#E87722")])],
        }),
      ],
      bands: [
        band({
          title: "Harbor via Center",
          sign: "HARBOR VIA CENTER",
          heading: "Eastbound towards",
          color: "#2272B5",
          routeIds: [r12.id],
          reach: 4,
          blocks: [
            block(
              "Monday\u2013Friday",
              [
                time(6, 33),
                time(7, 4),
                time(7, 34),
                time(8, 4),
                time(8, 34),
                time(9, 4),
                time(12, 4),
                time(13, 4),
                time(16, 4),
                time(17, 4),
                time(17, 34, { star: 1 }),
              ],
              "* Runs on Fridays only."
            ),
            block("Saturday", [time(8, 15), time(9, 15), time(10, 15), time(12, 15), time(14, 15)]),
          ],
        }),
        band({
          title: "Museum",
          sign: "MUSEUM",
          heading: "Eastbound towards",
          color: "#2272B5",
          routeIds: [r12.id],
          reach: 3,
          blocks: [block("Monday\u2013Friday", [time(8, 20), time(8, 50), time(9, 20, { paren: true }), time(9, 50)])],
        }),
      ],
      brand: {
        name: "Harbor City Transit",
        url: "harborcity.example/transit",
        phone: "(555) 010-1200",
        email: "ride@harborcity.example",
      },
      notice: { title: "Check for detours and holidays", url: "harborcity.example/transit" },
      disclaimer: [
        "This is a citizen-made poster, not an official Harbor City Transit bulletin.",
        "Times are for information only. Please arrive a few minutes early.",
      ],
      validFrom: "March 1, 2026",
      validTo: "August 31, 2026",
      source: "Source: Harbor City Transit timetable",
      walkUnit: "ft",
      legend: {
        minutes: "Minutes of ride time from this stop",
        transfer: "Transfer to other routes at the listed stop",
        walk: "Walk to a nearby stop for this route",
        paren: "Trip runs in the summer only",
        onlyTrips: "Only trips towards",
        extra: "",
      },
      qr: { on: true, url: "https://harborcity.example/transit/stop/410", caption: "LIVE DEPARTURES", logo: null },
      mark: null,
      markRatio: 1,
      sizes: { names: 1, minutes: 1, times: 1, title: 1 },
      opts: {
        letter: true,
        landscape: false,
        plain: false,
        noIds: false,
        bandRoutes: true,
        stretch: true,
        bw: false,
        noSource: false,
        validFromOnly: false,
      },
    };
  }

  function linesOf(text) {
    return String(text || "")
      .split(/\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  /** "*Harbor*" becomes a bold segment. The rest stays italic on the poster. */
  function boldSegs(text) {
    const s = String(text || "");
    const segs = [];
    const re = /\*([^*]+)\*/g;
    let last = 0;
    let m;
    while ((m = re.exec(s))) {
      if (m.index > last) segs.push({ t: s.slice(last, m.index) });
      segs.push({ t: m[1], b: true });
      last = m.index + m[0].length;
    }
    if (last < s.length) segs.push({ t: s.slice(last) });
    return segs.length ? segs : [{ t: s || "(Trips end here)" }];
  }

  function minuteKey(t) {
    let h = Number(t.h) || 0;
    if (h < 4) h += 24;
    return h * 60 + (Number(t.m) || 0);
  }
  function sortTimes(list) {
    return list.slice().sort((a, b) => minuteKey(a) - minuteKey(b) || String(a.id).localeCompare(String(b.id)));
  }

  function fmtLabel(h, m) {
    const h24 = ((Number(h) % 24) + 24) % 24;
    const roll = Number(h) >= 24 || h24 < 4;
    return { label: `${h24 % 12 || 12}:${String(Number(m) || 0).padStart(2, "0")}`, pm: h24 >= 12 && !roll };
  }

  /**
   * Paste "6:33, 7:04pm, (9:20), 5:14*".
   * A trailing * or § marks the time, _ underlines it, and parentheses wrap it.
   */
  function parseTimes(text) {
    const out = [];
    for (const raw0 of String(text || "").split(/[\s,;]+/)) {
      let raw = raw0.trim();
      if (!raw) continue;
      let paren = false;
      let star = 0;
      let under = false;
      let guard = 0;
      while (raw && guard++ < 4 && /[*§_]$/.test(raw)) {
        const ch = raw.slice(-1);
        if (ch === "*") star = 1;
        else if (ch === "§") star = 2;
        else under = true;
        raw = raw.slice(0, -1);
      }
      if (raw.startsWith("(") && raw.endsWith(")")) {
        paren = true;
        raw = raw.slice(1, -1);
      }
      const m = raw.match(/^(\d{1,2})(?::|\.)(\d{2})(am|pm)?$/i) || raw.match(/^(\d{1,2})(\d{2})(am|pm)?$/i);
      if (!m) continue;
      let h = Number(m[1]);
      const min = Number(m[2]);
      if (min > 59 || h > 27) continue;
      const ap = (m[3] || "").toLowerCase();
      if (ap === "pm" && h < 12) h += 12;
      if (ap === "am" && h === 12) h = 0;
      if (!ap && h === 24) h = 0;
      out.push(time(h, min, { star, under, paren }));
    }
    return out;
  }

  function visible(state) {
    return (state.bands || []).map((band) => ({
      band,
      blocks: (band.blocks || []).filter((b) => b.times && b.times.length),
    }));
  }

  function tileText(r) {
    return r.text && r.text !== "auto" ? r.text : contrast(r.color);
  }

  function toCfg(state, qrBits) {
    const tiles = (state.routes || [])
      .filter((r) => String(r.label || "").trim())
      .map((r) => ({
        id: r.id,
        label: String(r.label).trim(),
        color: hex(r.color, "#2272B5"),
        textColor: tileText({ text: r.text, color: hex(r.color, "#2272B5") }),
        route: String(r.label).trim(),
      }));
    if (!tiles.length) tiles.push({ id: "", label: "1", color: "#2272B5", textColor: "#ffffff", route: "1" });
    const inkFor = (color) => {
      const c = hex(color, "#333366");
      const hit = tiles.find((t) => t.color === c);
      return hit ? hit.textColor : contrast(c);
    };

    const items = (state.stops || []).map((s) => {
      const groups = (s.groups || [])
        .map((g) => ({
          routes: (g.routes || [])
            .filter((r) => String(r.n || "").trim())
            .map((r) => {
              const c = hex(r.c, "#333366");
              return { n: String(r.n).trim(), c, t: inkFor(c) };
            }),
          walk: g.walk === "" || g.walk == null || !Number(g.walk) ? null : Math.round(Number(g.walk)),
        }))
        .filter((g) => g.routes.length);
      const item = {
        min: Math.max(0, Math.round(Number(s.min) || 0)),
        name: String(s.name || "Stop"),
        id: String(s.stopId || ""),
        groups,
        note: String(s.note || ""),
        chips: [],
      };
      if (!item.id) item.noId = true;
      if (s.branch === "spur" || s.branch === "rejoin") item.lane = 1;
      if (s.branch === "rejoin") item.rejoin = true;
      if (s.alsoName) item.also = [{ name: String(s.alsoName), id: String(s.alsoId || "") }];
      if (s.alsoWhen) item.alsoWhen = String(s.alsoWhen);
      if (s.terminal) {
        item.terminal = true;
        item.endNote = boldSegs(String(s.endText || "").trim() || "(Trips end here)");
      }
      return item;
    });
    if (!items.length) throw new Error("Add at least one next stop.");
    items.forEach((it, i) => {
      if (it.lane && (i === 0 || !items[i - 1].lane)) it.spurStart = true;
    });

    const markers = [];
    (state.stops || []).forEach((s, i) => {
      const letter = String(s.marker || "").trim().slice(0, 2);
      if (!letter) return;
      items[i].marker = letter;
      if (markers.some((m) => m.letter === letter)) return;
      const sign = String(s.markerSign || "SOME TRIPS").trim() || "SOME TRIPS";
      markers.push({ key: letter, letter, signs: [sign.toUpperCase()], titles: [sign] });
    });

    const vis = visible(state);
    const uw = {};
    let parenSample = "";
    const dests = vis.map((v, j) => {
      const b = v.band;
      const chosen = tiles.filter((t) => (b.routeIds || []).includes(t.id)).map((t) => t.label);
      const use = chosen.length ? chosen : tiles.map((t) => t.label);
      const blocks = v.blocks.map((bl, bi) => {
        bl.times.forEach((t, k) => {
          if (t.paren) {
            uw[`${j}|${bi}|${k}`] = 1;
            if (!parenSample) parenSample = `(${fmtLabel(t.h, t.m).label})`;
          }
        });
        return {
          label: bl.label || "Monday\u2013Friday",
          notes: linesOf(bl.notes),
          times: bl.times.map((t) => [Number(t.h) || 0, Number(t.m) || 0, t.under ? 1 : 0, Number(t.star) || 0]),
        };
      });
      const reach = Math.max(0, Math.min(items.length - 1, Number(b.reach) || 0));
      return {
        key: b.title || b.sign || "dest" + j,
        title: b.title || b.sign || "Destination",
        sign: String(b.sign || b.title || "DESTINATION").toUpperCase(),
        heading: b.heading || "",
        direction: "",
        color: hex(b.color, tiles[0].color),
        routes: use,
        tiles: use,
        blocks,
        notes: linesOf(b.notes),
        trips: blocks.reduce((n, bl) => n + bl.times.length, 0),
        reach,
      };
    });
    if (!dests.length) throw new Error("Add a destination band.");
    if (!dests.some((d) => d.blocks.length)) throw new Error("Add at least one departure time.");

    let walkEx = null;
    for (const s of state.stops || []) {
      for (const g of s.groups || []) {
        const first = (g.routes || []).find((r) => String(r.n || "").trim());
        if (g.walk && Number(g.walk) && first) {
          const c = hex(first.c, "#333366");
          walkEx = { n: String(first.n).trim(), c, t: inkFor(c), ft: Math.round(Number(g.walk)) };
          break;
        }
      }
      if (walkEx) break;
    }
    const samples = [];
    const seenBadges = new Set();
    for (const s of state.stops || []) {
      for (const g of s.groups || []) {
        if (g.walk && Number(g.walk)) continue;
        for (const r of g.routes || []) {
          const n = String(r.n || "").trim();
          if (!n || seenBadges.has(n)) continue;
          seenBadges.add(n);
          const c = hex(r.c, "#333366");
          samples.push({ n, c, t: inkFor(c) });
          if (samples.length === 3) break;
        }
        if (samples.length === 3) break;
      }
      if (samples.length === 3) break;
    }
    if (!samples.length) tiles.slice(0, 3).forEach((t) => samples.push({ n: t.label, c: t.color, t: t.textColor }));
    if (state.opts && state.opts.plain) {
      const near = walkEx || samples[0];
      if (near) samples.push({ n: near.n, c: near.c, t: near.t, near: true, gap: true });
    }
    const legend = state.legend || {};
    const qrOn = state.qr && state.qr.on && qrBits;
    const cfg = {
      routes: tiles.map((t) => ({ label: t.label, color: t.color, textColor: t.textColor, route: t.route })),
      stopName: state.stopName || "Stop",
      stopId: state.stopId || "",
      startsHere: !!state.startsHere,
      street: state.street || "",
      qr: qrOn ? { bits: qrBits, url: state.qr.url || "", caption: state.qr.caption != null ? state.qr.caption : "" } : null,
      validFrom: state.validFrom || "",
      validTo: state.validTo || "",
      gtfs: "",
      dests,
      items,
      markers,
      endNotes: true,
      walkUnit: state.walkUnit || "ft",
      brand: {
        name: (state.brand && state.brand.name) || "",
        url: (state.brand && state.brand.url) || "",
        phone: (state.brand && state.brand.phone) || "",
        email: (state.brand && state.brand.email) || "",
      },
      notice: {
        title: (state.notice && state.notice.title) || "",
        url: (state.notice && state.notice.url) || "",
      },
      disclaimer: Array.isArray(state.disclaimer) ? state.disclaimer.slice(0, 2) : [],
      source: state.source == null ? "" : String(state.source),
      legend: {
        minutes: legend.minutes || "",
        transfer: legend.transfer || "",
        walk: legend.walk || "",
        paren: legend.paren || "",
        parenSample,
        onlyTrips: legend.onlyTrips || "",
        extra: legend.extra || "",
        samples,
        walkSample: walkEx || undefined,
      },
    };
    return { cfg, uw };
  }

  function renderOpts(state, uw) {
    const o = (state && state.opts) || {};
    const s = (state && state.sizes) || {};
    const factor = (v) => {
      const n = Number(v);
      return n > 0.3 && n < 3 ? n : 1;
    };
    return {
      fit: o.letter ? "letter" : undefined,
      orientation: o.landscape ? "landscape" : undefined,
      plainTransfers: !!o.plain,
      validFromOnly: !!o.validFromOnly,
      stretchLines: !!o.stretch,
      bw: !!o.bw,
      noSource: !!o.noSource,
      noIds: !!o.noIds || !String((state && state.stopId) || "").trim(),
      bandRoutes: !!o.bandRoutes,
      edits: {
        sizes: { names: factor(s.names), minutes: factor(s.minutes), times: factor(s.times), title: factor(s.title) },
        uw: uw || {},
      },
    };
  }

  function str(v, fallback) {
    return v == null ? fallback : String(v);
  }
  function withId(o) {
    if (!o.id) o.id = uid();
    return o;
  }

  function normalize(data) {
    const src = data && data.poster ? data.poster : data;
    if (!src || typeof src !== "object" || !Array.isArray(src.stops)) throw new Error("That file is not a poster.");
    const s = blank();
    s.stopName = str(src.stopName, s.stopName);
    s.stopId = str(src.stopId, s.stopId);
    s.street = str(src.street, "");
    s.startsHere = !!src.startsHere;
    s.walkUnit = src.walkUnit === "m" ? "m" : "ft";
    s.validFrom = str(src.validFrom, "");
    s.validTo = str(src.validTo, "");
    s.source = str(src.source, "");
    if (Array.isArray(src.routes) && src.routes.length) {
      s.routes = src.routes.map((r) =>
        withId({
          id: r.id,
          label: str(r.label, "1"),
          color: hex(r.color, "#2272B5"),
          text: r.text === "#ffffff" || r.text === "#111111" ? r.text : "auto",
        })
      );
    }
    s.stops = src.stops.map((st) => {
      const g = stop(st);
      g.id = st.id || g.id;
      g.groups = (st.groups || []).map((gr) => {
        const ng = group(
          (gr.routes || []).map((r) => withId({ id: r.id, n: str(r.n, ""), c: hex(r.c, "#333366") })),
          gr.walk == null ? "" : String(gr.walk)
        );
        ng.id = gr.id || ng.id;
        return ng;
      });
      return g;
    });
    if (Array.isArray(src.bands) && src.bands.length) {
      s.bands = src.bands.map((b) => {
        const nb = band(b);
        nb.id = b.id || nb.id;
        nb.routeIds = Array.isArray(b.routeIds) ? b.routeIds.filter((id) => s.routes.some((r) => r.id === id)) : [];
        if (!nb.routeIds.length) nb.routeIds = s.routes.map((r) => r.id);
        nb.blocks = (b.blocks && b.blocks.length ? b.blocks : [{ label: "Monday\u2013Friday", times: [] }]).map((bl) => {
          const nbl = block(bl.label, [], bl.notes || "");
          nbl.id = bl.id || nbl.id;
          nbl.times = sortTimes(
            (bl.times || []).map((t) =>
              withId({
                id: t.id,
                h: Number(t.h) || 0,
                m: Number(t.m) || 0,
                star: Number(t.star) || 0,
                under: !!t.under,
                paren: !!t.paren,
              })
            )
          );
          return nbl;
        });
        return nb;
      });
    }
    if (src.brand) s.brand = Object.assign(s.brand, src.brand);
    if (src.notice) s.notice = Object.assign(s.notice, src.notice);
    if (src.legend) s.legend = Object.assign(s.legend, src.legend);
    if (src.opts) s.opts = Object.assign(s.opts, src.opts);
    if (src.sizes) s.sizes = Object.assign(s.sizes, src.sizes);
    if (src.qr) s.qr = Object.assign(s.qr, src.qr);
    s.mark = typeof src.mark === "string" && src.mark ? src.mark : null;
    s.markRatio = Number(src.markRatio) > 0.05 ? Number(src.markRatio) : 1;
    if (Array.isArray(src.disclaimer)) s.disclaimer = [str(src.disclaimer[0], ""), str(src.disclaimer[1], "")];
    return s;
  }

  return {
    uid,
    contrast,
    hex,
    route,
    xfer,
    group,
    stop,
    time,
    block,
    band,
    blank,
    sample,
    parseTimes,
    sortTimes,
    fmtLabel,
    boldSegs,
    visible,
    toCfg,
    renderOpts,
    normalize,
  };
});
