// Mobile illustration: same 20 roles, four at a time; no simulated work or external actions.
export function crewMode({width, fine, reduced, optedOut}) {
  if (optedOut || reduced) return 'off';
  return width >= 900 && fine ? 'desktop' : 'mobile';
}
export function waves(agents, size = 4) {
  return Array.from({length: Math.ceil(agents.length / size)}, (_, i) => agents.slice(i * size, (i + 1) * size));
}
export function showMobileCrew(agents, colors, doc = document) {
  const panel = doc.createElement('aside');
  panel.className = 'mos-crew-mobile';
  panel.setAttribute('aria-label','Illustration der 20 MASCHINE-OS-Rollen, keine laufenden Aufträge');
  const label = doc.createElement('p'); label.textContent = 'MASCHINE OS / Rollen-Illustration';
  const skip = doc.createElement('button'); skip.type = 'button'; skip.textContent = 'Überspringen';
  const list = doc.createElement('div'); list.className = 'mos-crew-mobile-list';
  list.setAttribute('aria-hidden','true');
  panel.append(label, skip, list); doc.body.append(panel);
  const items = waves(agents); let index = 0, timer;
  function end() {clearTimeout(timer); panel.remove(); doc.removeEventListener('keydown', onKey);}
  function onKey(e) {if(e.key === 'Escape') end();}
  function next() {
    if (index >= items.length) {end(); return;}
    list.replaceChildren(...items[index].map((name, i) => {
      const row = doc.createElement('span'); row.style.setProperty('--crew-color', colors[(index * 4 + i) % colors.length]);
      const pointer = doc.createElement('span'); pointer.className = 'mos-crew-mobile-pointer'; pointer.textContent = '➤';
      const text = doc.createElement('span'); text.textContent = name; row.append(pointer,text); return row;
    }));
    index++; timer = setTimeout(next, 1150);
  }
  skip.addEventListener('click', end, {once:true}); doc.addEventListener('keydown', onKey);
  next(); return end;
}
