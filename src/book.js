export function parseBookHash(hash) {
  return /^#book\/([^/]+)$/.exec(hash)?.[1] ?? null;
}

export function backHashFor(book, previousTab) {
  if (['#now', '#up-next', '#shelf'].includes(previousTab)) return previousTab;
  if (book?.status === 'finished') return '#shelf';
  if (book?.status === 'queue' || book?.status === 'bench') return '#up-next';
  return '#now';
}

export function buildBook(catalog, id) {
  const book = catalog.books.find((candidate) => candidate.id === id);
  if (!book) return null;

  const { title, author, duration, narrator, category, assigned, started, finished, spotifyUrl } = book;
  const { value, scale, pending = false } = book.rating ?? {};

  return {
    id, title, author, duration, narrator, category, assigned, started, finished, spotifyUrl,
    status: id === catalog.currentId ? 'current' : book.status,
    rating: value == null ? null : `${value}/${scale}`,
    pending,
    points: (book.points ?? []).map(({ n, title, when, who, apply }) => ({
      n, title, when, who: [...(who ?? [])], apply,
    })),
    quotes: (book.quotes ?? []).map(({ text, attribution, chapter }) => ({ text, attribution, chapter })),
    progress: (book.progress ?? []).map(({ date, time, chapter, chapterNote, text, kind }) => ({
      date, time, chapter, chapterNote, text, kind,
    })).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')),
    reflections: (book.reflections ?? []).map(({ date, chapter, chapterNote, reflection, apply, quotes }) => ({
      date, chapter, chapterNote, reflection, apply: [...(apply ?? [])], quotes: [...(quotes ?? [])],
    })).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
  };
}
