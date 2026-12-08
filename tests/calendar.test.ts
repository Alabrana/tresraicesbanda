import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGoogleCalendarUrl,
  buildICalendar,
  DEFAULT_CALENDAR_DURATION_MINUTES,
  escapeICalendarText,
  foldICalendarLine,
  getCalendarInterval,
  getICalendarFilename,
  zonedLocalDateTimeToUtc,
  type CalendarShow,
} from '../src/lib/calendar.ts';

const show: CalendarShow = {
  id: 'fecha-del-puerto',
  title: 'Rock, puerto; y raíz',
  date: '2026-12-18',
  time: '20:00',
  venue: 'Galpón del Puerto',
  city: 'Talcahuano',
  address: 'Calle Uno 123',
  description: 'Primera línea.\nSegunda línea, con coma; y barra \\.',
  guestBands: ['Banda A'],
};

test('convierte horarios chilenos de verano e invierno sin usar la zona del dispositivo', () => {
  assert.equal(
    zonedLocalDateTimeToUtc('2026-01-15', '20:00').toISOString(),
    '2026-01-15T23:00:00.000Z',
  );
  assert.equal(
    zonedLocalDateTimeToUtc('2026-07-15', '20:00').toISOString(),
    '2026-07-16T00:00:00.000Z',
  );
});

test('usa dos horas por defecto y permite que el término cruce medianoche', () => {
  const interval = getCalendarInterval({ date: '2026-12-18', time: '23:30' });

  assert.equal(DEFAULT_CALENDAR_DURATION_MINUTES, 120);
  assert.equal(interval.start.toISOString(), '2026-12-19T02:30:00.000Z');
  assert.equal(interval.end.toISOString(), '2026-12-19T04:30:00.000Z');
  assert.ok(interval.end > interval.start);
});

test('rechaza fechas, horas y duraciones inválidas', () => {
  assert.throws(() => zonedLocalDateTimeToUtc('2026-02-30', '20:00'), RangeError);
  assert.throws(() => zonedLocalDateTimeToUtc('2026-12-18', '25:00'), RangeError);
  assert.throws(() => getCalendarInterval(show, 0), RangeError);
});

test('genera una URL de Google Calendar completa y correctamente codificada', () => {
  const url = new URL(buildGoogleCalendarUrl(show));

  assert.equal(url.origin + url.pathname, 'https://calendar.google.com/calendar/render');
  assert.equal(url.searchParams.get('action'), 'TEMPLATE');
  assert.equal(url.searchParams.get('text'), 'Tres Raíces — Rock, puerto; y raíz');
  assert.equal(url.searchParams.get('dates'), '20261218T230000Z/20261219T010000Z');
  assert.equal(url.searchParams.get('ctz'), 'America/Santiago');
  assert.equal(url.searchParams.get('location'), 'Galpón del Puerto, Calle Uno 123, Talcahuano');
  assert.match(url.searchParams.get('details') ?? '', /https:\/\/tresraicesbanda\.cl\//);
});

test('genera un ICS RFC 5545 con UID estable, UTC, CRLF y textos escapados', () => {
  const first = buildICalendar(show, new Date('2026-12-08T12:00:00.000Z'));
  const second = buildICalendar(show, new Date('2026-12-09T12:00:00.000Z'));

  assert.match(first, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
  assert.match(first, /\r\nUID:fecha-del-puerto@tresraicesbanda\.cl\r\n/);
  assert.match(second, /\r\nUID:fecha-del-puerto@tresraicesbanda\.cl\r\n/);
  assert.match(first, /\r\nDTSTART:20261218T230000Z\r\n/);
  assert.match(first, /\r\nDTEND:20261219T010000Z\r\n/);
  assert.match(first, /SUMMARY:Tres Raíces — Rock\\, puerto\\; y raíz/);
  assert.equal(
    first.includes('Primera línea.\\nSegunda línea\\, con coma\\; y barra \\\\.'),
    true,
  );
  assert.equal(first.endsWith('\r\n'), true);
  assert.equal(first.includes('BEGIN:VALARM'), false);
  assert.equal(getICalendarFilename(show), 'tres-raices-fecha-del-puerto.ics');
});

test('escapa texto y pliega líneas por octetos UTF-8 sin superar 75', () => {
  assert.equal(escapeICalendarText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
  const folded = foldICalendarLine(`DESCRIPTION:${'Raíz '.repeat(30)}`);
  const encoder = new TextEncoder();

  for (const line of folded.split('\r\n')) {
    assert.ok(encoder.encode(line).length <= 75, `${encoder.encode(line).length} octetos`);
  }
  assert.match(folded, /\r\n /);
});
