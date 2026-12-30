import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import htmlPartials from './scripts/html-partials.js'

const IGNORE = new Set(['node_modules', 'dist', 'dist-com', 'docs', 'partials', 'brand', 'public', 'scripts', 'src', '.git', '.claude', 'reports'])

// Every .html page in the repo (outside the ignored folders) becomes a build entry.
function findPages(dir = '.', out = {}) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) findPages(full, out)
    else if (entry.name.endsWith('.html')) {
      const key = full.replace(/\\/g, '/').replace(/\.html$/, '').replace(/^\.\//, '')
      out[key || 'index'] = path.resolve(full)
    }
  }
  return out
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const region = env.VITE_REGION === 'com' ? 'com' : 'in'
  const siteIn = env.VITE_SITE_URL_IN || 'https://www.incoinfo.in'
  const siteCom = env.VITE_SITE_URL_COM || 'https://www.incoinfo.com'
  return {
    appType: 'mpa',
    plugins: [
      htmlPartials({
        portal: env.VITE_PORTAL_URL || 'https://demodpd.incoinfo.com',
        // Two domains, one site: incoinfo.in shows ₹ prices, incoinfo.com shows $ prices.
        single: env.VITE_SINGLE_URL || 'https://all-ind.incoinfo.com/login',
        region,
        site: region === 'com' ? siteCom : siteIn,
        siteIn,
        siteCom,
      }),
      tailwindcss(),
    ],
    build: {
      rollupOptions: { input: findPages() },
    },
  }
})
