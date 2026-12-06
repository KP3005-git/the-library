export function durationMinutes(duration) {
  const match = /^(\d+)h\s*(\d{2})m$/.exec(duration);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function formatDurationMinutes(minutes) {
  if (minutes === null) return '—';
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

export function formatDuration(duration) {
  return formatDurationMinutes(durationMinutes(duration));
}

export function formatDurationsInText(text) {
  return text?.replace(/\b\d+h\d{2}m\b/g, formatDuration);
}
