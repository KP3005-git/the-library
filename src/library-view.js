import { bookDate, node } from './view.js';

function bookRow(book, headingTag) {
  const row = node('a', undefined, 'library-row');
  row.href = `#book/${book.id}`;
  const title = node(headingTag, book.title, 'row-title');
  title.id = `row-title-${book.id}`;
  row.setAttribute('aria-labelledby', title.id);
  row.append(title, node('p', book.author, 'row-author'));
  return row;
}

function upcomingRow(book) {
  const row = bookRow(book, 'h3');
  row.append(
    node('p', `${book.duration} · Narrator: ${book.narrator}`, 'row-meta'),
    node('p', book.category, 'topic-tag'),
  );
  return row;
}

function finishedRow(book) {
  const row = bookRow(book, 'h2');
  const dates = node('p', undefined, 'row-dates row-meta');
  if (book.started) dates.append(bookDate('Started', book.started));
  if (book.finished) dates.append(bookDate('Finished', book.finished));
  const details = node('p', undefined, 'row-details row-meta');
  details.append(
    node('span', book.duration),
    node('strong', book.rating ?? 'Rating pending', book.rating ? 'rating' : 'rating-pending'),
  );
  const counts = [];
  if (book.notes) counts.push(`${book.notes} ${book.notes === 1 ? 'note' : 'notes'}`);
  if (book.reflections) counts.push(`${book.reflections} ${book.reflections === 1 ? 'reflection' : 'reflections'}`);

  row.append(details, dates);
  if (counts.length) row.append(node('p', counts.join(' · '), 'row-meta row-counts'));
  return row;
}

function listItem(renderRow) {
  return (book) => {
    const item = node('li');
    item.append(renderRow(book));
    return item;
  };
}

export function renderLibrary({ queue, bench, benchLabel, finished, stats }) {
  document.getElementById('future-picks-heading').textContent = benchLabel;
  document.getElementById('queue-list').replaceChildren(...queue.map(listItem(upcomingRow)));
  document.getElementById('bench-list').replaceChildren(...bench.map(listItem(upcomingRow)));
  document.getElementById('finished-list').replaceChildren(...finished.map(listItem(finishedRow)));

  const items = [
    [stats.finished, 'finished'],
    [stats.current, 'in progress'],
    [stats.queue, 'queued'],
    [stats.bench, 'on the bench'],
    [stats.finishedTime, 'finished listen time'],
    [stats.rated, stats.rated === 1 ? 'rating in' : 'ratings in'],
    [stats.pending, stats.pending === 1 ? 'rating pending' : 'ratings pending'],
  ];
  document.getElementById('shelf-stats').replaceChildren(...items.map(([value, label]) => {
    const item = node('li');
    item.append(node('strong', value), ` ${label}`);
    return item;
  }));
  for (const id of ['up-next', 'shelf']) {
    document.getElementById(`${id}-status`).hidden = true;
    document.getElementById(`${id}-content`).hidden = false;
  }
}
