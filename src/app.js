import { buildLibrary } from './library.js';
import { renderLibrary } from './library-view.js';
import { buildNow, formatDay, localDay } from './now.js';

const element = (id) => document.getElementById(id);
const day = localDay();

function setDate(id, date) {
  const time = element(id);
  time.dateTime = date || '';
  time.textContent = date ? formatDay(date) : '—';
}

setDate('today', day);

const tabs = [...document.querySelectorAll('.tabs a')];
function showSection() {
  const active = tabs.find((tab) => tab.hash === location.hash) ?? tabs[0];
  for (const tab of tabs) {
    element(tab.hash.slice(1)).hidden = tab !== active;
    if (tab === active) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

window.addEventListener('hashchange', showSection);
showSection();

function renderNow(catalog) {
  const model = buildNow(catalog, day);
  if (!model) {
    element('status').textContent = 'There is no current audiobook.';
    return;
  }

  const { book, listening, quote, update } = model;
  element('book-title').textContent = book.title;
  element('book-author').textContent = book.author;
  element('book-duration').textContent = book.duration || '—';
  element('book-narrator').textContent = book.narrator || '—';
  element('book-topic').textContent = book.category || '—';
  setDate('book-assigned', book.assigned);
  element('listening').textContent = listening;
  const spotify = element('spotify');
  spotify.hidden = !book.spotifyUrl;
  if (book.spotifyUrl) spotify.href = book.spotifyUrl;

  if (quote) {
    element('quote-text').textContent = `“${quote.text}”`;
    const title = document.createElement('cite');
    title.textContent = quote.book;
    element('quote-credit').append(`— ${quote.author}, `, title);
    element('daily-quote').hidden = false;
  }

  if (update) {
    setDate('update-date', update.date);
    element('update-text').textContent = update.excerpt;
    element('latest-update').hidden = false;
  }

  element('current-book').hidden = false;
  element('status').hidden = true;
}

async function openCatalog() {
  const response = await fetch('./data/catalog.json');
  if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
  const catalog = await response.json();
  renderLibrary(buildLibrary(catalog));
  renderNow(catalog);
}

openCatalog().catch((error) => {
  console.error(error);
  for (const id of ['status', 'up-next-status', 'shelf-status']) {
    element(id).textContent = 'The catalog could not be opened. Try reloading the page.';
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(console.error);
}
