/* Apex helper: ONE file that runs Ultraviolet, Scramjet and Ramjet.
   Browsers only run a service worker (the two proxies) or a shared worker (bare-mux, the network part) from the page's
   own site, so this file plays all three parts and pulls the networking pieces from jsDelivr. If this file is missing
   next to the page, Apex switches Ultraviolet and Scramjet off and uses its single-file engines instead. */
const CDN = "https://cdn.jsdelivr.net/npm/@mercuryworkshop/";
if (typeof SharedWorkerGlobalScope !== "undefined" && self instanceof SharedWorkerGlobalScope) {
  importScripts(CDN + "bare-mux@2.1.9/dist/worker.js");
} else if (typeof DedicatedWorkerGlobalScope !== "undefined" && self instanceof DedicatedWorkerGlobalScope) {
  /* a page that can't make shared workers (Android, some embedded frames) gets one ordinary worker that plays the same part */
  importScripts(CDN + "bare-mux@2.1.9/dist/worker.js");
  self.addEventListener("message", e => { if (e.data && e.data.kConnect && e.ports[0]) self.onconnect({ ports: [e.ports[0]] }); });
} else {
  /* ---- Ultraviolet ---- */
  importScripts("uv/uv.bundle.js");
  importScripts("uv/uv.config.js");
  importScripts(self.__uv$config.sw);
  const uv = new UVServiceWorker();
  /* ---- Scramjet 1.1.0 ---- */
  importScripts("sj.all.js");
  /* ---- Ramjet 2.0.67-ramjet.3: a faster fork of Scramjet 2 (files in rj/, see rj/SOURCE.txt). Its helper part only hands the
     requests under its address prefix to the page, which fetches them; the page picks the engine. ---- */
  importScripts("rj/controller/controller.sw.js");
  const { ScramjetServiceWorker } = $scramjetLoadWorker();
  const scramjet = new ScramjetServiceWorker();
  const ADS = new Set("doubleclick.net googlesyndication.com googleadservices.com adservice.google.com googletagservices.com google-analytics.com googletagmanager.com pagead2.googlesyndication.com adnxs.com amazon-adsystem.com taboola.com outbrain.com criteo.com criteo.net scorecardresearch.com moatads.com pubmatic.com rubiconproject.com openx.net casalemedia.com adsrvr.org advertising.com quantserve.com popads.net propellerads.com exoclick.com adsterra.com hotjar.com teads.tv smartadserver.com media.net mgid.com adcolony.com applovin.com 2mdn.net".split(" "));
  const realOf = url => { try { const p = new URL(url).pathname; return decodeURIComponent(p.slice(p.indexOf("/sj/") + 4)); } catch (e) { return url; } };
  const rjReal = url => { try { const p = new URL(url).pathname, i = p.indexOf("/~/sj/"); return i < 0 ? url : decodeURIComponent(p.slice(i + 6).split("/").slice(2).join("/")); } catch (e) { return url; } };
  const isAd = url => { let h; try { h = new URL(realOf(url)).hostname; } catch (e) { return false; } for (;;) { if (ADS.has(h)) return true; const d = h.indexOf("."); if (d < 0) return false; h = h.slice(d + 1); } };
  /* Scramjet loads its WebAssembly into a site's background scripts with importScripts(), which needs a script, but jsDelivr
     sends the file as application/wasm, so repackage it here */
  const WASM = CDN + "scramjet@1.1.0/dist/scramjet.wasm.wasm";
  let wasmJs = null;
  const wasmScript = () => wasmJs = wasmJs || fetch(WASM).then(r => r.arrayBuffer()).then(b => {
    const u = new Uint8Array(b); let s = "";
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
    return "if ('document' in self && document.currentScript) { document.currentScript.remove(); }\nself.WASM = '" + btoa(s) + "';";
  }).catch(e => { wasmJs = null; throw e; });
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
  async function scramjetFetch(e) {
    if (e.request.url === WASM && e.request.destination === "script") return new Response(await wasmScript(), { headers: { "content-type": "text/javascript" } });
    try { await scramjet.loadConfig(); } catch (er) { return fetch(e.request); }
    if (!scramjet.config || !scramjet.route(e)) return fetch(e.request);
    if (e.request.mode !== "navigate" && isAd(e.request.url)) return new Response(null, { status: 204 });
    let r = await scramjet.fetch(e);
    /* one-off connection errors come back as a 500: read-only requests get up to two more tries */
    for (let k = 0; k < 2 && r && r.status === 500 && (!r.body || e.request.mode === "navigate") && (e.request.method === "GET" || e.request.method === "HEAD"); k++) {
      await new Promise(ok => setTimeout(ok, 150 * (k + 1)));
      r = await scramjet.fetch(e);
    }
    /* the network layer already unpacked the body, so drop the packed-size labels (big files were cut short otherwise) */
    if (r && r.headers && r.headers.get("content-encoding") && r.body) {
      const h = new Headers(r.headers); h.delete("content-encoding"); h.delete("content-length");
      r = new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
    }
    return r;
  }
  /* Ultraviolet answers a failed connection with its own 500 error page; a one-off relay hiccup usually works on the next try */
  async function uvFetch(e) {
    let r = await uv.fetch(e);
    for (let k = 0; k < 3 && r && r.status === 500 && (e.request.method === "GET" || e.request.method === "HEAD"); k++) {
      await new Promise(ok => setTimeout(ok, 250 * (k + 1)));
      r = await uv.fetch(e);
    }
    return r;
  }
  /* a Ramjet request: the same ad blocking as Scramjet's */
  async function rjFetch(e) {
    if (e.request.mode !== "navigate") {
      let h; try { h = new URL(rjReal(e.request.url)).hostname; } catch (er) { h = ""; }
      for (; h;) { if (ADS.has(h)) return new Response(null, { status: 204 }); const d = h.indexOf("."); if (d < 0) break; h = h.slice(d + 1); }
    }
    return $ramjetController.route(e);
  }
  self.addEventListener("fetch", e => {
    if (uv.route(e)) e.respondWith(uvFetch(e));
    else if ($ramjetController.shouldRoute(e)) e.respondWith(rjFetch(e));
    else e.respondWith(scramjetFetch(e));
  });
}
