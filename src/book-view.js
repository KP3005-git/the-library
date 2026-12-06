import { formatDuration, formatDurationsInText } from './duration.js';
import { appendBoldText, bookDate, node } from './view.js';

function fact(label, value) {
  const item = node('div');
  const description = node('dd');
  description.append(value);
  item.append(node('dt', label), description);
  return item;
}

function metadata(book) {
  const card = node('header', undefined, 'book');
  const title = node('h1', book.title);
  title.tabIndex = -1;
  const facts = node('dl', undefined, 'book-facts');
  facts.append(fact('Listening time', formatDuration(book.duration)), fact('Narrator', book.narrator || '—'));
  for (const [label, date] of [['Assigned', book.assigned], ['Started', book.started], ['Finished', book.finished]]) {
    if (date) facts.append(fact(label, bookDate('', date)));
  }
  card.append(title, node('p', book.author, 'byline'));
  if (book.category) card.append(node('p', book.category, 'topic-tag'));
  card.append(facts);
  if (book.spotifyUrl) {
    const row = node('div', undefined, 'listen-row');
    const link = node('a', 'Open in Spotify ', 'spotify');
    const arrow = node('span', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    link.append(arrow);
    link.href = book.spotifyUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    row.append(link);
    card.append(row);
  }
  return card;
}

function section(title, id, entries, emptyText, renderEntry, listTag = 'ul') {
  const panel = node('section', undefined, 'detail-section');
  const heading = node('h2', title);
  heading.id = id;
  panel.setAttribute('aria-labelledby', id);
  panel.append(heading);
  if (!entries.length) {
    panel.append(node('p', emptyText, 'detail-empty'));
    return panel;
  }
  const list = node(listTag, undefined, 'detail-list');
  if (listTag === 'ul') list.setAttribute('role', 'list');
  list.append(...entries.map(renderEntry));
  panel.append(list);
  return panel;
}

function labeledLine(label, text) {
  const line = node('p', undefined, 'detail-line');
  line.append(node('strong', label), ' ');
  if (label === 'Apply') appendBoldText(line, text);
  else line.append(text);
  return line;
}

function pointEntry({ n, title, when, who, apply }) {
  const item = node('li');
  if (Number.isInteger(n)) item.value = n;
  item.append(node('h3', title));
  if (when) item.append(labeledLine('When', when));
  if (who.length) item.append(labeledLine('Who', who.join(', ')));
  if (apply) item.append(labeledLine('Apply', apply));
  return item;
}

function chapterLabel(chapter, chapterNote) {
  if (chapterNote) return chapterNote;
  return /^\d/.test(chapter) ? `Chapter ${chapter}` : chapter;
}

function quoteEntry({ text, attribution, chapter }) {
  const item = node('li');
  const figure = node('figure');
  const credit = [attribution, chapterLabel(chapter)].filter(Boolean).join(' · ');
  figure.append(node('blockquote', `“${text}”`), node('figcaption', credit));
  item.append(figure);
  return item;
}

function entryHeader({ date, time, chapter, chapterNote }) {
  const header = node('header', undefined, 'entry-header');
  if (date) header.append(bookDate('', date));
  if (time) header.append(node('span', time));
  const location = chapterLabel(chapter, chapterNote);
  if (location) header.append(node('strong', location));
  return header;
}

function progressEntry(entry) {
  const item = node('li', undefined, entry.kind === 'event' ? 'progress-event' : 'progress-chapter');
  item.append(entryHeader(entry), node('p', formatDurationsInText(entry.text)));
  return item;
}

function reflectionEntry(entry) {
  const item = node('li');
  const reflection = node('p');
  appendBoldText(reflection, entry.reflection);
  item.append(entryHeader(entry), reflection);
  for (const line of entry.apply) item.append(labeledLine('Apply', line));
  return item;
}

export function renderBook(container, book) {
  if (!book) {
    const heading = node('h1', 'Book not found');
    heading.tabIndex = -1;
    container.replaceChildren(heading);
    return;
  }

  container.replaceChildren(metadata(book));
  if (book.rating || book.pending) {
    const rating = node('p', undefined, 'detail-rating');
    if (book.rating) rating.append('Rating ', node('strong', book.rating, 'rating'));
    else rating.append(node('span', 'Rating pending', 'rating-pending'));
    container.append(rating);
  }
  container.append(
    section('Key points', 'detail-points', book.points, 'No notes yet.', pointEntry, 'ol'),
    section('Credited quotes', 'detail-quotes', book.quotes, 'No quotes yet.', quoteEntry),
    section('Progress', 'detail-progress', book.progress, 'No progress recorded yet.', progressEntry),
    section('Reflections', 'detail-reflections', book.reflections, 'No reflections yet.', reflectionEntry),
  );
}
