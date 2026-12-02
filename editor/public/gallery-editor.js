import { createRecordEditor } from './record-editor.js';

export function createGalleryEditor(options) {
  return createRecordEditor({
    ...options,
    module: 'gallery',
    identifier: 'id',
    manualOrder: true,
    primaryField: 'image',
    suggestFrom: (fields) => fields.image.value.trim().split('/').at(-1).replace(/\.[^.]+$/, ''),
    labels: {
      add: 'Nueva foto',
      edit: 'Editar foto',
      idHelp: 'La imagen sugiere un ID. Puedes ajustarlo con minúsculas, números y guiones.',
      fixedId: 'El ID identifica esta foto aunque cambies la imagen o la descripción.',
      duplicate: 'Ya existe una foto con este ID.',
    },
    imageFields: ['image'],
    rowDetails(id, { image, description, visible }) {
      return { image, title: description.trim() || id, meta: `${visible ? 'Visible' : 'Oculta'} · ${id}` };
    },
    formValues(photo) {
      return photo ?? { visible: true };
    },
    readRecord({ id, image, description, visible }, { availableImages, invalid }) {
      const path = image.trim();
      invalid('image', availableImages.has(path) ? '' : 'Selecciona una imagen existente para la galería.');
      return { id, image: path, description, visible: visible === 'on' };
    },
  });
}
