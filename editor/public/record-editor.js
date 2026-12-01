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
}) {
  const find = (suffix) => document.querySelector(`#${module}-${suffix}`);
  const form = find('form');
  const overview = find('overview');
  const addButton = find('add');
  const fields = form.elements;
  const idField = fields[identifier];
  let editingId;
  let initialFields;
  let suggestId;
  let imageField;

  const getFields = () => Object.fromEntries(new FormData(form));
  const hasChanges = () => !form.hidden && JSON.stringify(getFields()) !== initialFields;

  function renderList() {
    const rows = Object.entries(getRecords()).map(([id, record]) => ({ id, ...rowDetails(id, record) }));
    rows.sort((a, b) => b.sortKey.localeCompare(a.sortKey) || a.id.localeCompare(b.id));
    find('empty').hidden = rows.length > 0;
    find('list').replaceChildren(...rows.map(({ id, title, meta }) => {
      const row = document.createElement('li');
      const details = document.createElement('div');
      const heading = document.createElement('strong');
      const description = document.createElement('small');
      const actions = document.createElement('div');
      heading.textContent = title;
      description.textContent = meta;
      details.append(heading, description);
      actions.className = 'record-actions';
      actions.append(
        actionButton('Editar', title, () => openForm(id)),
        actionButton('Eliminar', title, () => {
          if (!confirm(`¿Eliminar «${title}»? El cambio se aplicará al guardar todos los cambios.`)) return;
          const remaining = { ...getRecords() };
          delete remaining[id];
          updateList(remaining);
        }),
      );
      row.append(details, actions);
      return row;
    }));
  }

  function openForm(id) {
    editingId = id;
    suggestId = id === undefined;
    imageField = fields[imageFields[0]];
    form.reset();
    for (const field of fields) field.setCustomValidity('');
    for (const [name, value] of Object.entries(formValues(id === undefined ? undefined : getRecords()[id]))) {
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
    fields.title.focus();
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
    idField.setCustomValidity(editingId === undefined && Object.hasOwn(records, id) ? labels.duplicate : '');
    for (const field of fields) {
      if (field !== idField && field.required && typeof field.value === 'string') {
        field.setCustomValidity(field.value.trim() ? '' : 'Completa este campo.');
      }
    }
    const record = readRecord(values, {
      availableImages: new Set(getImages()),
      original: editingId === undefined ? undefined : records[editingId],
      invalid: (name, message) => fields[name].setCustomValidity(message),
    });

    if (!form.checkValidity()) {
      reveal();
      form.reportValidity();
      return null;
    }
    return { ...records, [id]: record };
  }

  addButton.addEventListener('click', () => openForm());
  form.addEventListener('input', ({ target }) => {
    target.setCustomValidity('');
    if (target === idField) suggestId = false;
    if (target === fields.title && suggestId) {
      idField.value = identifierFromTitle(target.value);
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
