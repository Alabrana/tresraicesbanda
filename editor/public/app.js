import { createGalleryEditor } from './gallery-editor.js';
import { createNewsEditor } from './news-editor.js';
import { createShowsEditor } from './shows-editor.js';

const MODULES=[
  ['band','La Banda','Presentación, historia e integrantes fijos.','Conserva exactamente los IDs victor, alex y pato. Las fotos pueden quedar vacías o apuntar a una imagen existente.',{intro:'Texto breve.',history:'Historia de la banda.',groupPhoto:'/images/band/Grupal.webp',members:[{id:'victor',name:'Víctor',instrument:'Bajo y voz',photo:'/images/band/Victor.webp',bio:''},{id:'alex',name:'Alex',instrument:'Guitarra',photo:'/images/band/Alex.webp',bio:''},{id:'pato',name:'Patricio (Pato)',instrument:'Batería',photo:'/images/band/Pato.webp',bio:''}]}],
  ['media','Media','Plataformas y videos oficiales.','Cada id usa minúsculas, números y guiones. youtubeUrl debe ser una URL de un video YouTube válido. date y description son opcionales.',{platforms:[{id:'plataforma-oficial',name:'Plataforma',url:'https://ejemplo.cl',visible:true}],videos:[{id:'video-en-vivo',title:'Título confirmado',youtubeUrl:'https://www.youtube.com/watch?v=ajz26n_vkmg',date:'2026-11-16',description:'Descripción opcional.',visible:true}]}],
  ['gallery','Galería','El inicio muestra las primeras tres fotos visibles de esta lista.'],
  ['network','Network','Bandas amigas y sus logos.','Para agregar una banda, inserta un objeto dentro de bands. url es opcional; logo debe ser una imagen existente.',{bands:[{id:'banda-amiga',name:'Nombre de la banda',logo:'/images/logos/logoredondo.webp',url:'https://ejemplo.cl',visible:true}]}],
  ['collaborators','Colaboradores','Franja de colaboradores del inicio.','Para agregar un colaborador, inserta un objeto dentro de collaborators. url es opcional; logo debe ser una imagen existente.',{collaborators:[{id:'colaborador',name:'Nombre del colaborador',logo:'/images/logos/logoredondo.webp',url:'https://ejemplo.cl',visible:true}]}],
  ['site','Datos globales','Contacto y redes oficiales.','contactEmail debe ser un correo válido y contactPhone usar el formato +56 9XXXXXXXX. Los IDs de redes permitidos son instagram, facebook, youtube y tiktok; no dupliques IDs.',{contactEmail:'tresraicesbanda@gmail.com',contactPhone:'+56 983003009',socialLinks:[{id:'instagram',name:'Instagram',url:'https://www.instagram.com/tresraicesbanda'}]}],
  ['news','News','Noticias ordenadas por fecha de publicación.'],
  ['shows','En Vivo','Tocatas ordenadas por fecha, de la más reciente a la más antigua.'],
];
const $ = (selector) => document.querySelector(selector);
const IMAGE_FOLDERS = { band: 'band', gallery: 'gallery', network: 'network', collaborators: 'collaborators', news: 'news', shows: 'shows' };
let initial;
let working;
let current = 'band';
let busy = false;

function setRecords(name, source, records) {
  if (name === 'gallery') source.data.gallery = { ...source.data.gallery, photos: records };
  else source[name] = records;
}

const recordOptions = (name) => ({
  getRecords: () => name === 'gallery' ? working.data.gallery.photos : working[name],
  getImages: () => initial.images,
  onUpdate: (records) => {
    setRecords(name, working, records);
    renderState();
  },
  onChange: renderState,
});
const recordEditors = {
  news: createNewsEditor(recordOptions('news')),
  shows: createShowsEditor(recordOptions('shows')),
  gallery: createGalleryEditor(recordOptions('gallery')),
};

const moduleValue = (name, source) => Object.hasOwn(source.data, name) ? source.data[name] : source[name];
const comparable = (value) => JSON.stringify(value, (_key, entry) => (
  entry && typeof entry === 'object' && !Array.isArray(entry)
    ? Object.fromEntries(Object.keys(entry).sort().map((key) => [key, entry[key]]))
    : entry
));

function changedModules() {
  if (!working) return [];
  return MODULES.map(([name]) => name).filter((name) =>
    recordEditors[name]?.hasChanges() ||
    comparable(moduleValue(name, working)) !== comparable(moduleValue(name, initial)),
  );
}

function renderEditor() {
  const [, title, help, rules, example] = MODULES.find(([id]) => id === current);
  const recordEditor = recordEditors[current];
  $('#module-title').textContent = title;
  $('#module-help').textContent = help;
  for (const name of Object.keys(recordEditors)) $(`#${name}-editor`).hidden = name !== current;
  $('#json-editor').hidden = Boolean(recordEditor);
  $('#json-guide').hidden = Boolean(recordEditor);
  if (recordEditor) {
    recordEditor.renderList();
  } else {
    $('#guide-rules').textContent = rules;
    $('#guide-example').textContent = JSON.stringify(example, null, 2);
    $('#content').value = JSON.stringify(working.data[current], null, 2);
  }
  renderImages();
  $('#tabs').innerHTML = MODULES.map(([id, name]) =>
    `<button type="button" class="${id === current ? 'active' : ''}" data-module="${id}">${name}</button>`,
  ).join('');
  renderState();
}

function renderState(message) {
  const changes = changedModules();
  $('#summary').textContent = changes.length ? `${changes.length} módulo(s) con cambios pendientes: ${changes.join(', ')}.` : 'Sin cambios pendientes.';
  $('#save').disabled = busy || !changes.length;
  $('#state').textContent = message || (changes.includes(current) ? 'Modificado' : 'Sin cambios');
}

function renderImages() {
  const folder = IMAGE_FOLDERS[current];
  $('#images-panel').hidden = !folder;
  if (!folder) return;

  const images = initial.images.filter((path) => path.startsWith(`/images/${folder}/`));
  $('#images-title').textContent = `Imágenes de ${folder}`;
  let help = `No hay imágenes en public/images/${folder}/. Copia allí el archivo antes de usarlo en este módulo.`;
  if (images.length) {
    const helpByModule = {
      news: 'Con una noticia abierta, selecciona una miniatura para elegir su portada. Para sumar fotos al final, activa primero el campo Imágenes adicionales.',
      shows: 'Con una tocata abierta, selecciona una miniatura para elegir su afiche.',
      gallery: 'Abre el formulario de una foto y selecciona una miniatura para elegir la imagen.',
    };
    help = helpByModule[current] ?? 'Selecciona una ruta para insertarla en la posición actual del editor.';
  }
  $('#images-help').textContent = help;
  $('#image-list').replaceChildren(...images.map((path) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.image = path;
    button.title = `Insertar ${path}`;
    const image = document.createElement('img');
    image.src = path;
    image.alt = '';
    image.loading = 'lazy';
    const label = document.createElement('span');
    label.textContent = path;
    button.append(image, label);
    return button;
  }));
}

function setBusy(value) {
  busy = value;
  $('#tabs').inert = value;
  $('.editing-layout').inert = value;
  $('#reload').disabled = value;
}

function useSnapshot(snapshot) {
  initial = snapshot;
  working = structuredClone(snapshot);
  for (const editor of Object.values(recordEditors)) editor.closeForm();
  renderEditor();
}

async function load() {
  setBusy(true);
  try {
    const response = await fetch('/api/snapshot');
    if (!response.ok) throw new Error('No fue posible cargar el contenido local.');
    const snapshot = await response.json();
    setBusy(false);
    useSnapshot(snapshot);
  } catch (error) {
    setBusy(false);
    renderState(error.message);
  }
}

function commitText() {
  if (!recordEditors[current]) working.data[current] = JSON.parse($('#content').value);
}

$('#tabs').addEventListener('click', (event) => {
  const button = event.target.closest('[data-module]');
  if (!button || busy || current === button.dataset.module) return;
  try {
    commitText();
    current = button.dataset.module;
    renderEditor();
    $(`[data-module="${current}"]`).focus();
  } catch (error) {
    renderState(error.message);
  }
});

$('#content').addEventListener('input', () => {
  try {
    commitText();
    renderState();
  } catch {
    $('#state').textContent = 'JSON incompleto o inválido';
  }
});

$('#image-list').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-image]');
  if (!button) return;
  const path = button.dataset.image;
  const recordEditor = recordEditors[current];
  if (recordEditor) {
    renderState(recordEditor.insertImage(path) ? 'Imagen seleccionada.' : 'Abre el formulario para seleccionar una imagen.');
    return;
  }
  const input = $('#content');
  input.focus();
  input.setRangeText(JSON.stringify(path), input.selectionStart, input.selectionEnd, 'end');
  input.dispatchEvent(new Event('input'));
  try { await navigator.clipboard.writeText(path); } catch {}
  $('#state').textContent = 'Ruta insertada en el editor.';
});

$('#reload').addEventListener('click', () => {
  if (!busy && confirm('Se descartarán todos los cambios aún no guardados.')) load();
});

$('#save').addEventListener('click', async () => {
  if (busy) return;
  try {
    commitText();
    const payload = { ...working, data: { ...working.data } };
    for (const [name, editor] of Object.entries(recordEditors)) {
      const records = editor.collect({ reveal() {
        if (current === name) return;
        current = name;
        renderEditor();
      } });
      if (!records) return;
      setRecords(name, payload, records);
    }

    setBusy(true);
    renderState('Validando y guardando…');
    const response = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No fue posible guardar.');
    setBusy(false);
    useSnapshot(result);
    renderState('Guardado local completado. Revisa Git y Astro antes de publicar.');
  } catch (error) {
    setBusy(false);
    renderState(error.message);
  }
});

load();
