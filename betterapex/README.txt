Apex (betterapex) - hosted site

Host this whole folder on any static host (GitHub Pages, Codeberg Pages, Netlify, Cloudflare Pages, or just
`npx serve`). Keep these files together:

  index.html      the site (the same file as betterapex.html)
  sw.js           ONE helper that runs both Ultraviolet and Scramjet (and bare-mux, their network layer)
  sj.all.js       Scramjet 1.1.0
  uv/             Ultraviolet 3.2.10 (bundle, client, handler, sw, config)

Needs https (or http://localhost). In a sub-folder it still works: every path follows the folder it sits in.

What happens without them:
  - opened as a file (file://)   -> Ultraviolet and Scramjet switch off by themselves
  - sw.js missing next to index  -> same
  Cobalt, Warp, Pebble and Curl are single-file engines and work either way.

Settings > Browsing engine chooses the engine (Auto = Scramjet when the helper is there, otherwise Cobalt).
The Link maker (left bar > Tools) builds links, private links, cloaked bookmarklets and a launcher.html.
