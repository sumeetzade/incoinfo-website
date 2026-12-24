// Sample-report access: asks for name, company, email and mobile, verifies the email with a
// one-time code (public/api/sample-access.php), then shows the report link.
// A verified browser is remembered for 30 days (a soft gate: report URLs stay public).
import { reduced } from './motion.js'

const KEY = 'incoinfo-sample-access'
const DAYS = 30

const remembered = () => {
  try { return Number(JSON.parse(localStorage.getItem(KEY))?.exp) > Date.now() } catch { return false }
}
const remember = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ exp: Date.now() + DAYS * 864e5 })) } catch {}
}

export default function initSampleGate(dialog) {
  const details = dialog.querySelector('[data-gate-step="details"]')
  const codeForm = dialog.querySelector('[data-gate-step="code"]')
  const done = dialog.querySelector('[data-gate-step="done"]')
  const openLink = dialog.querySelector('[data-gate-open]')
  const resendBtn = dialog.querySelector('[data-gate-resend]')
  const endpoint = details.action
  let report = ''
  let timer

  const show = (step) => {
    for (const s of [details, codeForm, done]) s.hidden = s !== step
    const focus = step === done ? openLink : step.querySelector('input:not([tabindex="-1"])')
    focus?.focus()
  }
  const msg = (form, text = '', tone = 'error') => {
    const el = form.querySelector('[data-gate-msg]')
    el.textContent = text
    el.dataset.tone = tone
  }
  const busy = (form, on) => {
    const b = form.querySelector('.gate-submit')
    b.disabled = on
    b.classList.toggle('is-busy', on)
  }
  const fieldErrors = (fields = {}) => {
    details.querySelectorAll('[data-err]').forEach((el) => {
      const text = fields[el.dataset.err] || ''
      el.textContent = text
      el.previousElementSibling.setAttribute('aria-invalid', text ? 'true' : 'false')
    })
  }
  const post = async (data) => {
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(data),
      })
      const json = await r.json().catch(() => ({}))
      return { ok: r.ok && json.ok, ...json }
    } catch {
      return { ok: false }
    }
  }
  const fallback = "Something went wrong. Please try again, or email support@incoinfo.com."

  const startResendTimer = (secs = 60) => {
    clearInterval(timer)
    let left = secs
    resendBtn.disabled = true
    resendBtn.textContent = `Resend code in ${left}s`
    timer = setInterval(() => {
      left -= 1
      if (left > 0) return void (resendBtn.textContent = `Resend code in ${left}s`)
      clearInterval(timer)
      resendBtn.disabled = false
      resendBtn.textContent = 'Resend code'
    }, 1000)
  }

  const validate = (v) => {
    const f = {}
    if (v.name.trim().length < 2) f.name = 'Enter your name.'
    if (v.company.trim().length < 2) f.company = 'Enter your company name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) f.email = 'Enter a valid email address.'
    if (!/^\+?[0-9]{7,15}$/.test(v.mobile.replace(/[\s\-().]/g, ''))) f.mobile = 'Enter a valid mobile number.'
    return f
  }

  const sendCode = async () => {
    const v = Object.fromEntries(new FormData(details))
    const f = validate(v)
    fieldErrors(f)
    if (Object.keys(f).length) {
      msg(details, 'Please check the highlighted fields.')
      details.querySelector('[aria-invalid="true"]')?.focus()
      return false
    }
    msg(details)
    const res = await post({ step: 'send', ...v, report })
    if (!res.ok) {
      fieldErrors(res.fields)
      msg(details, res.error || fallback)
      return false
    }
    dialog.querySelector('[data-gate-email]').textContent = v.email.trim()
    startResendTimer(res.resend_after || 60)
    return true
  }

  details.addEventListener('submit', async (e) => {
    e.preventDefault()
    busy(details, true)
    const sent = await sendCode()
    busy(details, false)
    if (sent) { codeForm.reset(); msg(codeForm); show(codeForm) }
  })

  codeForm.addEventListener('submit', async (e) => {
    e.preventDefault()
    const code = codeForm.code.value.replace(/\D/g, '')
    if (code.length !== 6) return msg(codeForm, 'Enter the 6-digit code.')
    busy(codeForm, true)
    const res = await post({ step: 'verify', code })
    busy(codeForm, false)
    if (!res.ok) {
      msg(codeForm, res.error || fallback)
      codeForm.code.select()
      return
    }
    remember()
    clearInterval(timer)
    show(done)
  })

  resendBtn.addEventListener('click', async () => {
    msg(codeForm)
    resendBtn.disabled = true
    const res = await post({ step: 'send', ...Object.fromEntries(new FormData(details)), report })
    if (res.ok) { msg(codeForm, 'We sent a new code.', 'ok'); startResendTimer(res.resend_after || 60) }
    else { msg(codeForm, res.error || fallback); startResendTimer(res.retry_after || 10) }
  })
  dialog.querySelector('[data-gate-back]').addEventListener('click', () => { msg(details); show(details) })
  dialog.querySelector('[data-gate-close]').addEventListener('click', () => dialog.close())
  openLink.addEventListener('click', () => setTimeout(() => dialog.close(), 0))
  // click on the backdrop closes
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close() })
  dialog.addEventListener('close', () => { document.documentElement.classList.remove('gate-open') })

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="sample-report/"]')
    if (!a || dialog.contains(a) || remembered()) return
    e.preventDefault()
    report = a.getAttribute('href')
    openLink.href = a.href
    dialog.classList.toggle('no-motion', reduced)
    document.documentElement.classList.add('gate-open')
    dialog.showModal()
    show(codeForm.hidden ? details : codeForm) // reopen on the code step if a code is pending
  })
}
