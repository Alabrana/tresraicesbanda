import type { CollectionEntry } from 'astro:content';
import { compareCivilDates, getCivilDateInTimeZone } from './civil-date.ts';

type NewsEntry = CollectionEntry<'news'>;

export function isNewsPublished(article: NewsEntry, instant = new Date()): boolean {
  const currentDateInChile = getCivilDateInTimeZone(instant);

  return compareCivilDates(article.data.date, currentDateInChile) <= 0;
}

export function getPublishedNews(
  articles: NewsEntry[],
  instant = new Date(),
): NewsEntry[] {
  return articles
    .filter((article) => isNewsPublished(article, instant))
    .sort((left, right) => {
      const dateOrder = right.data.date.localeCompare(left.data.date);

      return dateOrder !== 0 ? dateOrder : left.id.localeCompare(right.id);
    });
}
