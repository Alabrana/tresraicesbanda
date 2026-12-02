export const nonEmptyLines = (value) => value.split('\n').map((line) => line.trim()).filter(Boolean);

function identifierFromTitle(title) {
  return title.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-$/, '');
}

function actionButton(action, title, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = action;
  button.setAttribute('aria-label', `${action}: ${title}`);
  button.addEventListener('click', onClick);
  return button;
}

export function createRecordEditor({
  module, identifier, labels, getRecords, getImages, onUpdate, onChange,
  rowDetails, formValues, readRecord, imageFields,
  manualOrder = false, primaryField = 'title', suggestFrom = (fields) => fields[primaryField].value,
}) {
  const find = (suffix) => document.querySelector(`#${module}-${suffix}`);
  const form = find('form');
  const overview = find('overview');
  const addButton = find('add');
  const list = find('list');
  const orderStatus = find('order-status');
  const fields = form.elements;
  const idField = fields[identifier];
  let editingId;
  let initialFields;
  let suggestId;
  let imageField;
  let draggedId;

  const getFields = () => Object.fromEntries(new FormData(form));
  const hasChanges = () => !form.hidden && JSON.stringify(getFields()) !== initialFields;
  const entries = (records = getRecords()) => manualOrder
    ? records.map((record) => [record[identifier], record]) : Object.entries(records);
  const pack = (records) => manualOrder ? [...records.values()] : Object.fromEntries(records);

  function renderList() {
    const rows = entries().map(([id, record]) => ({ id, ...rowDetails(id, record) }));
    if (!manualOrder) rows.sort((a, b) => b.sortKey.localeCompare(a.sortKey) || a.id.localeCompare(b.id));
    find('empty').hidden = rows.length > 0;
    list.replaceChildren(...rows.map(({ id, title, meta, image }, index) => {
      const row = document.createElement('li');
      const details = document.createElement('div');
      const heading = document.createElement('strong');
      const description = document.createElement('small');
      const actions = document.createElement('div');
      heading.textContent = title;
      description.textContent = meta;
      details.append(heading, description);
      if (image) {
        const preview = document.createElement('img');
        preview.className = 'record-thumbnail';
        preview.alt = '';
        preview.loading = 'lazy';
        preview.src = image;
        row.append(preview);
      }
      actions.className = 'record-actions';
      actions.append(
        actionButton('Editar', title, () => openForm(id)),
        actionButton('Eliminar', title, () => {
          if (!confirm(`¿Eliminar «${title}»? El cambio se aplicará al guardar todos los cambios.`)) return;
          const remaining = new Map(entries());
          remaining.delete(id);
          updateList(pack(remaining));
        }),
      );
      if (manualOrder) addOrderControls(row, actions, { id, title, index, total: rows.length });
      row.append(details, actions);
      return row;
    }));
  }

  function moveRecord(id, to, action) {
    const items = entries();
    const from = items.findIndex(([key]) => key === id);
    if (from < 0 || to < 0 || to >= items.length || from === to) return;

    items.splice(to, 0, items.splice(from, 1)[0]);
    onUpdate(pack(new Map(items)));
    renderList();
    const row = list.children[to];
    const button = row.querySelector(`[data-move="${action}"]:enabled`) ?? row.querySelector('[data-move]:enabled');
    button?.focus();
    orderStatus.textContent = `Foto movida a la posición ${to + 1} de ${items.length}.`;
  }

  function addOrderControls(row, actions, { id, title, index, total }) {
    const handle = document.createElement('span');
    handle.className = 'record-drag-handle';
    handle.textContent = '⠿';
    handle.title = 'Arrastrar foto';
    handle.setAttribute('aria-hidden', 'true');
    handle.draggable = total > 1;
    row.prepend(handle);

    for (const [label, direction] of [['Subir', -1], ['Bajar', 1]]) {
      const to = index + direction;
      const button = actionButton(label, title, () => moveRecord(id, to, direction));
      button.dataset.move = direction;
      button.disabled = to < 0 || to >= total;
      actions.append(button);
    }

    handle.addEventListener('dragstart', (event) => {
      draggedId = id;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
    });
    handle.addEventListener('dragend', () => {
      draggedId = undefined;
      list.querySelector('[data-drop]')?.removeAttribute('data-drop');
    });
    const dropAfter = (event) => {
      const box = row.getBoundingClientRect();
      return event.clientY >= box.top + box.height / 2;
    };
    row.addEventListener('dragover', (event) => {
      if (draggedId === undefined || draggedId === id) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      row.dataset.drop = dropAfter(event) ? 'after' : 'before';
    });
    row.addEventListener('dragleave', (event) => {
      if (!row.contains(event.relatedTarget)) delete row.dataset.drop;
    });
    row.addEventListener('drop', (event) => {
      if (draggedId === undefined || draggedId === id) return;
      event.preventDefault();
      const from = entries().findIndex(([key]) => key === draggedId);
      const insertion = index + Number(dropAfter(event));
      const to = insertion - Number(from < insertion);
      const movedId = draggedId;
      draggedId = undefined;
      delete row.dataset.drop;
      moveRecord(movedId, to, to < from ? -1 : 1);
    });
  }

  function openForm(id) {
    editingId = id;
    suggestId = id === undefined;
    imageField = fields[imageFields[0]];
    form.reset();
    for (const field of fields) field.setCustomValidity('');
    const record = id === undefined ? undefined : new Map(entries()).get(id);
    for (const [name, value] of Object.entries(formValues(record))) {
      if (fields[name].type === 'checkbox') fields[name].checked = value;
      else fields[name].value = value;
    }
    idField.value = id ?? '';
    idField.readOnly = id !== undefined;
    initialFields = JSON.stringify(getFields());
    find('form-title').textContent = suggestId ? labels.add : labels.edit;
    find(`${identifier}-help`).textContent = suggestId ? labels.idHelp : labels.fixedId;
    overview.hidden = true;
    form.hidden = false;
    fields[primaryField].focus();
    onChange();
  }

  function closeForm() {
    form.hidden = true;
    overview.hidden = false;
  }

  function updateList(records) {
    onUpdate(records);
    renderList();
    addButton.focus();
  }

  function collect({ force = false, reveal = () => {} } = {}) {
    const records = getRecords();
    if (!force && !hasChanges()) return records;

    const values = getFields();
    const id = values[identifier];
    const updated = new Map(entries(records));
    idField.setCustomValidity(editingId === undefined && updated.has(id) ? labels.duplicate : '');
    for (const field of fields) {
      if (field !== idField && field.required && typeof field.value === 'string') {
        field.setCustomValidity(field.value.trim() ? '' : 'Completa este campo.');
      }
    }
    const record = readRecord(values, {
      availableImages: new Set(getImages()),
      original: updated.get(editingId),
      invalid: (name, message) => fields[name].setCustomValidity(message),
    });

    if (!form.checkValidity()) {
      reveal();
      form.reportValidity();
      return null;
    }
    updated.set(id, record);
    return pack(updated);
  }

  addButton.addEventListener('click', () => openForm());
  form.addEventListener('input', ({ target }) => {
    target.setCustomValidity('');
    if (target === idField) suggestId = false;
    if (suggestId) {
      idField.value = identifierFromTitle(suggestFrom(fields));
      idField.setCustomValidity('');
    }
    onChange();
  });
  form.addEventListener('focusin', ({ target }) => {
    if (imageFields.includes(target.name)) imageField = target;
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const records = collect({ force: editingId === undefined });
    if (!records) return;
    closeForm();
    updateList(records);
  });
  find('cancel').addEventListener('click', () => {
    if (hasChanges() && !confirm('¿Descartar los cambios de este formulario?')) return;
    closeForm();
    onChange();
    addButton.focus();
  });

  return {
    renderList, closeForm, hasChanges, collect,
    insertImage(path) {
      if (form.hidden) return false;
      if (imageField === fields[imageFields[0]]) imageField.value = path;
      else imageField.value = [imageField.value.trimEnd(), path].filter(Boolean).join('\n');
      imageField.dispatchEvent(new Event('input', { bubbles: true }));
      imageField.focus();
      return true;
    },
  };
}
