import { formatDuration, formatDurationsInText } from './duration.js';
import { backHashFor, buildBook, parseBookHash } from './book.js';
import { renderBook } from './book-view.js';
import { buildLibrary } from './library.js';
import { renderLibrary } from './library-view.js';
import { setupInstallHint, setupWorkerUpdates } from './pwa.js';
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
const detail = element('book-detail');
const detailContent = element('book-detail-content');
let catalog;
let previousTab;

function showSection(event) {
  const id = parseBookHash(location.hash);
  const active = id === null ? tabs.find((tab) => tab.hash === location.hash) ?? tabs[0] : null;
  for (const tab of tabs) {
    element(tab.hash.slice(1)).hidden = tab !== active;
    if (tab === active) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  detail.hidden = id === null;

  if (active) {
    previousTab = active.hash;
    if (event && parseBookHash(new URL(event.oldURL).hash) !== null) active.focus();
  } else {
    const book = catalog ? buildBook(catalog, id) : null;
    element('book-back').href = backHashFor(book, previousTab);
    if (catalog) {
      renderBook(detailContent, book);
      detailContent.querySelector('h1').focus({ preventScroll: true });
    }
  }
  if (event) window.scrollTo(0, 0);
}

document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  const content = element('content');
  content.focus({ preventScroll: true });
  content.scrollIntoView();
});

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
  element('book-title').href = `#book/${book.id}`;
  element('book-author').textContent = book.author;
  element('book-duration').textContent = formatDuration(book.duration);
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
    element('update-text').textContent = formatDurationsInText(update.excerpt);
    element('latest-update').hidden = false;
  }

  element('current-book').hidden = false;
  element('status').hidden = true;
}

async function openCatalog() {
  const response = await fetch('./data/catalog.json');
  if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
  catalog = await response.json();
  renderLibrary(buildLibrary(catalog));
  renderNow(catalog);
  showSection();
}

openCatalog().catch((error) => {
  console.error(error);
  for (const id of ['status', 'up-next-status', 'shelf-status', 'book-detail-status']) {
    element(id).textContent = 'The catalog could not be opened. Try reloading the page.';
  }
});

setupInstallHint();
if ('serviceWorker' in navigator) setupWorkerUpdates(navigator.serviceWorker).catch(console.error);
