import assert from 'node:assert/strict';
import test from 'node:test';
import { parseNews, serializeNews } from '../editor/server.mjs';
import { readShowRecord } from '../editor/public/shows-editor.js';
import { showSchema } from '../src/lib/contracts.ts';

test('el editor conserva el frontmatter y cuerpo de una noticia al serializar', () => {
  const article = {
    frontmatter: {
      title: 'Noticia de prueba',
      date: '2026-11-16',
      summary: 'Resumen de prueba.',
      cover: '/images/news/prueba.webp',
      images: ['/images/news/prueba.webp'],
    },
    body: 'Contenido de prueba.\n',
  };

  assert.deepEqual(parseNews(serializeNews(article)), article);
});

test('el editor rechaza una noticia sin frontmatter delimitado', () => {
  assert.throws(() => parseNews('Sin frontmatter'));
});

const showForm = {
  id: 'tocata-tecnica', title: ' Tocata técnica ', date: '2026-12-01', time: '21:30',
  venue: ' Sala de prueba ', city: 'Talcahuano', poster: '/images/shows/tresRaicesZalsipuedes.webp',
  status: 'scheduled', address: '', description: ' ', ticketUrl: '', guestBands: '',
};

test('el formulario de tocata conserva el ID, omite campos opcionales vacíos y guarda la visibilidad desactivada', () => {
  const show = readShowRecord(showForm, { availableImages: new Set([showForm.poster]), invalid() {} });
  assert.deepEqual(show, {
    id: 'tocata-tecnica', title: 'Tocata técnica', date: '2026-12-01', time: '21:30',
    venue: 'Sala de prueba', city: 'Talcahuano', poster: showForm.poster, status: 'scheduled', visible: false,
  });
  assert.equal(showSchema.safeParse(show).success, true);
});

test('el formulario recoge bandas por línea y marca un afiche inexistente o un enlace que no sea HTTP/HTTPS', () => {
  const errors = new Map<string, string>();
  const show = readShowRecord({
    ...showForm, visible: 'on', ticketUrl: 'ftp://ejemplo.test', guestBands: ' Banda A\n\nBanda B ',
  }, { availableImages: new Set(), invalid: (name, message) => errors.set(name, message) });
  assert.deepEqual(show.guestBands, ['Banda A', 'Banda B']);
  assert.equal(show.visible, true);
  assert.match(errors.get('poster') ?? '', /imagen existente/);
  assert.match(errors.get('ticketUrl') ?? '', /https/);
});
