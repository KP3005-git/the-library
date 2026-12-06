import { durationMinutes, formatDuration, formatDurationMinutes } from './duration.js';

function upcomingRow({ id, title, author, duration, narrator, category }) {
  return {
    id,
    title,
    author,
    duration: formatDuration(duration),
    narrator: narrator || '—',
    category: category?.replace(/(^|[\s/])\p{L}/gu, (part) => part.toUpperCase()) || '—',
  };
}

export function buildLibrary({ books }) {
  const queue = books.filter(({ status }) => status === 'queue')
    .sort((a, b) => a.queueOrder - b.queueOrder)
    .map(upcomingRow);
  const bench = books.filter(({ status }) => status === 'bench').map(upcomingRow);
  const finishedBooks = books.filter(({ status }) => status === 'finished')
    .sort((a, b) => (b.finished ?? '').localeCompare(a.finished ?? ''));
  const finished = finishedBooks.map((book) => ({
    id: book.id,
    title: book.title,
    author: book.author,
    duration: formatDuration(book.duration),
    started: book.started,
    finished: book.finished,
    rating: book.rating?.value == null ? null : `${book.rating.value}/${book.rating.scale}`,
    notes: book.points?.length ?? 0,
    reflections: book.reflections?.length ?? 0,
  }));
  const rated = finished.filter(({ rating }) => rating !== null).length;
  const minutes = finishedBooks.reduce((total, book) => total + (durationMinutes(book.duration) ?? 0), 0);

  return {
    queue,
    bench,
    benchLabel: 'Future picks',
    finished,
    stats: {
      finished: finished.length,
      current: books.filter(({ status }) => status === 'current').length,
      queue: queue.length,
      bench: bench.length,
      finishedTime: formatDurationMinutes(minutes),
      rated,
      pending: finished.length - rated,
    },
  };
}
