// Build-time HTML helpers for a plain multi-page static site.
//   <!-- @include nav -->                 -> contents of partials/nav.html
//   <!-- @include page-hero title="X" --> -> partial with {{title}} replaced
//   {{icon:search}} / {{icon:search|w-5 h-5}} -> inline Lucide SVG (no runtime JS)
//   %PORTAL_URL% / %SITE_URL%             -> values from .env (VITE_PORTAL_URL / the region's site URL)
//   %SINGLE_URL% / %REGION%               -> one-time purchase portal (VITE_SINGLE_URL) and in|com
//   %SITE_URL_IN% / %SITE_URL_COM%        -> both domains (for hreflang)
//   %R{₹5,000|$199}%                      -> first value on incoinfo.in (VITE_REGION=in), second on incoinfo.com
import fs from 'node:fs'
import path from 'node:path'

const ICON_DIR = path.resolve('node_modules/lucide-static/icons')
const PARTIAL_DIR = path.resolve('partials')

const iconCache = new Map()
function icon(name, cls = '') {
  const key = name + '|' + cls
  if (iconCache.has(key)) return iconCache.get(key)
  const file = path.join(ICON_DIR, `${name}.svg`)
  if (!fs.existsSync(file)) throw new Error(`[html-partials] unknown Lucide icon "${name}"`)
  const svg = fs
    .readFileSync(file, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s*class="[^"]*"/, '')
    .replace('<svg', `<svg class="${`icon ${cls}`.trim()}" aria-hidden="true" focusable="false"`)
    .replace(/\n\s*/g, ' ')
    .trim()
  iconCache.set(key, svg)
  return svg
}

function parseAttrs(str = '') {
  const out = {}
  for (const m of str.matchAll(/([\w-]+)="([^"]*)"/g)) out[m[1]] = m[2]
  return out
}

function render(html, env, depth = 0) {
  if (depth > 6) throw new Error('[html-partials] include depth exceeded')
  html = html.replace(/<!--\s*@include\s+([\w-]+)([^>]*?)-->/g, (_, name, attrs) => {
    const file = path.join(PARTIAL_DIR, `${name}.html`)
    if (!fs.existsSync(file)) throw new Error(`[html-partials] missing partial "${name}"`)
    let body = fs.readFileSync(file, 'utf8')
    const vars = parseAttrs(attrs)
    body = body.replace(/\{\{(\w+)\}\}/g, (_m, k) => vars[k] ?? '')
    return render(body, env, depth + 1)
  })
  html = html.replace(/\{\{icon:([\w-]+)(?:\|([^}]*))?\}\}/g, (_, n, c) => icon(n, c || ''))
  // Every link to the demo portal opens in a new tab
  html = html.replace(/<a\b([^>]*?)href="%PORTAL_URL%([^"]*)"([^>]*)>/g, (m, pre, p, post) =>
    /\btarget=/.test(m) ? m : `<a${pre}href="%PORTAL_URL%${p}" target="_blank" rel="noopener"${post}>`)
  html = html.replace(/%R\{([^|}]*)\|([^}]*)\}%/g, (_m, inr, usd) => (env.region === 'com' ? usd : inr))
  html = html
    .replaceAll('%PORTAL_URL%', env.portal)
    .replaceAll('%SINGLE_URL%', env.single)
    .replaceAll('%REGION%', env.region)
    .replaceAll('%SITE_URL_IN%', env.siteIn)
    .replaceAll('%SITE_URL_COM%', env.siteCom)
    .replaceAll('%SITE_URL%', env.site)
  return html
}

export default function htmlPartials(env) {
  let outDir = 'dist'
  return {
    name: 'html-partials',
    configResolved(c) { outDir = c.build.outDir },
    // sitemap.xml and robots.txt come from public/; point them at this build's domain
    closeBundle() {
      for (const f of ['sitemap.xml', 'robots.txt']) {
        const file = path.resolve(outDir, f)
        if (!fs.existsSync(file)) continue
        const src = fs.readFileSync(file, 'utf8')
        const out = src.replace(/https:\/\/(www\.)?incoinfo\.(com|in)/g, env.site)
        if (out !== src) fs.writeFileSync(file, out)
      }
    },
    transformIndexHtml: { order: 'pre', handler: (html) => render(html, env) },
    handleHotUpdate({ file, server }) {
      if (file.includes(`${path.sep}partials${path.sep}`) || file.includes('/partials/')) {
        server.ws.send({ type: 'full-reload' })
        return []
      }
    },
  }
}
