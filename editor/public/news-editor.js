import { createRecordEditor, nonEmptyLines } from './record-editor.js';

export function createNewsEditor(options) {
  return createRecordEditor({
    ...options,
    module: 'news',
    identifier: 'slug',
    labels: {
      add: 'Nueva noticia',
      edit: 'Editar noticia',
      idHelp: 'Define la dirección de la noticia. Usa minúsculas, números y guiones.',
      fixedId: 'El slug mantiene la dirección de esta noticia.',
      duplicate: 'Ya existe una noticia con este slug.',
    },
    imageFields: ['cover', 'images'],
    rowDetails(slug, { frontmatter: { title, date } }) {
      return { title, meta: `${date} · /news/${slug}/`, sortKey: date };
    },
    formValues(article) {
      if (!article) return {};
      return { ...article.frontmatter, body: article.body, images: article.frontmatter.images?.join('\n') ?? '' };
    },
    readRecord({ title, date, summary, cover, body, images }, { availableImages, invalid }) {
      const coverPath = cover.trim();
      const extraImages = nonEmptyLines(images);
      invalid('cover', availableImages.has(coverPath) ? '' : 'Selecciona una imagen existente para la portada.');
      invalid('images', extraImages.every((path) => availableImages.has(path))
        ? '' : 'Revisa que todas las rutas correspondan a imágenes existentes.');

      const frontmatter = { title: title.trim(), date, summary: summary.trim(), cover: coverPath };
      if (extraImages.length) frontmatter.images = extraImages;
      return { frontmatter, body };
    },
  });
}
