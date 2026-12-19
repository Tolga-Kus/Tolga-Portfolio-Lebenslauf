// #745 P2 contact forms -> MASCHINE OS `inquiry-intake` (public Supabase edge function in maschine-ui-pro).
// The function wants JSON { t, website, name, email, message, budget, offer_hint, source_page, notice_ack }: a render
// token (GET …/token, 3 s … 2 h old), an empty honeypot `website`, a valid e-mail, a message of 10+ characters and the
// privacy-notice tick. 8b forms ask for other things (phone, service, day …): those go into the message as
// "Label: value" lines, so nothing the visitor typed is lost and the backend contract stays as it is.
import { closeOf, esc } from './template.mjs';

export const INTAKE_URL = /^https:\/\/[a-z0-9]{20}\.supabase\.co\/functions\/v1\/inquiry-intake$/;
const SITE_OR_HTTPS = /^(?:https:\/\/[^\s"'<>]+|\/[^\s"'<>]*)$/;
const HINT = /^[\w .:/-]{1,80}$/;

const COPY = {
  de: {
    email: 'E-Mail',
    consent: ['Ich habe die ', 'Datenschutzhinweise', ' gelesen.'],
    sending: 'Wird gesendet …',
    sent: 'Danke! Deine Anfrage ist angekommen – wir melden uns so bald wie möglich.',
    invalid: 'Bitte prüfe deine Angaben (Name, gültige E-Mail, Datenschutz-Häkchen).',
    busy: 'Gerade kommen zu viele Anfragen an – bitte später noch einmal senden.',
    failed: 'Das hat gerade nicht geklappt – bitte später noch einmal senden.',
    offline: 'Keine Verbindung – bitte später noch einmal senden.',
    fallback: 'Anfrage über die Website',
    ask: 'Anfrage senden',
  },
  en: {
    email: 'Email',
    consent: ['I have read the ', 'privacy notice', '.'],
    sending: 'Sending …',
    sent: 'Thank you! Your request has arrived – we will get back to you soon.',
    invalid: 'Please check your details (name, a valid email, the privacy tick).',
    busy: 'Too many requests right now – please try again later.',
    failed: 'That did not work – please try again later.',
    offline: 'No connection – please try again later.',
    fallback: 'Request from the website',
    ask: 'Send an enquiry',
  },
};

export const copyFor = (lang) => (/^de\b/.test(lang ?? '') ? COPY.de : COPY.en);

/** Brief check for contact.intake = { endpoint, privacyUrl, offerHint? }; returns an error text or null. */
export function intakeProblem(intake) {
  if (intake === null || typeof intake !== 'object' || Array.isArray(intake)) return 'contact.intake must be an object';
  for (const k of Object.keys(intake)) if (!['endpoint', 'privacyUrl', 'offerHint'].includes(k)) return `contact.intake.${k} is unknown`;
  if (!INTAKE_URL.test(intake.endpoint ?? '')) return 'contact.intake.endpoint must be https://<project>.supabase.co/functions/v1/inquiry-intake';
  if (!SITE_OR_HTTPS.test(intake.privacyUrl ?? '')) return 'contact.intake.privacyUrl must be an https URL or a site path';
  if (intake.offerHint !== undefined && !HINT.test(intake.offerHint)) return 'contact.intake.offerHint: 1–80 letters, digits, space . : / _ -';
  return null;
}

/** Marks a placeholder form for the intake (runs on the raw tag, before the text slots are filled). */
export const markForm = (tag, intake, offerHint) =>
  tag.replace(/\saction="[^"]*"/, '').replace(/^<form/, `<form action="${esc(intake.endpoint)}" data-mos-intake="${esc(intake.endpoint)}" data-mos-offer="${esc(offerHint)}"`);

// Adds what the intake needs and the template lacks (runs after the text slots are filled, so the added labels never
// become slots and never shift the numbering of a brief's texts). A form without a name field cannot be an inquiry
// (onda's newsletter box): it is unmarked and reported, which keeps a live page from shipping a dead form.
export function wireForms(markup, { copy, privacyUrl, problems, key }) {
  let out = markup;
  for (let from = 0, at; (at = out.indexOf('<form ', from)) >= 0; ) {
    const end = closeOf(out, at, 'form');
    const form = out.slice(at, end);
    if (!form.includes('data-mos-intake=')) {
      from = end;
      continue;
    }
    const wired = /\sname="name"/.test(form) ? completeForm(form, copy, privacyUrl) : unmark(form, problems, key);
    out = out.slice(0, at) + wired + out.slice(end);
    from = at + wired.length;
  }
  return out;
}

function unmark(form, problems, key) {
  problems.push(`${key}: form without a name field cannot reach the inquiry intake`);
  return form.replace(/\s(?:action|data-mos-intake|data-mos-offer)="[^"]*"/g, '').replace(/^<form/, '<form action="#"');
}

const HONEYPOT = '<p class="mos-hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></p>';

function completeForm(form, copy, privacyUrl) {
  let f = form;
  if (!/\sname="email"/.test(f)) f = withEmail(f, copy);
  const consent = `<label class="mos-consent"><input type="checkbox" name="notice_ack" required> <span>${esc(copy.consent[0])}<a href="${esc(privacyUrl)}" target="_blank" rel="noopener">${esc(copy.consent[1])}</a>${esc(copy.consent[2])}</span></label>`;
  const submit = f.search(/<button\b[^>]*type="submit"/);
  const before = submit >= 0 ? submit : f.lastIndexOf('</form>');
  f = f.slice(0, before) + HONEYPOT + consent + f.slice(before);
  if (!/role="status"/.test(f)) f = f.replace(/<\/form>$/, '<p class="mos-status" role="status" aria-live="polite" hidden></p></form>');
  return f;
}

// The e-mail field copies the name field's label, so it takes the template's own field style.
function withEmail(form, copy) {
  const label = /<label\b[^>]*>(?:(?!<\/label>)[\s\S])*?\sname="name"[\s\S]*?<\/label>/.exec(form);
  if (!label) {
    const at = form.indexOf('>') + 1;
    return `${form.slice(0, at)}<label class="mos-email">${esc(copy.email)} <input name="email" type="email" autocomplete="email" maxlength="254" required></label>${form.slice(at)}`;
  }
  const email = label[0]
    .replace(/(<span\b[^>]*>)[^<]*(<\/span>)/, (_, open, close) => open + esc(copy.email) + close)
    .replace(/<input\b[^>]*>/, (input) => {
      const cls = /\sclass="([^"]*)"/.exec(input)?.[1];
      return `<input${cls ? ` class="${cls}"` : ''} name="email" type="email" autocomplete="email" maxlength="254" required>`;
    });
  const end = label.index + label[0].length;
  // a template field that asked for "phone or email" now only needs the phone: e-mail has its own required field
  const rest = form.slice(end).replace(/<input\b[^>]*\sautocomplete="email"[^>]*>/g, (input) =>
    input.replace(/\sautocomplete="email"/, ' autocomplete="tel"').replace(/\srequired(?:="[^"]*")?/, ''));
  return form.slice(0, end) + email + rest;
}

export const INTAKE_CSS = `<style data-8b-part="mos-intake">
.mos-hp { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
.mos-consent { grid-column: 1 / -1; display: flex; gap: .6em; align-items: flex-start; font-size: .875em; line-height: 1.45; }
.mos-consent input { inline-size: 1.1em; block-size: 1.1em; margin-top: .15em; accent-color: currentColor; flex: none; }
.mos-consent a { color: inherit; text-decoration: underline; text-underline-offset: .2em; }
.mos-email { display: grid; gap: .35em; }
.mos-status { grid-column: 1 / -1; }
</style>`;

// Client side: token on first focus (no request for visitors who never touch the form), at least 3.5 s old on send.
export function intakeScript(copy) {
  return `<script data-8b-part="mos-intake">(() => {
const copy = ${JSON.stringify(copy).replace(/</g, '\\u003c')};
const skip = new Set(['name', 'email', 'website', 'notice_ack']);
for (const form of document.querySelectorAll('form[data-mos-intake]')) {
  const ep = form.getAttribute('data-mos-intake');
  const status = form.querySelector('[role="status"]');
  const button = form.querySelector('[type="submit"]');
  let token = null, at = 0, pending = null;
  const say = (text) => { if (status) { status.hidden = false; status.textContent = text; } };
  const getToken = () => pending ??= fetch(ep + '/token', { credentials: 'omit' })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => { token = j && typeof j.t === 'string' ? j.t : null; at = Date.now(); }, () => { token = null; })
    .finally(() => { pending = null; });
  const ripe = () => new Promise((ok) => setTimeout(ok, Math.max(0, at + 3500 - Date.now()))).then(() => token);
  const fresh = () => (token && Date.now() - at < 90 * 60 * 1000 ? ripe() : getToken().then(ripe));
  const labelOf = (name) => {
    const field = form.querySelector('[name="' + CSS.escape(name) + '"]');
    const label = field && (field.closest('label') || field.closest('fieldset')?.querySelector('legend'));
    const text = (label?.querySelector('.m-field__label') || label)?.textContent.trim().replace(/\\s+/g, ' ');
    return text || name;
  };
  const message = (data) => {
    const notes = [], lines = [];
    for (const name of new Set(data.keys())) {
      if (skip.has(name)) continue;
      const value = data.getAll(name).filter((v) => typeof v === 'string' && v.trim()).join(', ').trim();
      if (!value) continue;
      if (form.querySelector('textarea[name="' + CSS.escape(name) + '"]')) notes.push(value);
      else lines.push(labelOf(name) + ': ' + value);
    }
    let text = [notes.join('\\n\\n'), lines.join('\\n')].filter(Boolean).join('\\n\\n');
    if (text.length < 10) text = (copy.fallback + ': ' + document.title + '\\n' + text).trim();
    return text.slice(0, 3000);
  };
  form.addEventListener('focusin', () => { if (!token) getToken(); }, { once: true });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const value = (k) => { const v = data.get(k); return typeof v === 'string' ? v.trim() : ''; };
    if (button) button.disabled = true;
    say(copy.sending);
    fresh().then((t) => {
      if (!t) throw Error('token');
      return fetch(ep, { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
        t, website: value('website'), name: value('name'), email: value('email'), message: message(data),
        offer_hint: form.getAttribute('data-mos-offer') || '', source_page: location.pathname.slice(0, 200), notice_ack: data.get('notice_ack') === 'on',
      }) });
    }).then((r) => {
      if (r.ok) { form.reset(); token = null; say(copy.sent); return; }
      say(r.status === 429 ? copy.busy : r.status === 400 ? copy.invalid : copy.failed);
    }, () => say(copy.offline)).finally(() => { if (button) button.disabled = false; });
  });
}
})();</script>`;
}
