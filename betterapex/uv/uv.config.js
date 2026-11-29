/*global Ultraviolet*/
/* Ultraviolet settings. Loaded by sw.js (worker) and by the page, so both agree on the address layout.
   Every path follows the folder this site sits in, so it also works from a sub-folder (GitHub/Codeberg pages). */
(function () {
  var inPage = !!(self.document && document.currentScript);
  /* in the page this file sits in uv/, in the worker the worker file (sw.js) sits next to index.html */
  var base = (inPage ? new URL("../", document.currentScript.src) : new URL("./", self.location.href)).pathname;   /* the folder that holds sw.js and index.html */
  self.__uv$config = {
    prefix: base + "uv/service/",
    encodeUrl: Ultraviolet.codec.xor.encode,
    decodeUrl: Ultraviolet.codec.xor.decode,
    handler: base + "uv/uv.handler.js",
    client: base + "uv/uv.client.js",
    bundle: base + "uv/uv.bundle.js",
    config: base + "uv/uv.config.js",
    sw: base + "uv/uv.sw.js"
  };
})();
