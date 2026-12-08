import { CHILE_TIME_ZONE, parseCivilDate } from './civil-date.ts';

export const OFFICIAL_SITE_URL = 'https://tresraicesbanda.cl/';
export const DEFAULT_CALENDAR_DURATION_MINUTES = 120;

export interface CalendarShow {
  id: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  city: string;
  address?: string;
  description?: string;
  guestBands?: string[];
}

export interface CalendarInterval {
  start: Date;
  end: Date;
}

interface LocalDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

const DATE_TIME_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function getDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = DATE_TIME_FORMATTERS.get(timeZone);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat('en-CA', {
    calendar: 'gregory',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    month: '2-digit',
    numberingSystem: 'latn',
    timeZone,
    year: 'numeric',
  });
  DATE_TIME_FORMATTERS.set(timeZone, formatter);
  return formatter;
}

function getLocalParts(instant: Date, timeZone: string): LocalDateTimeParts {
  const parts = Object.fromEntries(
    getDateTimeFormatter(timeZone)
      .formatToParts(instant)
      .filter(({ type }) => ['year', 'month', 'day', 'hour', 'minute'].includes(type))
      .map(({ type, value }) => [type, Number(value)]),
  );

  return parts as unknown as LocalDateTimeParts;
}

function sameLocalDateTime(left: LocalDateTimeParts, right: LocalDateTimeParts): boolean {
  return left.year === right.year
    && left.month === right.month
    && left.day === right.day
    && left.hour === right.hour
    && left.minute === right.minute;
}

function parseLocalDateTime(date: string, time: string): LocalDateTimeParts | null {
  const dateParts = parseCivilDate(date);
  const timeMatch = /^(?:[01]\d|2[0-3]):[0-5]\d$/.exec(time);
  if (!dateParts || !timeMatch) return null;

  const [hour, minute] = time.split(':').map(Number);
  return { ...dateParts, hour, minute };
}

/**
 * Convierte una fecha civil y hora local a un instante real de la zona indicada.
 * Si una hora se repite por un cambio horario, elige la primera ocurrencia. Si la
 * hora local no existe, falla en vez de aplicar un desplazamiento UTC inventado.
 */
export function zonedLocalDateTimeToUtc(
  date: string,
  time: string,
  timeZone = CHILE_TIME_ZONE,
): Date {
  const target = parseLocalDateTime(date, time);
  if (!target) throw new RangeError(`Fecha u hora inválida: ${date} ${time}`);

  const localAsUtc = Date.UTC(
    target.year,
    target.month - 1,
    target.day,
    target.hour,
    target.minute,
  );
  const offsets = new Set<number>();

  for (const hours of [-48, -24, -12, 0, 12, 24, 48]) {
    const probe = new Date(localAsUtc + hours * 60 * 60 * 1000);
    const probeParts = getLocalParts(probe, timeZone);
    const representedAsUtc = Date.UTC(
      probeParts.year,
      probeParts.month - 1,
      probeParts.day,
      probeParts.hour,
      probeParts.minute,
    );
    offsets.add(representedAsUtc - probe.getTime());
  }

  const matches = [...offsets]
    .map((offset) => new Date(localAsUtc - offset))
    .filter((candidate) => sameLocalDateTime(getLocalParts(candidate, timeZone), target))
    .sort((left, right) => left.getTime() - right.getTime());

  const result = matches[0];
  if (!result) {
    throw new RangeError(`La hora local ${date} ${time} no existe en ${timeZone}.`);
  }

  return result;
}

export function getCalendarInterval(
  show: Pick<CalendarShow, 'date' | 'time'>,
  durationMinutes = DEFAULT_CALENDAR_DURATION_MINUTES,
): CalendarInterval {
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    throw new RangeError('La duración del evento debe ser un número entero positivo de minutos.');
  }

  const start = zonedLocalDateTimeToUtc(show.date, show.time);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  if (end.getTime() <= start.getTime()) {
    throw new RangeError('La hora de término debe ser posterior a la hora de inicio.');
  }

  return { start, end };
}

function formatUtcDateTime(value: Date): string {
  if (Number.isNaN(value.getTime())) throw new RangeError('Instante de calendario inválido.');
  return value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function getCalendarTitle(show: CalendarShow): string {
  return `Tres Raíces — ${show.title}`;
}

function getCalendarLocation(show: CalendarShow): string {
  return [show.venue, show.address, show.city]
    .map((part) => part?.trim())
    .filter((part, index, values): part is string => Boolean(part) && values.indexOf(part) === index)
    .join(', ');
}

function getCalendarDescription(show: CalendarShow): string {
  const parts = [show.description?.trim()];
  if (show.guestBands?.length) parts.push(`Junto a ${show.guestBands.join(', ')}.`);
  parts.push(`Más información: ${OFFICIAL_SITE_URL}`);
  return parts.filter(Boolean).join('\n\n');
}

export function buildGoogleCalendarUrl(show: CalendarShow): string {
  const { start, end } = getCalendarInterval(show);
  const url = new URL('https://calendar.google.com/calendar/render');
  url.search = new URLSearchParams({
    action: 'TEMPLATE',
    text: getCalendarTitle(show),
    dates: `${formatUtcDateTime(start)}/${formatUtcDateTime(end)}`,
    details: getCalendarDescription(show),
    location: getCalendarLocation(show),
    ctz: CHILE_TIME_ZONE,
  }).toString();
  return url.toString();
}

export function escapeICalendarText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;');
}

export function foldICalendarLine(line: string): string {
  const encoder = new TextEncoder();
  const folded: string[] = [];
  let segment = '';
  let maxBytes = 75;

  for (const character of line) {
    if (encoder.encode(segment + character).length > maxBytes && segment !== '') {
      folded.push(segment);
      segment = character;
      maxBytes = 74;
    } else {
      segment += character;
    }
  }

  folded.push(segment);
  return folded.join('\r\n ');
}

export function buildICalendar(show: CalendarShow, now = new Date()): string {
  const { start, end } = getCalendarInterval(show);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tres Raices//Agenda en vivo//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${show.id}@tresraicesbanda.cl`,
    `DTSTAMP:${formatUtcDateTime(now)}`,
    `DTSTART:${formatUtcDateTime(start)}`,
    `DTEND:${formatUtcDateTime(end)}`,
    `SUMMARY:${escapeICalendarText(getCalendarTitle(show))}`,
    `DESCRIPTION:${escapeICalendarText(getCalendarDescription(show))}`,
    `LOCATION:${escapeICalendarText(getCalendarLocation(show))}`,
    `URL:${OFFICIAL_SITE_URL}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.map(foldICalendarLine).join('\r\n')}\r\n`;
}

export function getICalendarFilename(show: Pick<CalendarShow, 'id'>): string {
  return `tres-raices-${show.id}.ics`;
}
