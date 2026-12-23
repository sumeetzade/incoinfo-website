// Hero "compiler": official filings flow into a company profile that assembles itself.
// One orchestrated sequence on load, then a single "new filing arrives" beat that
// fills the latest year column (the 12-month update). Reduced motion: final state, no movement.
import { gsap } from 'gsap'
import { reduced } from './motion.js'
import { heroCompanies } from '../data/hero-companies.js'

const SVG_NS = 'http://www.w3.org/2000/svg'

function drawWires(root) {
  const svg = root.querySelector('.compiler-wires')
  const card = root.querySelector('.profile')
  const chips = [...root.querySelectorAll('[data-form]')]
  if (!svg || !card || getComputedStyle(svg).display === 'none') return []
  const box = root.getBoundingClientRect()
  const c = card.getBoundingClientRect()
  svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`)
  svg.replaceChildren()
  return chips.map((chip, i) => {
    const r = chip.getBoundingClientRect()
    const x1 = r.right - box.left + 6
    const y1 = r.top + r.height / 2 - box.top
    const x2 = c.left - box.left - 2
    const y2 = c.top - box.top + c.height * (0.22 + (0.56 * i) / Math.max(1, chips.length - 1))
    const mid = (x1 + x2) / 2
    const path = document.createElementNS(SVG_NS, 'path')
    path.setAttribute('d', `M${x1} ${y1} C${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`)
    path.setAttribute('pathLength', '1')
    const dot = document.createElementNS(SVG_NS, 'circle')
    dot.setAttribute('cx', String(x2))
    dot.setAttribute('cy', String(y2))
    dot.setAttribute('r', '3')
    svg.append(path, dot)
    return { path, dot }
  })
}

const HOLD = 3.5 // seconds a company stays on screen after its latest year has filled

// Writes one company into the card: name, CIN, initials, year headers and table figures,
// plus the label of the filing that arrives for it (e.g. Mar 2026 -> FY26).
function showCompany(root, co) {
  root.querySelector('[data-co-avatar]').textContent = co.initials
  root.querySelector('[data-co-name]').textContent = co.name
  root.querySelector('[data-co-cin]').textContent = co.cin
  root.querySelectorAll('[data-year]').forEach((th, i) => (th.textContent = co.years[i]))
  root.querySelectorAll('[data-co-rows] tr').forEach((tr, r) => {
    tr.querySelectorAll('td').forEach((td, c) => {
      td.textContent = co.rows[r][c]
      if (c === 0) td.dataset.fill = co.rows[r][c]
    })
  })
  const label = root.querySelector('[data-incoming-label]')
  if (label) label.textContent = `FY${co.years[0].slice(-2)} financial statements`
}

// The "new filing" beat: the latest year's statements arrive and fill their column.
// Returns null where the filing chip is hidden (small screens): those show figures as they are.
function makeBeat(root) {
  const incoming = root.querySelector('[data-incoming]')
  const head = root.querySelector('[data-fill-head]')
  const flag = root.querySelector('[data-update-flag]')
  if (!incoming || !head || getComputedStyle(incoming).display === 'none') return null
  const cells = () => [...root.querySelectorAll('[data-fill]')]
  return {
    blank() {
      root.querySelectorAll('.is-updated').forEach((el) => el.classList.remove('is-updated'))
      cells().forEach((td) => (td.textContent = '–'))
    },
    play(done) {
      gsap.set(incoming, { x: 0, y: 0, scale: 1, opacity: 0 })
      const a = root.getBoundingClientRect()
      const b = head.getBoundingClientRect()
      const i = incoming.getBoundingClientRect()
      const t = { x: b.left - a.left - i.width * 0.35, y: b.top - i.top + (b.height - i.height) / 2 }
      gsap.timeline({ onComplete: done })
        .fromTo(incoming, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out' })
        .to(incoming, { x: t.x, y: t.y, scale: 0.82, duration: 0.9, ease: 'power2.inOut' }, '+=0.5')
        .to(incoming, { opacity: 0, duration: 0.25 }, '-=0.2')
        .add(() => {
          ;[head, ...cells()].forEach((el) => el.classList.add('is-updated'))
          cells().forEach((td) => (td.textContent = td.dataset.fill))
          flag?.classList.add('is-updated')
        })
    },
  }
}

// After each company's filing lands, the whole card fades away, the next company is written
// in while it is hidden, and the card comes back for that company's own filing.
// Pauses while the hero is off screen or the tab is hidden.
function startRotation(root, beat) {
  if (heroCompanies.length < 2) return
  let i = 0
  let visible = true
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(root)
  const card = root.querySelector('.profile')
  const hold = () => gsap.delayedCall(HOLD, next)
  const next = () => {
    if (!visible || document.hidden) { gsap.delayedCall(1, next); return }
    i = (i + 1) % heroCompanies.length
    gsap.timeline({ onComplete: () => (beat ? gsap.delayedCall(0.4, () => beat.play(hold)) : hold()) })
      .to(card, { opacity: 0, y: -10, scale: 0.97, duration: 0.45, ease: 'power2.in' })
      .add(() => {
        showCompany(root, heroCompanies[i])
        beat?.blank()
      })
      .fromTo(card, { y: 14, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'power3.out' }, '+=0.3')
  }
  hold()
}

export default function initHero(root) {
  if (heroCompanies.length) showCompany(root, heroCompanies[0])
  let wires = drawWires(root)
  let resizeRaf
  let firstObservation = true
  new ResizeObserver(() => {
    if (firstObservation) { firstObservation = false; return }
    cancelAnimationFrame(resizeRaf)
    resizeRaf = requestAnimationFrame(() => {
      wires = drawWires(root)
      wires.forEach((w) => { w.path.style.strokeDashoffset = '0'; w.path.style.strokeDasharray = 'none' })
    })
  }).observe(root)

  if (reduced) return

  const chips = root.querySelectorAll('[data-form]')
  const card = root.querySelector('.profile')
  const parts = root.querySelectorAll('[data-part]')
  // gsap warns on empty targets; wires are hidden on small screens
  const paths = wires.length ? wires.map((w) => w.path) : document.createElement('i')
  const ends = wires.length ? wires.map((w) => w.dot) : document.createElement('i')

  gsap.set(chips, { opacity: 0, x: -28 })
  gsap.set(card, { opacity: 0, y: 18, scale: 0.97 })
  gsap.set(parts, { opacity: 0, y: 8 })
  gsap.set(paths, { strokeDasharray: 1, strokeDashoffset: 1 })
  gsap.set(ends, { opacity: 0, scale: 0, transformOrigin: 'center' })

  const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.25 })
  tl.to(card, { opacity: 1, y: 0, scale: 1, duration: 0.7 })
    .to(chips, { opacity: 1, x: 0, duration: 0.55, stagger: 0.08 }, 0.15)
    .to(paths, { strokeDashoffset: 0, duration: 0.7, stagger: 0.09, ease: 'power2.inOut' }, 0.55)
    .to(ends, { opacity: 1, scale: 1, duration: 0.3, stagger: 0.09 }, 1.05)
    .to(parts, { opacity: 1, y: 0, duration: 0.45, stagger: 0.06 }, 0.9)

  const beat = makeBeat(root)
  if (beat) {
    beat.blank()
    tl.add(() => beat.play(() => startRotation(root, beat)), '+=1.2')
  } else {
    tl.eventCallback('onComplete', () => startRotation(root, null))
  }
}
