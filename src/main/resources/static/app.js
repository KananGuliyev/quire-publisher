'use strict';

const content = document.querySelector('#content');
const labels = {overview: 'Overview', catalog: 'Catalog', authors: 'Authors', releases: 'Release schedule'};
const stages = {DRAFT: 'Draft', EDITING: 'Editing', PRODUCTION: 'Production', PUBLISHED: 'Published'};
const formats = {HARDCOVER: 'Hardcover', PAPERBACK: 'Paperback'};
const dollars = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const integer = new Intl.NumberFormat('en-US');
const dates = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
const catalog = {q: '', status: '', imprintId: '', page: 1};
const schedule = {from: '', to: ''};
const bookDialog = document.querySelector('#book-dialog');
const bookForm = document.querySelector('#book-form');
const authorDialog = document.querySelector('#author-dialog');
const authorForm = document.querySelector('#author-form');
const deleteDialog = document.querySelector('#delete-dialog');
const deleteForm = document.querySelector('#delete-form');
let directoryQuery = '';
let view = 'overview';
let renderNumber = 0;
let bookOpening = false;
let editingBook = null;
let authorChoices = [];
let creditIds = [];
let toastTimer;

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => (
    {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]
  ));
}

async function api(path, method = 'GET', data) {
  const options = {method, headers: {Accept: 'application/json'}};
  if (data !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(data);
  }
  const response = await fetch('/api' + path, options);
  if (response.status === 204) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message || 'The request could not be completed. Try again.');
  return body;
}

function queryString(filters) {
  return new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== '')).toString();
}

function heading(title, description, action = '') {
  return `<div class="page-heading"><div><h1>${escape(title)}</h1><p>${escape(description)}</p></div>${action}</div>`;
}

function pill(status) {
  return `<span class="pill ${escape(status.toLowerCase())}">${escape(stages[status])}</span>`;
}

function dateLabel(date) {
  return date ? dates.format(new Date(date + 'T00:00:00Z')) : '—';
}

function bookLink(id, title) {
  return `<button class="title-link" type="button" data-action="edit-book" data-id="${escape(id)}">${escape(title)}</button>`;
}

function selectOptions(choices, selectedValue = '') {
  return choices.map(({id, name}) =>
    `<option value="${escape(id)}"${String(id) === String(selectedValue) ? ' selected' : ''}>${escape(name)}</option>`
  ).join('');
}

function table(headers, rows, label, numeric = []) {
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="${escape(label)}"><table aria-label="${escape(label)}"><thead><tr>${
    headers.map((header, index) => `<th scope="col"${numeric.includes(index) ? ' class="number"' : ''}>${escape(header)}</th>`).join('')
  }</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

function showToast(message, error = false) {
  const element = document.querySelector('#toast');
  clearTimeout(toastTimer);
  element.textContent = message;
  element.classList.toggle('has-error', error);
  element.hidden = false;
  toastTimer = setTimeout(() => { element.hidden = true; }, 4000);
}

async function overview() {
  const {totals, stages: counts, imprints, upcoming} = await api('/overview');
  const metrics = [
    ['Catalog titles', totals.titles, '▤'], ['Authors', totals.authors, '◇'],
    ['Imprints', totals.imprints, '▦'], ['Release plans', totals.plans, '◷']
  ].map(([label, count, mark]) =>
    `<article class="metric"><span>${label}</span><strong>${integer.format(count)}</strong><span aria-hidden="true" class="metric-icon">${mark}</span></article>`
  ).join('');
  const pipeline = Object.entries(stages).map(([status, label]) => {
    const count = counts.find(item => item.status === status)?.titleCount ?? 0;
    const width = totals.titles ? 100 * count / totals.titles : 0;
    return `<button class="pipeline-row" type="button" data-action="filter-status" data-status="${status}">
      <span class="pipeline-label"><span>${label}</span><span>${integer.format(count)}</span></span>
      <span class="track" aria-hidden="true"><span class="${status.toLowerCase()}" style="width:${width}%"></span></span>
    </button>`;
  }).join('');
  const appointments = upcoming.length ? table(['Title', 'Release', 'Status'], upcoming.map(release =>
    `<tr><td>${bookLink(release.bookId, release.title)}<span class="subline">${escape(release.imprint)}</span></td>
      <td class="date">${dateLabel(release.releaseDate)}</td><td>${pill(release.status)}</td></tr>`
  ), 'Upcoming releases') : '<p class="empty">There are no upcoming unpublished titles.</p>';
  const summary = table(['Imprint', 'Editorial focus', 'Titles', 'Planned copies'], imprints.map(imprint =>
    `<tr><td><button class="text-button" type="button" data-action="filter-imprint" data-id="${imprint.id}">${escape(imprint.name)}</button></td>
      <td>${escape(imprint.focus)}</td><td class="number">${integer.format(imprint.titleCount)}</td>
      <td class="number">${integer.format(imprint.plannedCopies)}</td></tr>`
  ), 'Catalog by imprint', [2, 3]);
  return heading('Publishing overview', 'Track your catalog, editorial pipeline, and scheduled releases.')
    + `<section class="metrics" aria-label="Catalog totals">${metrics}</section>
      <div class="dashboard-grid">
        <section class="surface"><div class="panel-header"><h2>Upcoming releases</h2><a class="text-button" href="#releases">View schedule →</a></div>${appointments}</section>
        <section class="surface"><div class="panel-header"><h2>Editorial pipeline</h2></div><div class="panel-content pipeline">${pipeline}</div></section>
      </div>
      <section class="surface"><div class="panel-header"><h2>Catalog by imprint</h2></div>${summary}</section>`;
}

async function catalogView() {
  const filters = {...catalog, size: 8};
  const [result, choices] = await Promise.all([api('/books?' + queryString(filters)), api('/lookups')]);
  const statuses = Object.entries(stages).map(([id, name]) => ({id, name}));
  const filtersHtml = `<form id="catalog-filters" class="filters">
    <label class="search">Search<input name="q" type="search" value="${escape(filters.q)}" maxlength="150" placeholder="Title, ISBN, or author"></label>
    <label>Status<select name="status"><option value="">All stages</option>${selectOptions(statuses, filters.status)}</select></label>
    <label>Imprint<select name="imprintId"><option value="">All imprints</option>${selectOptions(choices.imprints, filters.imprintId)}</select></label>
    <button class="button primary" type="submit">Apply filters</button>
    <button class="button secondary" type="button" data-action="clear-catalog">Clear</button>
  </form>`;
  const rows = result.items.map(book =>
    `<tr><td><div class="book-cell"><span aria-hidden="true" class="tile tone-${book.id % 4}">${escape(book.title.charAt(0))}</span>
      <div>${bookLink(book.id, book.title)}<span class="subline">${escape(book.authorNames)}</span></div></div></td>
      <td>${escape(book.imprint)}<span class="subline">${escape(book.editor)}</span></td>
      <td>${pill(book.status)}</td><td class="date">${dateLabel(book.releaseDate)}</td>
      <td class="number">${dollars.format(book.listPrice)}</td></tr>`
  );
  const current = result.total ? (result.page - 1) * result.size + 1 : 0;
  const shown = result.total ? `${current}–${current + rows.length - 1} of ${result.total} titles` : '0 titles';
  const resultsHtml = rows.length
    ? table(['Title / Author', 'Imprint / Editor', 'Status', 'Release date', 'List price'], rows, 'Catalog titles', [4])
    : '<p class="empty">No titles match these filters.</p>';
  return heading('Catalog', 'Search titles and manage credits, editorial status, and release plans.')
    + `<section class="surface" aria-label="Catalog search">${filtersHtml}${resultsHtml}
      <div class="pagination"><span>${shown}</span><div class="pager-buttons">
        <button class="button secondary" type="button" data-action="previous"${result.page === 1 ? ' disabled' : ''}>Previous</button>
        <button class="button secondary" type="button" data-action="next"${result.page * result.size >= result.total ? ' disabled' : ''}>Next</button>
      </div></div></section>`;
}

async function authorsView() {
  const query = directoryQuery;
  const authors = await api('/authors?' + queryString({q: query}));
  const rows = authors.map(person =>
    `<tr><td><strong>${escape(person.name)}</strong><span class="subline">${escape(person.email)}</span></td>
      <td>${escape(person.homeCity)}</td><td class="number">${integer.format(person.titleCount)}</td></tr>`
  );
  const results = rows.length ? table(['Author / Email', 'Home city', 'Titles'], rows, 'Author directory', [2])
    : '<p class="empty">No authors match this search.</p>';
  return heading('Authors', 'Browse contributors and see how many titles credit each author.',
    '<button class="button secondary" type="button" data-action="new-author">+ New author</button>')
    + `<section class="surface" aria-label="Author search"><form id="author-filters" class="filters">
      <label class="search">Search authors<input type="search" name="q" placeholder="Name or city" value="${escape(query)}" maxlength="150"></label>
      <button class="button primary" type="submit">Search</button>
      <button class="button secondary" type="button" data-action="clear-authors">Clear</button>
    </form>${results}</section>`;
}

async function releasesView() {
  const filters = {...schedule};
  const releases = await api('/releases?' + queryString(filters));
  const rows = releases.map(release =>
    `<tr><td>${bookLink(release.bookId, release.title)}<span class="subline">${escape(release.imprint)} · ${escape(formats[release.format])}</span></td>
      <td class="date">${dateLabel(release.proofDue)}</td><td class="date">${dateLabel(release.releaseDate)}</td>
      <td>${pill(release.status)}</td><td class="number">${integer.format(release.printRun)}</td></tr>`
  );
  const results = rows.length ? table(['Title', 'Proof due', 'Release date', 'Status', 'Print run'], rows, 'Release schedule', [4])
    : '<p class="empty">No plans fall in this date range.</p>';
  return heading('Release schedule', 'Review proof deadlines, release dates, and planned print runs.')
    + `<section class="surface" aria-label="Schedule search"><form id="release-filters" class="filters">
      <label>Release from<input type="date" name="from" value="${escape(filters.from)}"></label>
      <label>Release through<input type="date" name="to" value="${escape(filters.to)}"></label>
      <button class="button primary" type="submit">Apply dates</button>
      <button class="button secondary" type="button" data-action="clear-releases">Clear</button>
    </form>${results}</section>`;
}

async function render(focusContent = false) {
  const requestedView = location.hash.slice(1);
  view = Object.hasOwn(labels, requestedView) ? requestedView : 'overview';
  const activeRender = ++renderNumber;
  document.querySelector('#current-view').textContent = labels[view];
  for (const link of document.querySelectorAll('[data-view]')) {
    if (link.dataset.view === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  content.setAttribute('aria-busy', 'true');
  content.innerHTML = '<p class="loading" role="status">Loading workspace…</p>';
  try {
    const html = await ({overview, catalog: catalogView, authors: authorsView, releases: releasesView})[view]();
    if (activeRender === renderNumber) content.innerHTML = html;
  } catch (error) {
    if (activeRender === renderNumber) {
      content.innerHTML = heading(labels[view], 'The workspace could not be loaded.')
        + `<div class="error-block" role="alert"><p>${escape(error.message)}</p><button class="button secondary" type="button" data-action="retry">Retry</button></div>`;
    }
  } finally {
    if (activeRender === renderNumber) {
      content.removeAttribute('aria-busy');
      if (focusContent) content.focus();
    }
  }
}

function openCatalog(filters) {
  Object.assign(catalog, {q: '', status: '', imprintId: '', page: 1}, filters);
  if (view === 'catalog') render(true);
  else location.hash = 'catalog';
}

function formError(id, message = '') {
  const target = document.querySelector('#' + id);
  target.textContent = message;
  target.hidden = !message;
  if (message) target.scrollIntoView({block: 'nearest'});
}

function togglePlan() {
  const active = bookForm.elements.hasPlan.checked;
  const fields = document.querySelector('#plan-fields');
  fields.hidden = !active;
  for (const input of fields.querySelectorAll('input, select')) input.disabled = !active;
}

function redrawCredits() {
  const choices = authorChoices.filter(author => !creditIds.includes(author.id));
  const picker = document.querySelector('#author-picker');
  picker.innerHTML = '<option value="">Select an author</option>' + selectOptions(choices);
  document.querySelector('#add-credit').disabled = !choices.length || creditIds.length >= 12;
  document.querySelector('#credit-list').innerHTML = creditIds.map((id, index) => {
    const name = escape(authorChoices.find(author => author.id === id)?.name || 'Author ' + id);
    return `<li><span aria-hidden="true">${index + 1}.</span><span class="credit-name">${name}</span>
      <button class="button secondary" type="button" data-action="move-credit" data-index="${index}" aria-label="Move ${name} up"${index === 0 ? ' disabled' : ''}>↑</button>
      <button class="button secondary" type="button" data-action="remove-credit" data-index="${index}" aria-label="Remove ${name}">Remove</button></li>`;
  }).join('');
}

async function openBook(id) {
  if (bookOpening || bookDialog.open) return;
  bookOpening = true;
  try {
    const [choices, detail] = await Promise.all([api('/lookups'), id ? api('/books/' + id) : null]);
    editingBook = detail?.book ?? null;
    authorChoices = choices.authors;
    creditIds = detail ? [...detail.authorIds] : [];
    bookForm.reset();
    const fields = bookForm.elements;
    fields.imprintId.innerHTML = '<option value="">Select an imprint</option>' + selectOptions(choices.imprints, editingBook?.imprintId);
    fields.editorId.innerHTML = '<option value="">Select an editor</option>' + selectOptions(choices.editors, editingBook?.editorId);
    fields.status.value = editingBook?.status ?? 'DRAFT';
    for (const name of ['title', 'isbn13', 'genre', 'listPrice']) fields[name].value = editingBook?.[name] ?? '';
    fields.hasPlan.checked = Boolean(detail?.plan);
    if (detail?.plan) {
      for (const name of ['proofDue', 'releaseDate', 'printRun', 'format']) fields[name].value = detail.plan[name];
    }
    togglePlan();
    redrawCredits();
    formError('book-error');
    document.querySelector('#book-dialog-title').textContent = editingBook ? 'Edit title' : 'New title';
    document.querySelector('#delete-book').hidden = !editingBook;
    bookDialog.showModal();
    bookForm.querySelector('.dialog-body').scrollTop = 0;
    fields.title.focus();
  } catch (error) {
    showToast(error.message, true);
  } finally {
    bookOpening = false;
  }
}

async function submitMutation(form, errorId, operation) {
  const submit = form.querySelector('button[type="submit"]');
  if (submit.disabled) return;
  formError(errorId);
  submit.disabled = true;
  form.dataset.pending = 'true';
  try {
    await operation();
  } catch (error) {
    formError(errorId, error.message);
  } finally {
    submit.disabled = false;
    delete form.dataset.pending;
  }
}

bookForm.addEventListener('submit', event => {
  event.preventDefault();
  const fields = bookForm.elements;
  if (!creditIds.length) {
    formError('book-error', 'Add at least one author credit.');
    return;
  }
  if (fields.hasPlan.checked && fields.proofDue.value > fields.releaseDate.value) {
    formError('book-error', 'Proofs must be due on or before the release date.');
    return;
  }
  const plan = fields.hasPlan.checked ? {
    proofDue: fields.proofDue.value, releaseDate: fields.releaseDate.value,
    printRun: Number(fields.printRun.value), format: fields.format.value
  } : null;
  const input = {
    title: fields.title.value.trim(), isbn13: fields.isbn13.value, genre: fields.genre.value.trim(),
    imprintId: Number(fields.imprintId.value), editorId: Number(fields.editorId.value),
    status: fields.status.value, listPrice: fields.listPrice.value, authorIds: [...creditIds], plan
  };
  submitMutation(bookForm, 'book-error', async () => {
    await api(editingBook ? '/books/' + editingBook.id : '/books', editingBook ? 'PUT' : 'POST', input);
    bookDialog.close();
    catalog.page = 1;
    showToast(editingBook ? 'Title updated.' : 'Title added.');
    await render();
  });
});

authorForm.addEventListener('submit', event => {
  event.preventDefault();
  const input = Object.fromEntries(new FormData(authorForm));
  submitMutation(authorForm, 'author-error', async () => {
    await api('/authors', 'POST', input);
    authorDialog.close();
    directoryQuery = '';
    showToast('Author added to the directory.');
    await render();
  });
});

deleteForm.addEventListener('submit', event => {
  event.preventDefault();
  submitMutation(deleteForm, 'delete-error', async () => {
    await api('/books/' + editingBook.id, 'DELETE');
    deleteDialog.close();
    bookDialog.close();
    catalog.page = 1;
    showToast('Title deleted.');
    await render();
  });
});

bookForm.elements.hasPlan.addEventListener('change', togglePlan);
document.querySelector('#add-credit').addEventListener('click', () => {
  const id = Number(document.querySelector('#author-picker').value);
  if (id && !creditIds.includes(id) && creditIds.length < 12) {
    creditIds.push(id);
    redrawCredits();
    document.querySelector('#author-picker').focus();
  }
});
document.querySelector('#delete-book').addEventListener('click', () => {
  if (bookForm.dataset.pending) return;
  document.querySelector('#delete-description').textContent =
    `Remove “${editingBook.title}” and its author credits and release plan?`;
  formError('delete-error');
  deleteDialog.showModal();
  deleteDialog.querySelector('[data-dismiss]').closest('form').querySelector('.actions-right [data-dismiss]').focus();
});
for (const dialog of [bookDialog, authorDialog, deleteDialog]) {
  dialog.addEventListener('cancel', event => {
    if (dialog.querySelector('form').dataset.pending) event.preventDefault();
  });
}

content.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const fields = Object.fromEntries(new FormData(form));
  if (form.id === 'catalog-filters') Object.assign(catalog, fields, {page: 1});
  else if (form.id === 'author-filters') directoryQuery = fields.q;
  else if (form.id === 'release-filters') {
    if (fields.from && fields.to && fields.from > fields.to) {
      showToast('The start date must be on or before the end date.', true);
      return;
    }
    Object.assign(schedule, fields);
  }
  render(true);
});

document.addEventListener('click', event => {
  const dismiss = event.target.closest('button[data-dismiss]');
  if (dismiss) {
    const dialog = document.querySelector('#' + dismiss.dataset.dismiss);
    if (!dialog.querySelector('form').dataset.pending) dialog.close();
    return;
  }
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const {action, id, status, index} = button.dataset;
  switch (action) {
    case 'new-book': return openBook();
    case 'edit-book': return openBook(Number(id));
    case 'filter-status': return openCatalog({status});
    case 'filter-imprint': return openCatalog({imprintId: id});
    case 'clear-catalog': return openCatalog({});
    case 'previous': catalog.page--; return render(true);
    case 'next': catalog.page++; return render(true);
    case 'retry': return render(true);
    case 'clear-authors': directoryQuery = ''; return render(true);
    case 'clear-releases': Object.assign(schedule, {from: '', to: ''}); return render(true);
    case 'new-author':
      authorForm.reset();
      formError('author-error');
      authorDialog.showModal();
      authorForm.elements.name.focus();
      return;
    case 'move-credit': {
      const position = Number(index);
      if (position > 0) {
        [creditIds[position - 1], creditIds[position]] = [creditIds[position], creditIds[position - 1]];
        redrawCredits();
        document.querySelector('#author-picker').focus();
      }
      return;
    }
    case 'remove-credit':
      creditIds.splice(Number(index), 1);
      redrawCredits();
      document.querySelector('#author-picker').focus();
      return;
  }
});

window.addEventListener('hashchange', () => render(true));
render();
