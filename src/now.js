const timeZone = 'America/Indiana/Indianapolis';
const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
});
const labelFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric',
});

export function localDay(now = new Date()) {
  const parts = Object.fromEntries(dayFormatter.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function formatDay(day) {
  return labelFormatter.format(new Date(`${day}T00:00:00Z`));
}

export function dailyQuote(quotes, day) {
  if (!quotes.length) return null;
  const dayNumber = Date.parse(`${day}T00:00:00Z`) / 86_400_000;
  const index = ((dayNumber % quotes.length) + quotes.length) % quotes.length;
  return quotes[index];
}

function newest(entries) {
  // Equal dates keep the first entry, so reflections can take precedence.
  return entries.reduce((latest, entry) => !latest || entry.date > latest.date ? entry : latest, null);
}

export function buildNow(catalog, day = localDay()) {
  const book = catalog.books.find(({ id }) => id === catalog.currentId);
  if (!book) return null;

  const reflections = book.reflections ?? [];
  const progress = book.progress ?? [];
  const chapter = newest([...reflections, ...progress].filter((entry) => {
    if (!entry.chapter && !entry.chapterNote) return false;
    const finished = [entry.chapter, entry.chapterNote].some((value) => /^finished$/i.test(value?.trim()));
    return !finished || Boolean(book.finished);
  }));
  const notStarted = [chapter?.chapter, chapter?.chapterNote]
    .some((value) => /^not[- ]started$/i.test(value?.trim()));
  const listening = notStarted || (!chapter && !book.started)
    ? 'Not started'
    : chapter?.chapterNote || (chapter?.chapter ? `Chapter ${chapter.chapter}` : 'Listening');

  const quoteBook = book.quotes?.length ? book : catalog.books
    .filter((candidate) => candidate.finished && candidate.quotes?.length)
    .sort((a, b) => b.finished.localeCompare(a.finished))[0];
  const selectedQuote = quoteBook && dailyQuote(quoteBook.quotes, day);
  const quote = selectedQuote
    ? { text: selectedQuote.text, author: quoteBook.author, book: quoteBook.title }
    : null;

  const reflection = newest(reflections.filter((entry) => entry.progress || entry.reflection));
  const progressEntry = newest(progress.filter((entry) => entry.text));
  const text = reflection?.progress || reflection?.reflection || progressEntry?.text;
  const report = reflection?.progress?.match(/\breported\b[^“]*?:\s*(“[^”]+”)/i);
  const update = text ? { date: (reflection ?? progressEntry).date, text, excerpt: report?.[1] ?? text } : null;

  return { book, listening, quote, update };
}
