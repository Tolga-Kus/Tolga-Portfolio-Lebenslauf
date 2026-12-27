// Frontend-Studio live gallery: filter sections by role, show the chosen section of the real template in a frame
// scaled to 390 or 1440 px. The frame loads only once the gallery is near the viewport.
const list = document.getElementById('live-list');
const frame = document.getElementById('live-frame');
const viewport = document.getElementById('live-viewport');
const caption = document.getElementById('live-caption');
const openLink = document.getElementById('live-open');
const briefLink = document.getElementById('live-brief');
const NEAR_VIEWPORT = '400px';

if (!list || !frame || !viewport || !caption || !openLink || !briefLink) throw Error('Frontend-Studio: live gallery markup missing');

list.setAttribute('data-lenis-prevent', '');
let frameWidth = 1440;

function fit() {
  const scale = Math.min(1, viewport.clientWidth / frameWidth);
  viewport.style.setProperty('--frame-w', `${frameWidth}px`);
  viewport.style.setProperty('--scale', String(scale));
}

function show(tile) {
  for (const t of list.querySelectorAll('.live-tile[aria-current]')) t.removeAttribute('aria-current');
  tile.setAttribute('aria-current', 'true');
  frame.src = tile.dataset.src;
  openLink.href = tile.dataset.src;
  caption.textContent = tile.dataset.label;
  const template = tile.dataset.template;
  // Only a registry-generated template ID is transferred, never customer data.
  briefLink.href = /^[a-z0-9-]+$/.test(template || '') ? './prospect/?template=' + encodeURIComponent(template) : './prospect/';
}

list.addEventListener('click', (e) => {
  const tile = e.target.closest('.live-tile');
  if (tile) show(tile);
});

document.querySelector('.live-filter')?.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-role]');
  if (!button) return;
  for (const b of button.parentElement.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === button));
  const role = button.dataset.role;
  for (const li of list.children) li.hidden = Boolean(role) && li.dataset.role !== role;
  const first = list.querySelector('li:not([hidden]) .live-tile');
  if (first) show(first);
});

document.querySelector('.live-sizes')?.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-size]');
  if (!button) return;
  for (const b of button.parentElement.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === button));
  frameWidth = Number(button.dataset.size);
  document.getElementById('live-device')?.setAttribute('data-width', button.dataset.size);
  fit();
});

const NARROW = 600;
if (viewport.clientWidth < NARROW) document.querySelector('.live-sizes button[data-size="390"]')?.click();
new ResizeObserver(fit).observe(viewport);
fit();

const first = list.querySelector('.live-tile');
new IntersectionObserver((entries, observer) => {
  if (!entries.some((e) => e.isIntersecting)) return;
  observer.disconnect();
  if (first && !frame.getAttribute('src')) show(first);
}, { rootMargin: NEAR_VIEWPORT }).observe(viewport);
