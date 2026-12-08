import assert from 'node:assert/strict';
import test from 'node:test';
import type { CollectionEntry } from 'astro:content';
import { getPublishedNews, isNewsPublished } from '../src/lib/news.ts';

function createArticle(id: string, date: string): CollectionEntry<'news'> {
  return {
    id,
    data: {
      title: id,
      date,
      summary: `Resumen de ${id}`,
      cover: '/images/news/tresRaicesHo.webp',
    },
    body: '',
    collection: 'news',
  };
}

test('publica noticias de ayer y hoy, pero no las programadas para mañana o después', () => {
  const instant = new Date('2026-12-08T15:00:00.000Z');

  assert.equal(isNewsPublished(createArticle('ayer', '2026-12-07'), instant), true);
  assert.equal(isNewsPublished(createArticle('hoy', '2026-12-08'), instant), true);
  assert.equal(isNewsPublished(createArticle('manana', '2026-12-09'), instant), false);
  assert.equal(isNewsPublished(createArticle('futura', '2027-01-15'), instant), false);
});

test('cambia la publicación en la medianoche de America/Santiago', () => {
  const article = createArticle('medianoche-chile', '2026-12-09');

  assert.equal(isNewsPublished(article, new Date('2026-12-09T02:59:59.999Z')), false);
  assert.equal(isNewsPublished(article, new Date('2026-12-09T03:00:00.000Z')), true);
});

test('filtra y ordena por fecha e ID sin depender del orden de los Markdown', () => {
  const articles = [
    createArticle('misma-fecha-b', '2026-12-07'),
    createArticle('futura', '2026-12-09'),
    createArticle('antigua', '2026-11-20'),
    createArticle('hoy', '2026-12-08'),
    createArticle('misma-fecha-a', '2026-12-07'),
  ];

  const published = getPublishedNews(articles, new Date('2026-12-08T15:00:00.000Z'));

  assert.deepEqual(
    published.map(({ id }) => id),
    ['hoy', 'misma-fecha-a', 'misma-fecha-b', 'antigua'],
  );
  assert.deepEqual(
    articles.map(({ id }) => id),
    ['misma-fecha-b', 'futura', 'antigua', 'hoy', 'misma-fecha-a'],
  );
});
