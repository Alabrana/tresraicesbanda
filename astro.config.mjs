import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

const newsDirectory = new URL('./src/content/news/', import.meta.url).href;
const newsLinks = {
  name: 'news-links-in-new-tab',
  element: {
    filter: ['a'],
    visit(node, context) {
      const href = node.properties?.href;
      if (!context.fileURL?.href.startsWith(newsDirectory) || typeof href !== 'string' || node.properties.download !== undefined) return;
      const value = href.trim();
      if (!value || value.startsWith('#')) return;
      const url = URL.parse(value, 'https://tresraicesbanda.cl');
      if (url?.protocol !== 'https:' && url?.protocol !== 'http:') return;

      const rel = String(node.properties.rel ?? '').split(/\s+/).filter(Boolean);
      context.setProperty(node, 'target', '_blank');
      context.setProperty(node, 'rel', [...new Set([...rel, 'noopener', 'noreferrer'])].join(' '));
    },
  },
};

export default defineConfig({
  site: 'https://tresraicesbanda.cl',
  output: 'static',
  markdown: {
    processor: satteri({ hastPlugins: [newsLinks] }),
  },
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith('/404') && !page.endsWith('/404.html'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
