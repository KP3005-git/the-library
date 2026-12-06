import { formatDay } from './now.js';

export function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}

export function bookDate(label, date) {
  const time = node('time', formatDay(date));
  time.dateTime = date;
  const item = node('span', `${label} `);
  item.append(time);
  return item;
}
