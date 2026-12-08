// Reiter-Leiste unten: zwischen Heute, Kalender, Todos und Einstellungen wechseln
const REITER = ['heute', 'kalender', 'todos', 'einstellungen'];

export function zeigeReiter(name) {
  if (!REITER.includes(name)) name = 'heute';
  for (const r of REITER) document.getElementById(r).hidden = r !== name;
  document.querySelectorAll('.reiter').forEach((knopf) => {
    if (knopf.dataset.ziel === name) knopf.setAttribute('aria-current', 'page');
    else knopf.removeAttribute('aria-current');
  });
  history.replaceState(null, '', '#' + name); // merkt sich den Reiter
  window.scrollTo(0, 0);
}

document.querySelectorAll('.reiter').forEach((knopf) => {
  knopf.addEventListener('click', () => zeigeReiter(knopf.dataset.ziel));
});
