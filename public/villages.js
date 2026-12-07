'use strict';

const villageStore = {
  data: [],
  meta: { total: 0, totalPages: 0 },
  loading: false,
  loaded: false,
  error: '',
  q: '',
  governorateId: '',
  sort: 'nameEn',
  order: 'asc',
  page: 1,
  request: 0,
  options: [],
  optionsLoaded: false,
  optionsPromise: null,
  optionsError: '',
  detail: null,
  detailId: null,
  detailLoading: false,
  detailError: '',
  detailRequest: 0,
  nearby: null,
  elevation: null,
  editing: null,
  formRequest: 0,
  removing: null,
  saving: false,
  summary: null,
  summaryLoading: false,
  summaryError: false,
};
const canEditVillage = () =>
  state.user && ['ADMIN', 'EDITOR', 'REVIEWER'].includes(state.user.role);
const villageLabel = (record) => record.nameEn || record.nameAr;
const villageDate = (value) =>
  new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(
    new Date(value),
  );
const villageOptions = (selected = '') =>
  villageStore.options
    .map(
      (record) =>
        `<option value="${record.id}" ${String(record.id) === String(selected) ? 'selected' : ''}>${escapeHtml(record.nameEn || record.nameAr)}</option>`,
    )
    .join('');

async function loadVillageOptions() {
  if (villageStore.optionsPromise) return villageStore.optionsPromise;
  villageStore.optionsError = '';
  villageStore.optionsPromise = (async () => {
    const all = [];
    let page = 1;
    let totalPages = 1;
    do {
      const response = await api(
        `/governorates?limit=100&page=${page}&sort=nameEn`,
        { signal: AbortSignal.timeout(10000) },
      );
      all.push(...response.data);
      totalPages = response.meta.totalPages;
      page++;
    } while (page <= totalPages);
    villageStore.options = all;
    villageStore.optionsLoaded = true;
  })()
    .catch((error) => {
      villageStore.optionsLoaded = false;
      villageStore.optionsError = error.message;
      throw error;
    })
    .finally(() => {
      villageStore.optionsPromise = null;
    });
  return villageStore.optionsPromise;
}

function villageDirectory() {
  const list = villageStore;
  const action = canEditVillage()
    ? `<button class="button" id="add-village-button">${icon('plus')}Add village</button>`
    : `<button class="button button-outline" id="village-signin">Sign in to contribute</button>`;
  let content;
  if (list.loading)
    content = empty(
      'villages',
      'Loading villages…',
      'Bringing together village identities and their governorates.',
    );
  else if (list.error)
    content = empty(
      'info',
      'Could not load the directory',
      escapeHtml(list.error),
      '<button class="button button-outline" id="retry-villages">Try again</button>',
    );
  else if (!list.data.length)
    content = empty(
      'villages',
      list.q || list.governorateId
        ? 'No matching villages'
        : 'The first chapter starts here.',
      list.q || list.governorateId
        ? 'Try a different name or governorate.'
        : 'Add your first village and connect it to a governorate.',
      canEditVillage() && !list.q && !list.governorateId
        ? '<button class="button button-outline" id="empty-add-village">Add village</button>'
        : '',
      true,
    );
  else
    content = `<div class="table-wrap"><table><thead><tr><th>Village</th><th>Governorate</th><th>Other names</th><th>Last updated</th><th></th></tr></thead><tbody>${list.data.map((record) => `<tr><td><a class="village-name-link" href="#village-${record.id}">${escapeHtml(villageLabel(record))}</a>${record.nameEn ? `<small class="village-arabic" lang="ar" dir="rtl">${escapeHtml(record.nameAr)}</small>` : ''}</td><td>${escapeHtml(record.governorate ? villageLabel(record.governorate) : '—')}</td><td>${record.aliases.length ? record.aliases.map((alias) => escapeHtml(alias.name)).join(' · ') : '—'}</td><td>${villageDate(record.updatedAt)}</td><td><a class="text-link" href="#village-${record.id}">View ${icon('arrow')}</a></td></tr>`).join('')}</tbody></table></div>`;
  return (
    pageHeading(
      'PLACES & IDENTITY',
      'Village directory',
      'A living collection of village names, locations and administrative connections.',
      action,
    ) +
    (list.optionsError
      ? notice(
          'Governorate choices could not be loaded. Use Try again or reopen Add village to reconnect.',
        )
      : '') +
    `<section class="panel" aria-busy="${list.loading}"><div class="panel-head"><div><h2 class="panel-title">All villages</h2><p class="panel-sub">${list.loaded && !list.error ? `${list.meta.total} ${list.meta.total === 1 ? 'village' : 'villages'}${list.q || list.governorateId ? ' matching your filters' : ' in your workspace'}` : 'Real records from your knowledge workspace.'}</p></div>${pill(list.error ? 'Unavailable' : 'Connected', !list.error)}</div><form class="toolbar" id="village-search"><div class="search-box">${icon('search')}<input name="q" type="search" aria-label="Search villages" placeholder="Search Arabic or English names…" maxlength="100" value="${escapeHtml(list.q)}" /></div><select name="governorateId" aria-label="Filter villages by governorate"><option value="">All governorates</option>${villageOptions(list.governorateId)}</select><select name="sort" aria-label="Sort villages">${[
      ['nameEn', 'English name'],
      ['nameAr', 'Arabic name'],
      ['updatedAt', 'Last updated'],
    ]
      .map(
        ([value, label]) =>
          `<option value="${value}" ${list.sort === value ? 'selected' : ''}>${label}</option>`,
      )
      .join(
        '',
      )}</select><select name="order" aria-label="Village sort direction"><option value="asc" ${list.order === 'asc' ? 'selected' : ''}>Ascending</option><option value="desc" ${list.order === 'desc' ? 'selected' : ''}>Descending</option></select><button class="button button-outline" type="submit">Search</button></form><div aria-live="polite">${content}</div>${list.meta.totalPages > 1 && !list.error ? `<div class="pagination"><button class="button button-outline" data-villages-page="${list.page - 1}" ${list.page <= 1 || list.loading ? 'disabled' : ''}>Previous</button><span>Page ${list.page} of ${list.meta.totalPages}</span><button class="button button-outline" data-villages-page="${list.page + 1}" ${list.page >= list.meta.totalPages || list.loading ? 'disabled' : ''}>Next</button></div>` : ''}</section>`
  );
}

async function loadVillages() {
  const list = villageStore;
  const request = ++list.request;
  list.loading = true;
  list.error = '';
  if (state.page === 'villages') $('#main').innerHTML = villageDirectory();
  try {
    // Lookup failure does not prevent listing records with their included governorates.
    if (!list.optionsLoaded) {
      try {
        await loadVillageOptions();
      } catch {
        /* visible lookup notice */
      }
    }
    const params = new URLSearchParams({
      q: list.q,
      page: String(list.page),
      limit: '20',
      sort: list.sort,
      order: list.order,
    });
    if (list.governorateId) params.set('governorateId', list.governorateId);
    const result = await api(`/villages?${params}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (request !== list.request) return;
    list.data = result.data;
    list.meta = result.meta;
    list.loaded = true;
  } catch (error) {
    if (request === list.request) {
      list.error =
        error.name === 'TimeoutError' || error instanceof TypeError
          ? 'Unable to reach the server. Please try again.'
          : error.message;
      list.loaded = true;
    }
  } finally {
    if (request === list.request) {
      list.loading = false;
      if (state.page === 'villages') $('#main').innerHTML = villageDirectory();
    }
  }
}

function villageDetail() {
  if (villageStore.detailLoading)
    return pageHeading(
      'VILLAGE RECORD',
      'Loading village…',
      'Retrieving its latest record.',
    );
  if (villageStore.detailError || !villageStore.detail)
    return pageHeading(
      'VILLAGE RECORD',
      'Village unavailable',
      escapeHtml(villageStore.detailError || 'This record is not available.'),
      '<a class="button button-outline" href="#villages">Back to directory</a>',
    );
  const record = villageStore.detail;
  const field = (label, value) =>
    `<div class="detail-field"><dt>${label}</dt><dd dir="auto">${escapeHtml(value ?? 'Not recorded')}</dd></div>`;
  return (
    pageHeading(
      'VILLAGE RECORD',
      escapeHtml(villageLabel(record)),
      `Record #${record.id} · Version ${record.version} · Updated ${villageDate(record.updatedAt)}`,
      `<div class="village-actions"><a class="button button-outline" href="#villages">Back to directory</a>${canEditVillage() ? `<button class="button" id="edit-village-button">Edit village</button>` : ''}${state.user?.role === 'ADMIN' ? '<button class="button button-outline" id="remove-village-button">Remove</button>' : ''}</div>`,
    ) +
    `<section class="panel"><div class="panel-head"><h2 class="panel-title">Identity & location</h2>${pill('Saved record', true)}</div><dl class="detail-fields">${field('ARABIC NAME', record.nameAr)}${field('ENGLISH NAME', record.nameEn)}${field('GOVERNORATE', record.governorate ? villageLabel(record.governorate) : null)}${field('LOCAL AUTHORITY', record.localAuthority)}${field('LATITUDE', record.latitude)}${field('LONGITUDE', record.longitude)}${elevationField(record)}${field('LAND AREA (KM²)', record.landAreaKm2)}<div class="detail-field full-width"><dt>LOCATION DESCRIPTION</dt><dd class="preserve-lines">${escapeHtml(record.locationDescription || 'Not recorded')}</dd></div></dl></section>` +
    `<section class="panel" style="margin-top:22px"><div class="panel-head"><h2 class="panel-title">Alternative & historical names</h2><span class="pill">${record.aliases.length} recorded</span></div>${record.aliases.length ? `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Type</th><th>Language</th></tr></thead><tbody>${record.aliases.map((alias) => `<tr><td>${escapeHtml(alias.name)}</td><td>${escapeHtml(alias.kind.toLowerCase())}</td><td>${escapeHtml(alias.language || '—')}</td></tr>`).join('')}</tbody></table></div>` : empty('book', 'No documented alternative or historical names', 'This directory has no sourced name variants for this village yet.')}</section>` +
    villageReferencePanel(record.references || []) +
    villageNarrativePanel(record) +
    nearbyVillagesPanel(record) +
    populationPanel(record.id) +
    knowledgePanels(record.id)
  );
}

function villageNarrativePanel(record) {
  const narrative = (label, value, emptyMessage) =>
    `<div class="detail-field full-width"><dt>${label}</dt><dd dir="auto" class="preserve-lines">${escapeHtml(value || emptyMessage)}</dd></div>`;
  return `<section class="panel knowledge-panel"><div class="panel-head"><h2 class="panel-title">History & naming origin</h2>${record.overviewSource ? populationSourceLink(record.overviewSource) : ''}</div><dl class="detail-fields">${narrative('HISTORICAL OVERVIEW', record.historicalOverview, 'No sourced overview recorded yet.')}${narrative('NAMING ORIGIN', record.namingOrigin, 'No sourced naming origin recorded yet.')}</dl></section>`;
}

function elevationField(record) {
  const lookup = villageStore.elevation;
  let value = escapeHtml(record.elevationMeters ?? 'Not recorded');
  const savedEstimate = record.references?.find(
    (ref) => ref.provider === 'COPERNICUS_DEM_ELEVATION' &&
      ref.evidence?.elevationMeters === record.elevationMeters,
  );
  if (savedEstimate) {
    const samePoint = savedEstimate.evidence.latitude === record.latitude &&
      savedEstimate.evidence.longitude === record.longitude;
    const label = samePoint ? 'estimated' : 'estimated at previous coordinates';
    value += ` (${label}) · ${populationSourceLink(savedEstimate.source)}`;
  }
  if (record.elevationMeters == null && record.latitude != null && record.longitude != null) {
    if (lookup?.result) {
      const estimate = lookup.result;
      value = `${escapeHtml(estimate.elevationMeters)} (estimated) · ${populationSourceLink({ title: estimate.source, url: estimate.sourceUrl })}`;
    } else {
      const label = lookup?.loading ? 'Estimating…' : lookup?.error ? 'Retry elevation estimate' : 'Estimate elevation';
      value = `${lookup?.error ? 'Estimate temporarily unavailable. ' : ''}<button type="button" class="text-link" id="load-elevation" aria-disabled="${Boolean(lookup?.loading)}">${label}</button>`;
    }
  }
  return `<div class="detail-field" id="village-elevation-field"><dt>ELEVATION (METERS)</dt><dd dir="auto" aria-live="polite" tabindex="-1">${value}</dd></div>`;
}

function nearbyVillagesPanel(record) {
  const nearby = villageStore.nearby;
  const hasCoordinates = record.latitude != null && record.longitude != null;
  let content;
  if (!hasCoordinates)
    content = empty('info', 'Coordinates unavailable', 'Nearby villages can be calculated once coordinates are recorded.');
  else if (nearby?.loading)
    content = empty('villages', 'Finding nearby villages…', '');
  else if (nearby?.error)
    content = empty('info', 'Could not load nearby villages', 'Use Try again to repeat the lookup.');
  else if (nearby?.result) {
    const { items, radiusKm } = nearby.result;
    const distance = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
    content = items.length
      ? `<div class="coverage-list">${items.map((item) => `<a class="coverage-row" href="#village-${item.id}"><span class="coverage-icon">${icon('villages')}</span><div><div class="coverage-label" dir="auto">${escapeHtml(villageLabel(item))}</div><div class="coverage-description">${distance.format(item.distanceKm)} km</div></div>${icon('arrow')}</a>`).join('')}</div>`
      : empty('villages', 'No nearby villages found', `No other village in the directory has recorded coordinates within ${radiusKm} km.`);
  } else
    content = empty('villages', 'Find nearby villages', 'See up to 10 villages within 25 km.');

  return `<section id="nearby-villages" class="panel knowledge-panel"><div class="panel-head"><div><h2 class="panel-title">Nearby villages</h2><p class="panel-sub">Straight-line distances from recorded coordinates.</p></div>${hasCoordinates ? `<button type="button" class="text-link" id="load-nearby-villages" aria-disabled="${Boolean(nearby?.loading)}">${nearby?.error ? 'Try again' : nearby?.result ? 'Reload' : 'Show nearby villages'}</button>` : ''}</div><div aria-live="polite">${content}</div></section>`;
}

async function loadVillageLookup(kind, selector, renderField, focusSelector) {
  const record = villageStore.detail;
  if (!record || villageStore[kind]?.loading) return;
  const lookup = { loading: true };
  villageStore[kind] = lookup;
  const updatePanel = () => {
    if (villageStore[kind] !== lookup || state.page !== `village-${record.id}`) return;
    const panel = $(selector);
    if (!panel) return;
    const restoreFocus = panel.contains(document.activeElement);
    panel.outerHTML = renderField(record);
    if (restoreFocus) ($(focusSelector) || $(selector)?.querySelector('[tabindex="-1"]'))?.focus();
  };
  updatePanel();
  try {
    lookup.result = await api(`/villages/${record.id}/${kind}`, {
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    lookup.error = true;
  } finally {
    lookup.loading = false;
    updatePanel();
  }
}

function villageReferencePanel(references) {
  if (!references.length) return '';
  const link = (value, label) => {
    if (!value) return '';
    try {
      const url = new URL(value);
      if (
        url.protocol === 'https:' &&
        (url.hostname === 'pcbs.gov.ps' ||
          url.hostname.endsWith('.pcbs.gov.ps') ||
          (url.hostname === 'www.elections.ps' && url.pathname === '/Portals/0/dalel2025ex.xlsx') ||
          (url.hostname === 'open-meteo.com' && url.pathname === '/en/docs/elevation-api') ||
          (url.hostname === 'www.lrcj.org' && url.pathname === '/en/article/1263/index.html') ||
          (url.hostname === 'www.ochaopt.org' && url.pathname === '/sites/default/files/WestBank_Barrier_gates_Feb05.pdf') ||
          (url.hostname === 'services8.arcgis.com' &&
            url.pathname === '/x3OYmfTujNHGdoex/ArcGIS/rest/services/Localities_Point_Pop2017/FeatureServer/0') ||
          (url.hostname === 'www.palestineremembered.com' && url.pathname.startsWith('/images/V2/Books/Arij/') && url.pathname.endsWith('.pdf')) ||
          (url.hostname === 'orthophotos.geomolg.ps' && ['/adaptor/rest/services/CommunitiesLandBoundary_04/MapServer/0', '/adaptor/rest/services/Communities_06/MapServer/1'].includes(url.pathname)) ||
          (url.hostname === 'www.travelpalestine.ps' && url.pathname === '/en/Site/29/Dormition-of-the-Theotokos-Church---Al-Aboudieh') ||
          (url.hostname === 'www.palestinenature.org' && url.pathname === '/conservation/Final-Biodiversity-Conservation-Plan-for-WHP-23-December-2019--by-Roubina-Ghattas.pdf'))
      )
        return `<a class="text-link" href="${escapeHtml(url.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)} ${icon('arrow')}</a>`;
    } catch {
      /* show only validated publisher URLs */
    }
    return `<span>${escapeHtml(label)}</span>`;
  };
  const identity = references.find((ref) => ref.provider === 'PCBS_LOCALITY');
  const classification = identity
    ? `<dl class="detail-fields"><div class="detail-field"><dt>PUBLISHER / SOURCE CODE</dt><dd>${escapeHtml(identity.source?.publisher || identity.provider)} · ${escapeHtml(identity.externalCode)}</dd></div><div class="detail-field"><dt>SOURCE CLASSIFICATION</dt><dd>${escapeHtml(identity.sourceType)} · ${escapeHtml(identity.referenceYear)}</dd></div></dl>`
    : '';
  const labels = {
    PCBS_LOCALITY: 'Classification report',
    PCBS_LOCALITY_POINT: 'PCBS coordinates',
    ARIJ_TOTAL_AREA: 'Published land area',
    LRC_TOTAL_AREA: 'Land Research Center area',
    GEOMOLG_LAND_AREA: 'GeoMOLG land boundary',
    GEOMOLG_LOCAL_AUTHORITY: 'GeoMOLG local authority',
    CEC_LOCAL_AUTHORITY: 'CEC local authority (2025)',
    COPERNICUS_DEM_ELEVATION: 'Open-Meteo / Copernicus elevation',
    GEOMOLG_NAME: 'GeoMOLG name spelling',
    OCHA_MAP_NAME: 'OCHA map spelling',
    ARIJ_HISTORICAL_NAME: 'ARIJ historical name',
    MOTA_HISTORICAL_NAME: 'Historical name source',
  };
  const links = references.map((ref) => [
    link(ref.source?.url, labels[ref.provider] || ref.source?.title || ref.provider),
    link(ref.evidence?.arabicUrl, 'Arabic name source'),
    link(ref.evidence?.englishUrl, 'English name source'),
  ].join('')).join('');
  return `<section class="panel" style="margin-top:22px"><div class="panel-head"><h2 class="panel-title">Record sources</h2></div>${classification}<div class="village-actions" style="padding:12px 22px">${links}</div></section>`;
}

async function loadVillageDetail(id) {
  knowledgeStore.pages = Object.fromEntries(Object.keys(knowledgeKinds).map(kind => [kind,1]));
  populationStore.page = 1;
  const request = ++villageStore.detailRequest;
  villageStore.detailId = id;
  villageStore.detailLoading = true;
  villageStore.detailError = '';
  villageStore.detail = null;
  villageStore.nearby = null;
  villageStore.elevation = null;
  if (state.page === `village-${id}`) $('#main').innerHTML = villageDetail();
  try {
    const record = await api(`/villages/${id}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (request === villageStore.detailRequest) villageStore.detail = record;
  } catch (error) {
    if (request === villageStore.detailRequest)
      villageStore.detailError =
        error instanceof TypeError
          ? 'Unable to reach the server.'
          : error.message;
  } finally {
    if (request === villageStore.detailRequest) {
      villageStore.detailLoading = false;
      if (state.page === `village-${id}`)
        $('#main').innerHTML = villageDetail();
      ensurePopulationRoute();
      ensureKnowledgeRoute();
    }
  }
}

function villageOverviewPanel() {
  const recent = villageStore.summary?.data || [];
  return `<section class="panel"><div class="panel-head"><div><h2 class="panel-title">Your village directory</h2><p class="panel-sub">The latest village records in your workspace.</p></div><a class="text-link" href="#villages">View directory ${icon('arrow')}</a></div>${recent.length ? `<div class="coverage-list">${recent.map((record) => `<a class="coverage-row" href="#village-${record.id}"><span class="coverage-icon">${icon('villages')}</span><div><div class="coverage-label">${escapeHtml(villageLabel(record))}</div><div class="coverage-description">${escapeHtml(record.governorate ? villageLabel(record.governorate) : '')}</div></div>${icon('arrow')}</a>`).join('')}</div>` : empty('villages', villageStore.summaryLoading ? 'Loading village records…' : villageStore.summaryError ? 'Directory unavailable' : 'The first chapter starts here.', villageStore.summaryError ? 'Open the directory to reconnect and try again.' : 'Create a village record to begin connecting its identity and location.')}</section>`;
}

async function loadVillageSummary() {
  villageStore.summaryLoading = true;
  try {
    villageStore.summary = await api(
      '/villages?limit=3&sort=updatedAt&order=desc',
      { signal: AbortSignal.timeout(10000) },
    );
    villageStore.summaryError = false;
  } catch {
    villageStore.summaryError = true;
  } finally {
    villageStore.summaryLoading = false;
    if (state.page === 'overview') render();
  }
}

function ensureVillageRoute() {
  ensureKnowledgeRoute();
  ensurePopulationRoute();
  if (
    state.page === 'villages' &&
    !villageStore.loaded &&
    !villageStore.loading
  )
    void loadVillages();
  const match = /^village-([1-9]\d*)$/.exec(state.page);
  if (match && villageStore.detailId !== Number(match[1]))
    void loadVillageDetail(Number(match[1]));
  if (
    state.page === 'overview' &&
    !villageStore.summary &&
    !villageStore.summaryError &&
    !villageStore.summaryLoading
  )
    void loadVillageSummary();
}

function addVillageAliasRow(alias = {}) {
  if ($('#village-alias-fields').children.length >= 30) {
    toast('A village can have up to 30 alternative names.');
    return;
  }
  const row = document.createElement('div');
  row.className = 'alias-row';
  row.innerHTML = `<input aria-label="Alternative name" name="aliasName" placeholder="Alternative name" maxlength="150" required value="${escapeHtml(alias.name || '')}" /><select name="aliasKind" aria-label="Name type">${['ALTERNATIVE', 'TRANSLITERATION', 'FORMER', 'HISTORICAL'].map((kind) => `<option value="${kind}" ${alias.kind === kind ? 'selected' : ''}>${kind.toLowerCase()}</option>`).join('')}</select><input name="aliasLanguage" aria-label="Name language" placeholder="Language (optional)" maxlength="35" value="${escapeHtml(alias.language || '')}" /><button type="button" class="icon-button" data-remove-alias aria-label="Remove alternative name">${icon('close')}</button>`;
  $('#village-alias-fields').append(row);
}

async function openVillageForm(record = null) {
  if (!canEditVillage()) return;
  if (villageStore.saving) {
    toast('Please wait for the current save to finish.');
    return;
  }
  villageStore.editing = record;
  const request = ++villageStore.formRequest;
  const token = state.token;
  villageStore.saving = false;
  $('#village-form').reset();
  $('#village-alias-fields').innerHTML = '';
  $('#village-error').textContent = '';
  $('#village-form-title').textContent = record
    ? 'Edit village.'
    : 'Add a village.';
  const select = $('#village-governorate');
  select.innerHTML = '<option value="">Loading governorates…</option>';
  $('#village-submit').disabled = true;
  $('#village-dialog').showModal();
  void loadVillageNarrativeSources(record, request, token);
  try {
    await loadVillageOptions();
    if (!$('#village-dialog').open || request !== villageStore.formRequest || token !== state.token) return;
    select.innerHTML =
      '<option value="">Choose a governorate</option>' +
      villageOptions(record?.governorateId);
    if (!villageStore.options.length) {
      $('#village-error').textContent =
        'Add a governorate first, then reopen this form.';
      return;
    }
    if (record) {
      for (const field of [
        'nameAr',
        'nameEn',
        'localAuthority',
        'locationDescription',
        'latitude',
        'longitude',
        'elevationMeters',
        'landAreaKm2',
      ])
        $('#village-form').elements.namedItem(field).value =
          record[field] ?? '';
      record.aliases.forEach(addVillageAliasRow);
    }
    $('#village-submit').disabled = false;
  } catch {
    $('#village-error').textContent =
      'Unable to load governorates. Close this form and try again.';
  }
}

async function loadVillageNarrativeSources(record, request, token) {
  const history = $('#village-history');
  const origin = $('#village-name-origin');
  const source = $('#village-overview-source');
  const status = $('#village-overview-status');
  const current = () => $('#village-dialog').open &&
    request === villageStore.formRequest && token === state.token;
  history.disabled = origin.disabled = source.disabled = true;
  history.value = record?.historicalOverview ?? '';
  origin.value = record?.namingOrigin ?? '';
  source.replaceChildren();
  status.textContent = 'Loading sources…';
  try {
    const sources = [];
    let page = 1;
    let totalPages;
    do {
      const result = await api(`/sources?limit=100&page=${page}`, { signal: AbortSignal.timeout(10000) });
      if (!current()) return;
      sources.push(...result.data);
      totalPages = result.meta.totalPages;
      page++;
    } while (page <= totalPages);
    source.append(new Option('Choose a source', ''));
    for (const item of sources) source.append(new Option(item.title, item.id));
    source.value = record?.overviewSourceId ?? '';
    history.disabled = origin.disabled = source.disabled = false;
    status.textContent = 'Choose one source that supports the text you enter.';
  } catch {
    if (current()) status.textContent = 'Sources unavailable. Reopen the form to retry.';
  }
}

document.addEventListener('click', (event) => {
  const button = event.target.closest(
    '#add-village-button, #empty-add-village, #village-signin, #retry-villages, [data-villages-page], #edit-village-button, #remove-village-button, #add-village-alias, [data-remove-alias], #load-nearby-villages, #load-elevation',
  );
  if (!button) return;
  if (['add-village-button', 'empty-add-village'].includes(button.id))
    void openVillageForm();
  if (button.id === 'village-signin') openLogin();
  if (button.id === 'retry-villages') void loadVillages();
  if (button.id === 'load-nearby-villages')
    void loadVillageLookup('nearby', '#nearby-villages', nearbyVillagesPanel, '#load-nearby-villages');
  if (button.id === 'load-elevation')
    void loadVillageLookup('elevation', '#village-elevation-field', elevationField, '#load-elevation');
  if (button.dataset.villagesPage) {
    villageStore.page = Number(button.dataset.villagesPage);
    void loadVillages();
  }
  if (button.id === 'edit-village-button' && villageStore.detail)
    void openVillageForm(villageStore.detail);
  if (button.id === 'add-village-alias') addVillageAliasRow();
  if (button.hasAttribute('data-remove-alias'))
    button.closest('.alias-row').remove();
  if (button.id === 'remove-village-button' && state.user?.role === 'ADMIN') {
    villageStore.removing = villageStore.detail;
    $('#remove-village-description').textContent = villageLabel(
      villageStore.detail,
    );
    $('#remove-village-error').textContent = '';
    $('#remove-village-submit').disabled = false;
    $('#remove-village-dialog').showModal();
  }
});

document.addEventListener('submit', async (event) => {
  if (
    !['village-search', 'village-form', 'remove-village-form'].includes(
      event.target.id,
    )
  )
    return;
  event.preventDefault();
  if (event.target.id === 'village-search') {
    const fields = new FormData(event.target);
    for (const key of ['q', 'governorateId', 'sort', 'order'])
      villageStore[key] = String(fields.get(key) || '').trim();
    villageStore.page = 1;
    void loadVillages();
    return;
  }
  if (event.target.id === 'remove-village-form') {
    if (state.user?.role !== 'ADMIN' || !villageStore.removing) return;
    const record = villageStore.removing;
    $('#remove-village-submit').disabled = true;
    try {
      await api(`/villages/${record.id}`, {
        method: 'DELETE',
        body: JSON.stringify({ version: record.version }),
      });
      $('#remove-village-dialog').close();
      villageStore.loaded = false;
      villageStore.summary = null;
      villageStore.detailId = null;
      location.hash = 'villages';
      toast('Village removed. Its data and history have been retained.');
    } catch (error) {
      $('#remove-village-error').textContent = error.message;
    } finally {
      $('#remove-village-submit').disabled = false;
    }
    return;
  }
  if (!canEditVillage() || villageStore.saving) return;
  const form = event.target;
  const editing = villageStore.editing;
  const numeric = (name) =>
    form.elements.namedItem(name).value === ''
      ? null
      : Number(form.elements.namedItem(name).value);
  const payload = {
    nameAr: form.elements.namedItem('nameAr').value.trim(),
    nameEn: form.elements.namedItem('nameEn').value.trim() || null,
    governorateId: Number(form.elements.namedItem('governorateId').value),
    localAuthority:
      form.elements.namedItem('localAuthority').value.trim() || null,
    locationDescription:
      form.elements.namedItem('locationDescription').value.trim() || null,
    latitude: numeric('latitude'),
    longitude: numeric('longitude'),
    elevationMeters: numeric('elevationMeters'),
    landAreaKm2: numeric('landAreaKm2'),
    aliases: [...$('#village-alias-fields').children].map((row) => ({
      name: row.querySelector('[name="aliasName"]').value.trim(),
      kind: row.querySelector('[name="aliasKind"]').value,
      language:
        row.querySelector('[name="aliasLanguage"]').value.trim() || null,
    })),
    ...(editing ? { version: editing.version } : {}),
  };
  if ((payload.latitude === null) !== (payload.longitude === null)) {
    $('#village-error').textContent =
      'Provide both latitude and longitude, or leave both empty.';
    return;
  }
  if (!form.elements.namedItem('overviewSourceId').disabled) {
    const historicalOverview = form.elements.namedItem('historicalOverview').value.trim() || null;
    const namingOrigin = form.elements.namedItem('namingOrigin').value.trim() || null;
    const overviewSourceId = historicalOverview || namingOrigin ? numeric('overviewSourceId') : null;
    if ((historicalOverview || namingOrigin) && overviewSourceId === null) {
      $('#village-error').textContent = 'Choose a source for the overview or naming origin.';
      return;
    }
    if (historicalOverview !== (editing?.historicalOverview ?? null) ||
        namingOrigin !== (editing?.namingOrigin ?? null) ||
        overviewSourceId !== (editing?.overviewSourceId ?? null))
      Object.assign(payload, { historicalOverview, namingOrigin, overviewSourceId });
  }
  villageStore.saving = true;
  $('#village-submit').disabled = true;
  $('#village-submit').textContent = 'Saving…';
  $('#village-error').textContent = '';
  try {
    const record = await api(`/villages${editing ? `/${editing.id}` : ''}`, {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    $('#village-dialog').close();
    villageStore.loaded = false;
    villageStore.summary = null;
    villageStore.detail = record;
    villageStore.detailId = record.id;
    villageStore.detailError = '';
    if (state.page === `village-${record.id}`) render();
    else location.hash = `village-${record.id}`;
    toast(
      editing
        ? 'Village updated. Your changes have been recorded.'
        : 'Village created. Its first chapter is now recorded.',
    );
  } catch (error) {
    $('#village-error').textContent =
      error instanceof TypeError
        ? 'Unable to reach the server. Please try again.'
        : error.message;
    if (error.message.includes('someone else')) {
      const note = document.createElement('button');
      note.type = 'button';
      note.className = 'text-link';
      note.textContent = 'Close and reload the latest record';
      note.onclick = () => {
        $('#village-dialog').close();
        if (editing) void loadVillageDetail(editing.id);
      };
      $('#village-error').append(note);
    }
  } finally {
    villageStore.saving = false;
    $('#village-submit').disabled = false;
    $('#village-submit').innerHTML = `Save village ${icon('check')}`;
  }
});

