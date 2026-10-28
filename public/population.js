'use strict';

const populationStore = {
  key: '',
  rows: [],
  meta: {},
  page: 1,
  loading: false,
  error: '',
  request: 0,
  busy: false,
};
const populationKey = (id) =>
  `${id}:${state.token || 'public'}:${populationStore.page}`;

function populationSourceLink(source = {}) {
  const title = escapeHtml(source.title || 'Source');
  try {
    const url = new URL(source.url);
    if (['http:', 'https:'].includes(url.protocol))
      return `<a class="text-link" href="${escapeHtml(url.href)}" target="_blank" rel="noopener noreferrer">${title} ${icon('arrow')}</a>`;
  } catch {
    /* Bibliographic sources can have no URL. */
  }
  return title;
}

function populationPanel(id) {
  const store = populationStore;
  const current = store.key === populationKey(id);
  const rows = current ? store.rows : [];
  const manage = canEditVillage();
  const counts = new Map();
  rows.forEach((row) =>
    counts.set(row.referenceYear, (counts.get(row.referenceYear) || 0) + 1),
  );
  return `<section class="panel" style="margin-top:22px"><div class="panel-head"><div><h2 class="panel-title">Population history</h2><p class="panel-sub">${manage ? 'Drafts require review. Editing an approved record returns it to draft.' : 'Only reviewed records are shown.'} Different sources for the same year remain separate.</p></div>${manage ? '<button class="button" id="add-population">Add population record</button>' : ''}</div>${!current || store.loading ? empty('book', 'Loading population records…', 'Retrieving sourced population history.') : store.error ? `<div class="detail-field" role="alert">${escapeHtml(store.error)} <button class="button button-outline" id="retry-population">Try again</button></div>` : !rows.length ? empty('book', manage ? 'No population records yet' : 'No reviewed population records yet', 'Every population figure needs a reference year and a source.') : `<div class="table-wrap"><table><thead><tr><th>Year</th><th>Population</th><th>Source</th><th>Status / notes</th>${manage ? '<th>Actions</th>' : ''}</tr></thead><tbody>${rows.map((row) => `<tr><td>${row.referenceYear}${counts.get(row.referenceYear) > 1 ? '<small>Multiple sources</small>' : ''}</td><td>${Number(row.population).toLocaleString('en')}</td><td>${populationSourceLink(row.source)}<small>${escapeHtml(row.source?.publisher || '')}</small></td><td>${pill(row.status === 'VERIFIED' ? 'Reviewed' : 'Draft', row.status === 'VERIFIED')}<small>${escapeHtml(row.notes || '')}</small></td>${manage ? `<td><div class="village-actions"><button class="text-link" data-pop-edit="${row.id}">Edit</button>${['ADMIN', 'REVIEWER'].includes(state.user.role) && row.status === 'DRAFT' ? `<button class="text-link" data-pop-verify="${row.id}">Review & approve</button>` : ''}${state.user.role === 'ADMIN' ? `<button class="text-link" data-pop-remove="${row.id}">Remove</button>` : ''}</div></td>` : ''}</tr>`).join('')}</tbody></table></div>`}${current && store.meta.totalPages > 1 ? `<div class="pagination"><button class="button button-outline" data-pop-page="${store.page - 1}" ${store.page <= 1 ? 'disabled' : ''}>Previous</button><span>Page ${store.page} of ${store.meta.totalPages}</span><button class="button button-outline" data-pop-page="${store.page + 1}" ${store.page >= store.meta.totalPages ? 'disabled' : ''}>Next</button></div>` : ''}</section>`;
}

function ensurePopulationRoute() {
  const match = /^village-([1-9]\d*)$/.exec(state.page);
  if (
    !match ||
    !villageStore.detail ||
    villageStore.detail.id !== Number(match[1])
  )
    return;
  const id = Number(match[1]);
  if (populationStore.key !== populationKey(id)) void loadPopulation(id);
}

async function loadPopulation(id) {
  const store = populationStore;
  const request = ++store.request;
  const key = populationKey(id);
  store.key = key;
  store.loading = true;
  store.rows = [];
  store.error = '';
  try {
    const result = await api(
      `/villages/${id}/population${canEditVillage() ? '/manage' : ''}?page=${store.page}&limit=20`,
      { signal: AbortSignal.timeout(10000) },
    );
    if (request !== store.request || key !== populationKey(id)) return;
    store.rows = result.data;
    store.meta = result.meta;
  } catch (error) {
    if (request === store.request) store.error = error.message;
  } finally {
    if (request === store.request) {
      store.loading = false;
      if (state.page === `village-${id}`) render();
    }
  }
}

function populationDialog(title, content) {
  document.querySelector('#population-dialog')?.remove();
  const dialog = document.createElement('dialog');
  dialog.id = 'population-dialog';
  dialog.className = 'population-dialog';
  const controls = content.includes('id="population-form-error"')
    ? ''
    : '<p id="population-form-error" role="alert"></p><button class="button button-outline" type="button" id="close-population">Cancel</button>';
  dialog.innerHTML = `<form id="population-entry-form" class="dialog-content"><h2>${title}</h2>${content}${controls}</form>`;
  dialog.querySelector('form').onsubmit = (event) => event.preventDefault();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

async function openPopulationForm(record = null) {
  const id = villageStore.detail?.id;
  if (!canEditVillage() || !id) return;
  const token = state.token;
  const dialog = populationDialog(
    record ? 'Edit population record' : 'Add population record',
    '<p>Loading sources…</p>',
  );
  try {
    const sources = [];
    let page = 1;
    let totalPages;
    do {
      const result = await api(`/sources?limit=100&page=${page}`, {
        signal: AbortSignal.timeout(10000),
      });
      sources.push(...result.data);
      totalPages = result.meta.totalPages;
      page++;
    } while (page <= totalPages && page <= 100);
    if (!dialog.open || token !== state.token) return;
    dialog.querySelector('form').innerHTML =
      `<h2>${record ? 'Edit' : 'Add'} population record</h2><p>Saved as a draft until reviewed. Use a source that supports this exact year and figure.</p><label>Reference year<input name="referenceYear" type="number" min="1" max="${new Date().getFullYear()}" required value="${record?.referenceYear || ''}"></label><label>Population<input name="population" type="number" min="0" max="2147483647" required value="${record?.population ?? ''}"></label><label for="population-source-choice">Source</label><select id="population-source-choice" name="sourceId" required><option value="">Choose a source</option>${sources.map((source) => `<option value="${source.id}" ${record?.sourceId === source.id ? 'selected' : ''}>#${source.id} ${escapeHtml(source.title)}</option>`).join('')}</select><button type="button" class="text-link" id="new-population-source">Create a source first</button><label for="population-notes">Notes</label><textarea id="population-notes" name="notes" maxlength="2000">${escapeHtml(record?.notes || '')}</textarea><p id="population-form-error" role="alert"></p><div class="village-actions"><button type="button" class="button button-outline" id="close-population">Cancel</button><button type="submit" class="button">Save draft</button></div>`;
    dialog.querySelector('form').onsubmit = async (event) => {
      event.preventDefault();
      const fields = new FormData(event.target);
      await savePopulationForm(dialog, async () => {
        await api(
          `/villages/${id}/population${record ? `/${record.id}` : ''}`,
          {
            method: record ? 'PUT' : 'POST',
            body: JSON.stringify({
              sourceId: Number(fields.get('sourceId')),
              population: Number(fields.get('population')),
              referenceYear: Number(fields.get('referenceYear')),
              notes: String(fields.get('notes')).trim() || null,
              ...(record ? { version: record.version } : {}),
            }),
          },
        );
        await loadPopulation(id);
        toast(
          'Population draft saved. Review is required before public display.',
        );
      });
    };
  } catch (error) {
    dialog.querySelector('#population-form-error').textContent = error.message;
  }
}

async function savePopulationForm(dialog, action) {
  if (populationStore.busy || !state.user) return;
  populationStore.busy = true;
  const button = dialog.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    await action();
    dialog.close();
  } catch (error) {
    dialog.querySelector('#population-form-error').textContent = error.message;
  } finally {
    populationStore.busy = false;
    button.disabled = false;
  }
}

function openPopulationSource() {
  const dialog = populationDialog(
    'Create a source',
    `<p>Provide a URL or a bibliographic reference. Creating a source does not verify its claims.</p><label>Title<input name="title" maxlength="300" required></label><label>Publisher<input name="publisher" maxlength="200"></label><label>URL<input name="url" type="url" maxlength="2000"></label><label>Publication year<input name="publicationYear" type="number" min="1" max="${new Date().getFullYear()}"></label><label for="population-reference">Bibliographic reference</label><textarea id="population-reference" name="referenceText" maxlength="3000"></textarea><p id="population-form-error" role="alert"></p><div class="village-actions"><button type="button" class="button button-outline" id="close-population">Cancel</button><button type="submit" class="button">Save source</button></div>`,
  );
  dialog.querySelector('form').onsubmit = async (event) => {
    event.preventDefault();
    const fields = new FormData(event.target);
    const payload = { title: String(fields.get('title')).trim() };
    for (const key of ['publisher', 'url', 'referenceText'])
      if (String(fields.get(key)).trim())
        payload[key] = String(fields.get(key)).trim();
    if (fields.get('publicationYear'))
      payload.publicationYear = Number(fields.get('publicationYear'));
    await savePopulationForm(dialog, async () => {
      await api('/sources', { method: 'POST', body: JSON.stringify(payload) });
      toast('Source saved. Reopen the record form to choose it.');
    });
  };
}

document.addEventListener('click', (event) => {
  const target = event.target.closest(
    '#add-population, #retry-population, #close-population, #new-population-source, [data-pop-page], [data-pop-edit], [data-pop-verify], [data-pop-remove]',
  );
  if (!target) return;
  const id = villageStore.detail?.id;
  if (target.id === 'close-population')
    return document.querySelector('#population-dialog')?.close();
  if (target.id === 'retry-population') return void loadPopulation(id);
  if (target.dataset.popPage) {
    populationStore.page = Number(target.dataset.popPage);
    return void loadPopulation(id);
  }
  if (!canEditVillage()) return;
  if (target.id === 'add-population') return void openPopulationForm();
  if (target.id === 'new-population-source') return openPopulationSource();
  const record = populationStore.rows.find(
    (row) =>
      row.id ===
      Number(
        target.dataset.popEdit ||
          target.dataset.popVerify ||
          target.dataset.popRemove,
      ),
  );
  if (!record) return;
  if (target.dataset.popEdit) return void openPopulationForm(record);
  const remove = !!target.dataset.popRemove;
  const dialog = populationDialog(
    remove ? 'Remove population record?' : 'Review population record',
    `<p>${remove ? 'The record will be hidden and retained in the database.' : 'Check the original source before approving.'}</p><p>Year: ${record.referenceYear} · Population: ${record.population}</p><p>Source: ${populationSourceLink(record.source)}</p><p>${escapeHtml(record.source?.url || record.source?.referenceText || '')}</p><p id="population-form-error" role="alert"></p><div class="village-actions"><button type="button" class="button button-outline" id="close-population">Cancel</button><button type="submit" class="button">${remove ? 'Confirm removal' : 'Approve record'}</button></div>`,
  );
  dialog.querySelector('form').onsubmit = async (event) => {
    event.preventDefault();
    await savePopulationForm(dialog, async () => {
      await api(
        `/villages/${id}/population/${record.id}${remove ? '' : '/verify'}`,
        {
          method: remove ? 'DELETE' : 'POST',
          body: JSON.stringify({ version: record.version }),
        },
      );
      await loadPopulation(id);
      toast(
        remove
          ? 'Population record removed.'
          : 'Population record reviewed and published.',
      );
    });
  };
});

