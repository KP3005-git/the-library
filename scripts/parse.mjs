import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sanitizeText, sanitizeValue } from './privacy.mjs';

const WEEKDAYS = 'Mon|Tue|Wed|Thu|Fri|Sat|Sun';
const MONTHS = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec';
const DATE_CORE = `(?:(?:${WEEKDAYS})\\s+)?((?:${MONTHS})\\s+\\d{1,2}(?:,\\s*\\d{4})?)`;

export function slugify(title) {
  return String(title)
    .toLowerCase()
    .replaceAll('$', '')
    .replaceAll('*', '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeTitle(title) {
  return slugify(title).replace(/^(the|a|an)-/, '');
}

export function pickBookId(title, knownIds = []) {
  const full = slugify(title);
  const exact = knownIds.find((id) => id === full);
  if (exact) return exact;
  const prefixed = knownIds
    .filter((id) => full === id || full.startsWith(`${id}-`) || id.startsWith(`${full}-`))
    .sort((a, b) => b.length - a.length);
  if (prefixed[0]) return prefixed[0];
  const loose = knownIds.find((id) => {
    const a = normalizeTitle(id);
    const b = normalizeTitle(full);
    return a === b || b.startsWith(`${a}-`) || a.startsWith(`${b}-`);
  });
  return loose || full;
}

function splitSections(markdown) {
  const sections = {};
  let current = null;
  const lines = [];
  const flush = () => {
    if (current) sections[current] = lines.join('\n').trim();
  };
  for (const line of markdown.split(/\r?\n/)) {
    const heading = line.match(/^##\s+(.+)$/);
    if (heading) {
      flush();
      current = heading[1].trim();
      lines.length = 0;
    } else {
      lines.push(line);
    }
  }
  flush();
  return sections;
}

function parseMetaParts(meta) {
  const result = { duration: null, narrator: null, category: null };
  const parts = meta.split(',').map((part) => part.trim()).filter(Boolean);
  const leftover = [];
  for (const part of parts) {
    if (/^\d+h\d{2}m$/.test(part)) result.duration = part;
    else if (/^narr\.\s+/i.test(part)) result.narrator = part.replace(/^narr\.\s+/i, '').trim();
    else leftover.push(part);
  }
  if (leftover.length) result.category = leftover.join(', ');
  return result;
}

function parseIsoishDate(raw, fallbackYear) {
  if (!raw) return null;
  const trimmed = raw.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  const match = trimmed.match(new RegExp(`^(${MONTHS})\\s+(\\d{1,2})(?:\\s+(\\d{4}))?$`));
  if (!match) return null;
  const months = {
    Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
    Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
  };
  const year = match[3] || fallbackYear;
  if (!year) return null;
  return `${year}-${months[match[1]]}-${match[2].padStart(2, '0')}`;
}

function firstYearIn(text) {
  const match = String(text).match(/\b(20\d{2})\b/);
  return match ? match[1] : null;
}

function parseDatesFromRest(text) {
  const year = firstYearIn(text);
  const assigned = text.match(new RegExp(`Assigned(?:\\s+${DATE_CORE})?`, 'i'));
  const started = text.match(new RegExp(`Started\\s+${DATE_CORE}`, 'i'));
  const finished = text.match(new RegExp(`finished\\s+${DATE_CORE}`, 'i'));
  const queued = text.match(new RegExp(`Queued\\s+${DATE_CORE}`, 'i'));
  return {
    assigned: assigned?.[1] ? parseIsoishDate(assigned[1], year) : null,
    started: started?.[1] ? parseIsoishDate(started[1], year) : null,
    finished: finished?.[1] ? parseIsoishDate(finished[1], year) : null,
    queued: queued?.[1] ? parseIsoishDate(queued[1], year) : null,
  };
}

function parseRating(text) {
  const match = text.match(/Rating:\s*([^\n.]*?(?:\.\d+)?(?:\s*\/\s*\d+)?)(?:\.|$)/i);
  if (!match) return { value: null, scale: 10, pending: false };
  const raw = match[1].trim();
  if (/pending/i.test(raw)) return { value: null, scale: 10, pending: true };
  const number = raw.match(/(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?/);
  if (!number) return { value: null, scale: 10, pending: false };
  return {
    value: Number(number[1]),
    scale: number[2] ? Number(number[2]) : 10,
    pending: false,
  };
}

function isDateBullet(line) {
  return new RegExp(`^-\\s+(?:${WEEKDAYS})\\s+`).test(line);
}

export function parseBookLine(rawLine, { status, order = null } = {}) {
  let line = rawLine.trim();
  if (line.match(/^\d+\.\s+/)) line = `- ${line.replace(/^\d+\.\s+/, '')}`;
  if (!line.startsWith('- ')) return { skipped: true, reason: 'not-bullet', line: rawLine };
  if (isDateBullet(line)) return { skipped: true, reason: 'date-bullet', line: rawLine, text: line.slice(2).trim() };

  let body = line.slice(2).trim();
  let spotifyUrl = null;
  const urlMatch = body.match(/https:\/\/open\.spotify\.com\/\S+/);
  if (urlMatch) {
    spotifyUrl = urlMatch[0].replace(/[.,;]+$/, '');
    body = `${body.slice(0, urlMatch.index)} ${body.slice(urlMatch.index + urlMatch[0].length)}`.replace(/\s+-\s+/g, ' ').trim();
  }

  const metaMatch = body.match(/^(.*?)\s+\(([^)]+)\)\.?\s*(.*)$/);
  if (!metaMatch) return { skipped: true, reason: 'unparsed', line: rawLine };
  const left = metaMatch[1].trim();
  const comma = left.lastIndexOf(',');
  if (comma === -1) return { skipped: true, reason: 'no-author', line: rawLine };
  const title = left.slice(0, comma).trim();
  const author = left.slice(comma + 1).trim();
  const meta = parseMetaParts(metaMatch[2]);
  const rest = metaMatch[3].trim();
  const dates = parseDatesFromRest(`${body} ${rest}`);
  const rating = parseRating(body);

  let category = meta.category;
  if (!category) {
    const topic = rest.match(/\b(Communication skills|personal finance|relationships(?:\/communication)?|work skills|self-improvement|communication)\b/i);
    if (topic) {
      const value = topic[1];
      category = /communication skills/i.test(value) ? 'communication' : value.toLowerCase();
    }
  }

  return {
    title,
    author,
    duration: meta.duration,
    narrator: meta.narrator,
    category,
    spotifyUrl,
    status,
    queueOrder: status === 'queue' ? order : null,
    assigned: dates.assigned || dates.queued,
    started: dates.started,
    finished: dates.finished,
    rating,
    rawRest: rest,
  };
}

export function parseReadingLog(markdown) {
  const sections = splitSections(markdown);
  const books = [];
  const progress = [];
  let skippedHours = false;

  const current = sections['Current book'] || '';
  for (const line of current.split('\n')) {
    if (!line.startsWith('- ')) continue;
    const parsed = parseBookLine(line, { status: 'current' });
    if (parsed.skipped) continue;
    books.push(parsed);
  }

  if (sections['Spotify hours']) skippedHours = true;

  const queue = sections['Up next (queue)'] || '';
  for (const line of queue.split('\n')) {
    const numbered = line.match(/^(\d+)\.\s+(.+)$/);
    if (!numbered) continue;
    const parsed = parseBookLine(`- ${numbered[2]}`, { status: 'queue', order: Number(numbered[1]) });
    if (!parsed.skipped) books.push(parsed);
  }

  const finished = sections['Finished (title, date, rating, notes)'] || '';
  for (const line of finished.split('\n')) {
    if (!line.startsWith('- ')) continue;
    const parsed = parseBookLine(line, { status: 'finished' });
    if (!parsed.skipped) books.push(parsed);
  }

  const daily = sections['Daily progress'] || '';
  for (const line of daily.split('\n')) {
    if (!line.startsWith('- ')) continue;
    progress.push(parseProgressBullet(line.slice(2).trim()));
  }

  const bench = sections['Bench (verified backups)'] || '';
  for (const line of bench.split('\n')) {
    if (!line.startsWith('- ')) continue;
    const parsed = parseBookLine(line, { status: 'bench' });
    if (parsed.skipped && parsed.reason === 'date-bullet') {
      progress.push(parseProgressBullet(parsed.text));
    } else if (!parsed.skipped) {
      books.push(parsed);
    }
  }

  return { books, progress, skippedHours, dailyProgressCount: (daily.match(/^- /gm) || []).length };
}

function parseProgressBullet(text) {
  const dateMatch = text.match(new RegExp(`^(?:${WEEKDAYS})\\s+((?:${MONTHS})\\s+\\d{1,2},\\s+\\d{4})(?:\\s+(\\d{1,2}:\\d{2}\\s*[AP]M))?\\s*:\\s*(.*)$`, 'is'));
  const rest = dateMatch ? dateMatch[3].trim() : text;
  const iso = dateMatch ? parseIsoishDate(dateMatch[1], firstYearIn(dateMatch[1])) : null;
  const chapter = parseChapterNote(rest);
  const kind = chapter.chapter || /beginning of chapter|middle of chapter|almost done|finished|started/i.test(rest)
    ? 'chapter'
    : 'event';
  return {
    date: iso,
    time: dateMatch?.[2] ? dateMatch[2].replace(/\s+/g, ' ').trim() : null,
    chapter: chapter.chapter,
    chapterNote: chapter.chapterNote,
    text: sanitizeText(rest),
    kind: chapter.chapter ? 'chapter' : kind,
  };
}

function parseChapterNote(text) {
  const finished = /\bfinished\b/i.test(text) && /book|the mom test|atomic habits|e-myth|co-intelligence|how to win friends/i.test(text)
    ? { chapter: 'finished', chapterNote: 'finished' }
    : null;
  const patterns = [
    /beginning of chapter\s+(\d+)/i,
    /middle of chapter\s+(\d+)/i,
    /start of chapter\s+(\d+)/i,
    /just started chapter\s+(\d+)/i,
    /a little into chapter\s+(\d+)/i,
    /halfway through chapter\s+(\d+)/i,
    /almost done with chapter\s+(\d+)/i,
    /nearly done with chapter\s+(\d+)/i,
    /just about done with chapter\s+(\d+)/i,
    /(\d+)\s+min(?:utes)? left in chapter\s+(\d+)/i,
    /(\d+)\s+minutes into chapter\s+(\d+)/i,
    /on chapter\s+(\d+)/i,
    /chapter\s+(\d+)/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const chapter = match[2] || match[1];
      return { chapter: String(chapter), chapterNote: match[0] };
    }
  }
  if (finished) return finished;
  return { chapter: null, chapterNote: null };
}

export function parseNotes(markdown) {
  const titleLine = markdown.match(/^#\s+(.+?)\s+—\s+(.+)$/m);
  const title = titleLine?.[1].trim() || null;
  const author = titleLine?.[2].trim() || null;
  const attributionLine = markdown.match(/^From\s+\*(.+?)\*\s+by\s+(.+?)(?:\s+\(|$)/m);
  const defaultAttribution = attributionLine
    ? `From ${attributionLine[1]} by ${attributionLine[2].trim().replace(/:$/, '')}`
    : (title && author ? `From ${title} by ${author}` : null);

  const points = [];
  const pointRegex = /^(\d+)\.\s+\*\*(.+?)\*\*\s*$/gm;
  const matches = [...markdown.matchAll(pointRegex)];
  for (let i = 0; i < matches.length; i += 1) {
    const start = matches[i].index + matches[i][0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : markdown.search(/^## Verified quotes/m);
    const body = markdown.slice(start, end === -1 ? undefined : end);
    const when = body.match(/-\s+When:\s+([\s\S]*?)(?=\n\s*-\s+(?:Who|Apply):|\n\s*\d+\.|\n## |$)/);
    const who = body.match(/-\s+Who:\s+(.+)$/m);
    const apply = body.match(/-\s+Apply:\s+([\s\S]*?)(?=\n\s*\d+\.|\n## |$)/);
    points.push({
      n: Number(matches[i][1]),
      title: matches[i][2].trim(),
      when: when ? sanitizeText(when[1]) : null,
      who: who ? who[1].split(',').map((name) => name.trim()).filter(Boolean) : [],
      apply: apply ? sanitizeText(apply[1]) : null,
    });
  }

  const quotes = [];
  const quotesBlock = markdown.split(/^## Verified quotes\s*$/m)[1] || '';
  for (const line of quotesBlock.split('\n')) {
    const item = line.match(/^-\s+(.+)$/);
    if (!item) continue;
    const raw = item[1].trim();
    const chapter = raw.match(/\(ch\.?\s*(\d+)\)\s*$/i);
    const text = raw
      .replace(/\s*\(ch\.?\s*\d+\)\s*$/i, '')
      .replace(/^"|"$/g, '')
      .trim();
    quotes.push({
      text,
      attribution: defaultAttribution,
      chapter: chapter ? chapter[1] : null,
    });
  }

  return { title, author, points, quotes };
}

function consumeLabeledBlock(lines, start, label) {
  const first = lines[start];
  const header = first.match(new RegExp(`^-\\s+${label}:\\s*(.*)$`, 'i'));
  if (!header) return null;
  const collected = [header[1]];
  let index = start + 1;
  while (index < lines.length) {
    const line = lines[index];
    if (/^###\s+/.test(line) || /^##\s+/.test(line)) break;
    if (/^-\s+(Chapter|Progress|Reflection|Apply|Quotes):/i.test(line)) break;
    collected.push(line);
    index += 1;
  }
  return { value: collected.join('\n').trim(), next: index };
}

function parseApplyOrQuotes(block) {
  const lower = block.toLowerCase();
  if (!block || /^(none|none sent|none recovered)$/i.test(block)) return [];
  const items = [];
  for (const line of block.split('\n')) {
    const bullet = line.match(/^\s*-\s+(.+)$/);
    if (bullet) items.push(bullet[1].trim().replace(/^"|"$/g, ''));
  }
  if (items.length) return items;
  return [block];
}

export function parseReflections(markdown, bookId) {
  const entries = [];
  const lines = markdown.split(/\r?\n/);
  let headingTitle = null;
  let headingAuthor = null;
  let date = null;
  let cursor = 0;
  const startEntry = (iso) => {
    date = iso;
    return { chapter: null, chapterNote: null, progress: null, reflection: null, apply: [], quotes: [] };
  };
  let current = null;

  const push = () => {
    if (!current || !date) return;
    entries.push({
      id: `${bookId}-${date}`,
      bookId,
      date,
      chapter: current.chapter,
      chapterNote: current.chapterNote,
      progress: current.progress,
      reflection: current.reflection,
      apply: current.apply,
      quotes: current.quotes,
      source: 'chat',
    });
  };

  while (cursor < lines.length) {
    const line = lines[cursor];
    const bookHead = line.match(/^##\s+(.+?)\s+—\s+(.+)$/);
    if (bookHead) {
      headingTitle = bookHead[1].trim();
      headingAuthor = bookHead[2].trim();
      cursor += 1;
      continue;
    }
    const day = line.match(/^###\s+(\d{4}-\d{2}-\d{2})\s*$/);
    if (day) {
      push();
      current = startEntry(day[1]);
      cursor += 1;
      continue;
    }
    if (current) {
      const chapter = consumeLabeledBlock(lines, cursor, 'Chapter');
      if (chapter) {
        current.chapterNote = sanitizeText(chapter.value) || null;
        const parsed = parseChapterNote(chapter.value);
        const leading = chapter.value.match(/^(\d+)\b/);
        if (/^finished\b/i.test(chapter.value.trim())) current.chapter = 'finished';
        else if (/^not started\b/i.test(chapter.value.trim())) current.chapter = 'not-started';
        else if (/^not reported\b/i.test(chapter.value.trim())) current.chapter = null;
        else current.chapter = parsed.chapter || (leading ? leading[1] : sanitizeText(chapter.value));
        cursor = chapter.next;
        continue;
      }
      const progress = consumeLabeledBlock(lines, cursor, 'Progress');
      if (progress) {
        current.progress = sanitizeText(progress.value);
        cursor = progress.next;
        continue;
      }
      const reflection = consumeLabeledBlock(lines, cursor, 'Reflection');
      if (reflection) {
        current.reflection = sanitizeText(reflection.value);
        cursor = reflection.next;
        continue;
      }
      const apply = consumeLabeledBlock(lines, cursor, 'Apply');
      if (apply) {
        current.apply = parseApplyOrQuotes(apply.value).map(sanitizeText).filter(Boolean);
        cursor = apply.next;
        continue;
      }
      const quotes = consumeLabeledBlock(lines, cursor, 'Quotes');
      if (quotes) {
        current.quotes = parseApplyOrQuotes(quotes.value).map(sanitizeText).filter(Boolean);
        cursor = quotes.next;
        continue;
      }
    }
    cursor += 1;
  }
  push();
  return { title: headingTitle, author: headingAuthor, entries };
}

async function readIfExists(path) {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export async function parseSnapshot(snapshotDir) {
  const logText = await readIfExists(join(snapshotDir, 'reading-log.md'));
  if (!logText) throw new Error(`reading-log.md not found in ${snapshotDir}`);

  const notesDir = join(snapshotDir, 'book-notes');
  let noteEntries = [];
  try {
    noteEntries = (await readdir(notesDir, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
      .map((entry) => entry.name)
      .sort();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const noteFiles = noteEntries.filter((name) => !name.endsWith('-reflections.md'));
  const reflectionFiles = noteEntries.filter((name) => name.endsWith('-reflections.md'));
  const knownIds = [
    ...noteFiles.map((name) => name.replace(/\.md$/, '')),
    ...reflectionFiles.map((name) => name.replace(/-reflections\.md$/, '')),
  ];

  const notesById = {};
  for (const name of noteFiles) {
    const id = name.replace(/\.md$/, '');
    const parsed = parseNotes(await readFile(join(notesDir, name), 'utf8'));
    notesById[id] = { id, file: name, ...parsed };
  }

  const reflectionsById = {};
  for (const name of reflectionFiles) {
    const id = name.replace(/-reflections\.md$/, '');
    const parsed = parseReflections(await readFile(join(notesDir, name), 'utf8'), id);
    reflectionsById[id] = parsed;
  }

  const { books, progress, skippedHours, dailyProgressCount } = parseReadingLog(logText);

  const booksWithIds = books.map((book) => ({
    ...book,
    id: pickBookId(book.title, knownIds),
  }));
  const progressById = assignProgress(progress, booksWithIds);

  const catalogBooks = booksWithIds.map((book) => {
    const notes = notesById[book.id];
    const reflections = reflectionsById[book.id]?.entries || [];
    const { rawRest, ...rest } = book;
    void rawRest;
    return sanitizeValue({
      ...rest,
      rating: book.rating || { value: null, scale: 10, pending: false },
      progress: progressById.get(book.id) || [],
      points: notes?.points || [],
      quotes: notes?.quotes || [],
      reflections,
    });
  });

  const current = catalogBooks.find((book) => book.status === 'current');
  const catalog = {
    generatedAt: new Date().toISOString(),
    sourceSnapshot: 'library-migration',
    currentId: current?.id || null,
    books: catalogBooks,
  };

  const counts = {
    books: catalogBooks.length,
    current: catalogBooks.filter((book) => book.status === 'current').length,
    queue: catalogBooks.filter((book) => book.status === 'queue').length,
    bench: catalogBooks.filter((book) => book.status === 'bench').length,
    finished: catalogBooks.filter((book) => book.status === 'finished').length,
    notesFiles: noteFiles.length,
    points: Object.values(notesById).reduce((sum, note) => sum + note.points.length, 0),
    quotes: Object.values(notesById).reduce((sum, note) => sum + note.quotes.length, 0),
    dailyProgressBullets: dailyProgressCount,
    progressRecords: progress.length,
    reflectionFiles: reflectionFiles.length,
    reflections: Object.values(reflectionsById).reduce((sum, item) => sum + item.entries.length, 0),
    skippedSpotifyHours: skippedHours,
  };

  return { catalog, counts, progress };
}

const BOOK_ALIASES = {
  'atomic-habits': ['atomic habits'],
  'the-mom-test': ['the mom test', 'mom test'],
  'the-e-myth-revisited': ['e-myth revisited', 'the e-myth revisited', 'e-myth'],
  'co-intelligence': ['co-intelligence'],
  'how-to-win-friends-and-influence-people': ['how to win friends and influence people', 'how to win friends'],
  'the-like-switch': ['the like switch', 'like switch'],
  'die-with-zero': ['die with zero'],
  'no-more-mr-nice-guy': ['no more mr. nice guy', 'no more mr nice guy'],
  '100m-offers': ['$100m offers', '100m offers'],
  'the-subtle-art-of-not-giving-a-fck': ['subtle art'],
  'the-money-book-for-the-young-fabulous-broke': ['money book'],
};

function bookNames(book) {
  const aliases = BOOK_ALIASES[book.id] || [];
  const title = book.title.toLowerCase();
  const short = title.split(':')[0].trim();
  return [...new Set([title, short, ...aliases])].sort((a, b) => b.length - a.length);
}

function bookIdFromText(text, books) {
  const haystack = text.toLowerCase();
  let found = null;
  let foundAt = Infinity;
  let foundLen = 0;
  for (const book of books) {
    for (const name of bookNames(book)) {
      if (name.length < 6) continue;
      const at = haystack.indexOf(name);
      if (at === -1) continue;
      if (at < foundAt || (at === foundAt && name.length > foundLen)) {
        found = book.id;
        foundAt = at;
        foundLen = name.length;
      }
    }
  }
  return found;
}

function assignProgress(progress, books) {
  const byId = new Map(books.map((book) => [book.id, []]));
  // Snapshot bullets are newest-first. Walk oldest-first so bare chapter
  // lines inherit the book that was in progress.
  let activeId = null;
  for (const item of [...progress].reverse()) {
    const mentioned = bookIdFromText(`${item.text} ${item.chapterNote || ''}`, books);
    if (mentioned) activeId = mentioned;
    const id = mentioned || activeId;
    if (id && byId.has(id)) byId.get(id).push(item);
  }
  for (const items of byId.values()) {
    items.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.time || '').localeCompare(String(a.time || '')));
  }
  return byId;
}

export function summarizeCatalog(catalog, counts) {
  return counts;
}
