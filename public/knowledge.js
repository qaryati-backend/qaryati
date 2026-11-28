'use strict';
const knowledgeKinds = {
  history: { label: 'Historical events', add: 'Add historical event' },
  landmarks: {
    label: 'Landmarks',
    add: 'Add landmark',
    categories: [
      'RELIGIOUS',
      'ARCHAEOLOGICAL',
      'HISTORIC_BUILDING',
      'NATURAL',
      'OTHER',
    ],
  },
  heritage: {
    label: 'Heritage & traditions',
    add: 'Add heritage item',
    categories: [
      'CRAFT',
      'FOOD',
      'TRADITION',
      'AGRICULTURAL_PRACTICE',
      'OTHER',
    ],
  },
};
knowledgeKinds.economy = {
  label: 'Agriculture & economy',
  add: 'Add economic activity',
  categories: [
    'CROP',
    'LIVESTOCK',
    'CRAFT',
    'INDUSTRY',
    'TRADE',
    'SERVICE',
    'OTHER',
  ],
};
knowledgeKinds.facilities = {
  label: 'Facilities',
  add: 'Add facility',
  categories: [
    'SCHOOL',
    'CLINIC',
    'LIBRARY',
    'COMMUNITY_CENTER',
    'PARK',
    'SPORTS',
    'OTHER',
  ],
};
const knowledgeStore = {
  key: '',
  request: 0,
  loading: false,
  records: {},
  errors: {},
  meta: {},
  pages: Object.fromEntries(
    Object.keys(knowledgeKinds).map((kind) => [kind, 1]),
  ),
};
const knowledgeKey = (id) =>
  JSON.stringify([id, state.token, Object.values(knowledgeStore.pages)]);
const knowledgeYear = (row) =>
  row.datePrecision === 'YEAR'
    ? row.year < 0
      ? Math.abs(row.year) + ' BCE'
      : row.year + ' CE'
    : 'Exact year not documented';
const knowledgeEmptyTitles = {
  history: 'No documented historical events published yet',
  landmarks: 'No documented landmarks published yet',
  heritage: 'No documented heritage or traditions published yet',
  economy: 'No documented agriculture or economy records published yet',
  facilities: 'No documented facilities published yet',
};
function knowledgePanels(id) {
  const current = knowledgeStore.key === knowledgeKey(id),
    manage = canEditVillage();
  return Object.entries(knowledgeKinds)
    .map(([kind, config]) => {
      const rows = current ? knowledgeStore.records[kind] || [] : [],
        meta = knowledgeStore.meta[kind] || {},
        page = knowledgeStore.pages[kind];
      const content =
        !current || knowledgeStore.loading
          ? empty(
              'book',
              'Loading records…',
              'Retrieving sourced village knowledge.',
            )
          : knowledgeStore.errors[kind]
            ? '<p class="detail-field" role="alert">' +
              escapeHtml(knowledgeStore.errors[kind]) +
              '</p>'
            : !rows.length
              ? empty(
                  'book',
                  knowledgeEmptyTitles[kind] ||
                    (manage ? 'No records yet' : 'No reviewed records yet'),
                  'This directory has no reviewed entries for this village in this collection.',
                )
              : rows
                  .map(
                    (row) =>
                      `<article class="knowledge-card"><div class="knowledge-card-heading"><h3>${escapeHtml(row.title)}</h3>${pill(row.status === 'VERIFIED' ? 'Reviewed' : 'Draft', row.status === 'VERIFIED')}</div><p class="panel-sub">${kind === 'history' ? knowledgeYear(row) : escapeHtml(row.category.toLowerCase().replaceAll('_', ' '))}${row.latitude != null ? ' · Coordinates: ' + row.latitude + ', ' + row.longitude : ''}</p><p class="preserve-lines knowledge-description" dir="auto">${escapeHtml(row.description)}</p><p>Source: ${populationSourceLink(row.source)}</p>${row.source?.referenceText ? '<p class="panel-sub">' + escapeHtml(row.source.referenceText) + '</p>' : ''}${manage ? `<div class="village-actions"><button class="text-link" data-knowledge-edit="${row.id}" data-kind="${kind}">Edit</button>${['ADMIN', 'REVIEWER'].includes(state.user.role) && row.status === 'DRAFT' ? `<button class="text-link" data-knowledge-verify="${row.id}" data-kind="${kind}">Review & approve</button>` : ''}${state.user.role === 'ADMIN' ? `<button class="text-link" data-knowledge-remove="${row.id}" data-kind="${kind}">Remove</button>` : ''}</div>` : ''}</article>`,
                  )
                  .join('');
      return `<section class="panel knowledge-panel" data-knowledge-section="${kind}"><div class="panel-head"><div><h2 class="panel-title">${config.label}</h2><p class="panel-sub">${manage ? 'Drafts require approval. Editing resets review.' : 'Reviewed, sourced records.'}</p></div><div class="village-actions"><button class="text-link" data-knowledge-reload="${kind}">Reload</button>${manage ? `<button class="button" data-knowledge-add="${kind}">${config.add}</button>` : ''}</div></div>${content}${current && meta.totalPages > 1 ? `<div class="pagination"><button class="button button-outline" data-knowledge-page="${page - 1}" data-kind="${kind}" ${page <= 1 ? 'disabled' : ''}>Previous</button><span>Page ${page} of ${meta.totalPages}</span><button class="button button-outline" data-knowledge-page="${page + 1}" data-kind="${kind}" ${page >= meta.totalPages ? 'disabled' : ''}>Next</button></div>` : ''}</section>`;
    })
    .join('');
}
function ensureKnowledgeRoute() {
  const match = /^village-([1-9]\d*)$/.exec(state.page);
  if (
    match &&
    villageStore.detail?.id === Number(match[1]) &&
    knowledgeStore.key !== knowledgeKey(Number(match[1]))
  )
    void loadKnowledge(Number(match[1]));
}
async function loadKnowledge(id, onlyKind = null) {
  // A scoped refresh must not discard another collection's pending full load.
  if (
    onlyKind &&
    (knowledgeStore.loading || knowledgeStore.key !== knowledgeKey(id))
  )
    onlyKind = null;
  const store = knowledgeStore,
    request = ++store.request,
    key = knowledgeKey(id);
  store.key = key;
  store.loading = true;
  if (!onlyKind) {
    store.records = {};
    store.errors = {};
  }
  const kinds = onlyKind ? [onlyKind] : Object.keys(knowledgeKinds);
  const results = await Promise.allSettled(
    kinds.map((kind) =>
      api(
        `/villages/${id}/knowledge/${kind}${canEditVillage() ? '/manage' : ''}?page=${store.pages[kind]}&limit=10`,
        { signal: AbortSignal.timeout(10000) },
      ),
    ),
  );
  if (request !== store.request || key !== knowledgeKey(id)) return;
  kinds.forEach((kind, index) => {
    const result = results[index];
    if (result.status === 'fulfilled') {
      delete store.errors[kind];
      store.records[kind] = result.value.data;
      store.meta[kind] = result.value.meta;
    } else
      store.errors[kind] = result.reason.message || 'Could not load records.';
  });
  store.loading = false;
  if (state.page === `village-${id}`) render();
}
async function openKnowledgeForm(kind, record = null) {
  if (!canEditVillage()) return;
  const id = villageStore.detail.id,
    token = state.token;
  const dialog = populationDialog(
    record
      ? 'Edit ' + knowledgeKinds[kind].label.toLowerCase()
      : knowledgeKinds[kind].add,
    '<p>Loading sources…</p>',
  );
  try {
    const sources = [];
    let page = 1,
      totalPages;
    do {
      const result = await api(`/sources?limit=100&page=${page}`, {
        signal: AbortSignal.timeout(10000),
      });
      sources.push(...result.data);
      totalPages = result.meta.totalPages;
      page++;
    } while (page <= totalPages && page <= 100);
    if (!dialog.open || token !== state.token) return;
    const text = (name, label, value = '', max = 250) =>
      `<label for="knowledge-${name}">${label}</label><input id="knowledge-${name}" name="${name}" maxlength="${max}" required value="${escapeHtml(value)}">`;
    const special =
      kind === 'history'
        ? `<label for="knowledge-precision">Date precision</label><select id="knowledge-precision" name="datePrecision"><option value="UNKNOWN" ${record?.datePrecision !== 'YEAR' ? 'selected' : ''}>Unknown date</option><option value="YEAR" ${record?.datePrecision === 'YEAR' ? 'selected' : ''}>Known year</option></select><label for="knowledge-year">Year (negative for BCE; no year zero)</label><input id="knowledge-year" name="year" type="number" min="-2147483647" max="${new Date().getFullYear()}" value="${record?.year ?? ''}"><p class="panel-sub">Leave year empty when the date is unknown.</p>`
        : `<label for="knowledge-category">Category</label><select id="knowledge-category" name="category" required><option value="">Choose a category</option>${knowledgeKinds[kind].categories.map((category) => `<option value="${category}" ${record?.category === category ? 'selected' : ''}>${category.toLowerCase().replaceAll('_', ' ')}</option>`).join('')}</select>${['landmarks', 'facilities'].includes(kind) ? `<label for="knowledge-latitude">Latitude (optional)</label><input id="knowledge-latitude" name="latitude" type="number" step="any" min="-90" max="90" value="${record?.latitude ?? ''}"><label for="knowledge-longitude">Longitude (optional)</label><input id="knowledge-longitude" name="longitude" type="number" step="any" min="-180" max="180" value="${record?.longitude ?? ''}">` : ''}`;
    dialog.querySelector('form').innerHTML =
      `<h2>${record ? 'Edit record' : knowledgeKinds[kind].add}</h2><p>Saved as a draft. Cite the source that supports this account.</p>${text('title', 'Title', record?.title || '')}<label for="knowledge-description">Description</label><textarea id="knowledge-description" name="description" maxlength="12000" required>${escapeHtml(record?.description || '')}</textarea>${special}<label for="knowledge-source">Source</label><select id="knowledge-source" name="sourceId" required><option value="">Choose a source</option>${sources.map((source) => `<option value="${source.id}" ${record?.sourceId === source.id ? 'selected' : ''}>#${source.id} ${escapeHtml(source.title)}</option>`).join('')}</select><button type="button" class="text-link" data-knowledge-source>Create a source first</button><p id="population-form-error" role="alert"></p><div class="village-actions"><button type="button" class="button button-outline" id="close-population">Cancel</button><button class="button" type="submit">Save draft</button></div>`;
    dialog.querySelector('form').onsubmit = async (event) => {
      event.preventDefault();
      const fields = new FormData(event.target);
      const payload = {
        title: String(fields.get('title')).trim(),
        description: String(fields.get('description')).trim(),
        sourceId: Number(fields.get('sourceId')),
        ...(record ? { version: record.version } : {}),
      };
      if (kind === 'history') {
        payload.datePrecision = fields.get('datePrecision');
        payload.year =
          fields.get('year') === '' ? null : Number(fields.get('year'));
      } else {
        payload.category = fields.get('category');
        if (['landmarks', 'facilities'].includes(kind))
          for (const field of ['latitude', 'longitude'])
            payload[field] =
              fields.get(field) === '' ? null : Number(fields.get(field));
      }
      await savePopulationForm(dialog, async () => {
        await api(
          `/villages/${id}/knowledge/${kind}${record ? '/' + record.id : ''}`,
          { method: record ? 'PUT' : 'POST', body: JSON.stringify(payload) },
        );
        await loadKnowledge(id, kind);
        toast(
          'Knowledge draft saved. Review is required before public display.',
        );
      });
    };
  } catch (error) {
    dialog.querySelector('#population-form-error').textContent = error.message;
  }
}
document.addEventListener('click', (event) => {
  const target = event.target.closest(
    '[data-knowledge-add],[data-knowledge-reload],[data-knowledge-page],[data-knowledge-source],[data-knowledge-edit],[data-knowledge-verify],[data-knowledge-remove]',
  );
  if (!target) return;
  const id = villageStore.detail?.id;
  if (target.dataset.knowledgeReload)
    return void loadKnowledge(id, target.dataset.knowledgeReload);
  if (target.dataset.knowledgePage) {
    knowledgeStore.pages[target.dataset.kind] = Number(
      target.dataset.knowledgePage,
    );
    return void loadKnowledge(id, target.dataset.kind);
  }
  if (!canEditVillage()) return;
  if (target.hasAttribute('data-knowledge-source'))
    return openPopulationSource();
  if (target.dataset.knowledgeAdd)
    return void openKnowledgeForm(target.dataset.knowledgeAdd);
  const kind = target.dataset.kind;
  const record = (knowledgeStore.records[kind] || []).find(
    (row) =>
      row.id ===
      Number(
        target.dataset.knowledgeEdit ||
          target.dataset.knowledgeVerify ||
          target.dataset.knowledgeRemove,
      ),
  );
  if (!record) return;
  if (target.dataset.knowledgeEdit) return void openKnowledgeForm(kind, record);
  const remove = !!target.dataset.knowledgeRemove;
  const dialog = populationDialog(
    remove ? 'Remove record?' : 'Review knowledge record',
    `<h3>${escapeHtml(record.title)}</h3><p class="preserve-lines knowledge-description">${escapeHtml(record.description)}</p><p>${kind === 'history' ? knowledgeYear(record) : escapeHtml(record.category)}${record.latitude != null ? ' · ' + record.latitude + ', ' + record.longitude : ''}</p><p>Source: ${populationSourceLink(record.source)}</p><p>${escapeHtml(record.source?.referenceText || '')}</p><p>${remove ? 'This record will be hidden and retained with its history.' : 'Check the original citation before approving this account.'}</p><p id="population-form-error" role="alert"></p><div class="village-actions"><button class="button button-outline" id="close-population" type="button">Cancel</button><button class="button" type="submit">${remove ? 'Confirm removal' : 'Approve record'}</button></div>`,
  );
  dialog.querySelector('form').onsubmit = async (event) => {
    event.preventDefault();
    await savePopulationForm(dialog, async () => {
      await api(
        `/villages/${id}/knowledge/${kind}/${record.id}${remove ? '' : '/verify'}`,
        {
          method: remove ? 'DELETE' : 'POST',
          body: JSON.stringify({ version: record.version }),
        },
      );
      await loadKnowledge(id, kind);
      toast(
        remove
          ? 'Record removed; its history is retained.'
          : 'Record reviewed and published.',
      );
    });
  };
});
