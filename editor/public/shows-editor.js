import { createRecordEditor, nonEmptyLines } from './record-editor.js';

const STATUS_LABELS = { scheduled: 'Programada', cancelled: 'Cancelada', rescheduled: 'Reprogramada' };

/**
 * @param {Record<string, string>} values
 * @param {{availableImages: Set<string>, original?: import('../../src/lib/contracts.ts').Show, invalid: (name: string, message: string) => void}} context
 * @returns {import('../../src/lib/contracts.ts').Show}
 */
export function readShowRecord(values, { availableImages, original, invalid }) {
  const { id, title, date, time, venue, city, poster, status, visible } = values;
  const show = {
    id, title: title.trim(), date, time, venue: venue.trim(), city: city.trim(),
    poster: poster.trim(), status, visible: visible === 'on',
  };
  invalid('poster', availableImages.has(show.poster) ? '' : 'Selecciona una imagen existente para el afiche.');

  for (const key of ['address', 'description', 'ticketUrl']) {
    const value = values[key].trim();
    if (value) show[key] = value;
  }
  invalid('ticketUrl', show.ticketUrl && !/^https?:/i.test(show.ticketUrl)
    ? 'Usa una dirección que empiece con https:// o http://.' : '');

  const guestBands = nonEmptyLines(values.guestBands);
  if (guestBands.length || original?.guestBands?.length === 0) show.guestBands = guestBands;
  return show;
}

export function createShowsEditor(options) {
  return createRecordEditor({
    ...options,
    module: 'shows',
    identifier: 'id',
    labels: {
      add: 'Nueva tocata',
      edit: 'Editar tocata',
      idHelp: 'Define el nombre del archivo. Usa minúsculas, números y guiones.',
      fixedId: 'El ID mantiene el archivo de esta tocata.',
      duplicate: 'Ya existe una tocata con este ID.',
    },
    imageFields: ['poster'],
    rowDetails(_id, { title, date, time, venue, city, status, visible }) {
      return {
        title,
        meta: [date, time, `${venue}, ${city}`, STATUS_LABELS[status], visible ? 'Visible' : 'Oculta'].join(' · '),
        sortKey: `${date}T${time}`,
      };
    },
    formValues(show) {
      if (!show) return { visible: true };
      return { ...show, guestBands: show.guestBands?.join('\n') ?? '' };
    },
    readRecord: readShowRecord,
  });
}
