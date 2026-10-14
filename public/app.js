'use strict';

const icons = {
  home: '<path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/>',
  overview:
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  villages:
    '<path d="m2 12 6-5 6 5M4 11v9h8v-9M7 20v-5h2v5M13 7l4-4 5 4M15 6v5m5-5v14h-5"/>',
  population:
    '<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5v2"/>',
  sources: '<path d="M4 3h13l3 3v15H4Z"/><path d="M16 3v5h4M8 12h8M8 16h6"/>',
  users:
    '<circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M18 7v6m-3-3h6"/>',
  audit: '<path d="M4 5h16v16H4ZM8 2v6m8-6v6M8 12h8m-8 4h5"/>',
  book: '<path d="M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1m0-15c4-3 8-2 10-1v15c-4-2-7-1-10 1Zm0 0v15"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>',
  leaf: '<path d="M20 3C9 2 3 7 5 15c8 3 15-2 15-12ZM4 21l11-12"/>',
  geography: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Zm6-3v15m6-12v15"/>',
  history: '<path d="M3 10a9 9 0 1 1 1 8M3 4v6h6m3-3v6l4 2"/>',
  heritage: '<path d="m3 8 9-5 9 5ZM4 21h16M6 10v8m6-8v8m6-8v8"/>',
  economy: '<path d="M4 21V11h4v10m4 0V7h4v14m4 0V3h2v18M2 21h21"/>',
  facilities:
    '<path d="M5 21V3h14v18M3 21h18M9 7h1m4 0h1M9 11h1m4 0h1M10 21v-6h4v6"/>',
  shield:
    '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.book}</svg>`;
const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ],
  );
const $ = (selector) => document.querySelector(selector);
const state = {
  user: null,
  token: null,
  expiryTimer: null,
  created: [],
  page: 'overview',
  tab: 'Identity',
  connected: false,
  governorates: {
    data: [],
    meta: { total: 0, totalPages: 0 },
    loading: false,
    loaded: false,
    error: '',
    q: '',
    sort: 'nameEn',
    order: 'asc',
    page: 1,
    request: 0,
  },
};
const pages = [
  { id: 'overview', label: 'Overview', icon: 'overview' },
  { id: 'villages', label: 'Village directory', icon: 'villages' },
  { id: 'governorates', label: 'Governorates', icon: 'geography' },
  { id: 'population', label: 'Population records', icon: 'population' },
  { id: 'sources', label: 'Sources & references', icon: 'sources' },
  { id: 'knowledge', label: 'Knowledge collections', icon: 'book' },
  { id: 'users', label: 'Contributors', icon: 'users', separate: true },
  { id: 'audit', label: 'Change history', icon: 'audit' },
];
const collections = [
  {
    title: 'Geography & location',
    icon: 'geography',
    description:
      'Coordinates, administrative areas and connections between places.',
    fields: [
      'Governorate',
      'Coordinates',
      'Nearby villages',
      'Land area',
      'Elevation',
    ],
  },
  {
    title: 'History & timelines',
    icon: 'history',
    description:
      'Sourced historical overviews and significant events through time.',
    fields: [
      'Historical overview',
      'Event title',
      'Reference year',
      'Date precision',
      'Source',
    ],
  },
  {
    title: 'Heritage & landmarks',
    icon: 'heritage',
    description:
      'The sites, traditions and cultural practices that make each place unique.',
    fields: [
      'Landmark name',
      'Site type',
      'Location',
      'Cultural heritage',
      'Source',
    ],
  },
  {
    title: 'Agriculture & economy',
    icon: 'leaf',
    description: 'Crops, crafts and the livelihoods woven into village life.',
    fields: ['Activity name', 'Category', 'Description', 'Village'],
  },
  {
    title: 'Community facilities',
    icon: 'facilities',
    description:
      'Schools, clinics, libraries and the places that serve a community.',
    fields: ['Facility name', 'Facility type', 'Coordinates', 'Description'],
  },
  {
    title: 'Names & identity',
    icon: 'villages',
    description:
      'Current names, alternative spellings and documented naming origins.',
    fields: [
      'Arabic name',
      'English name',
      'Alternative names',
      'Name origin',
      'Local authority',
    ],
  },
];

function hydrateIcons() {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon);
  });
}
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    $('#toast').hidden = true;
  }, 5500);
}
function pageHeading(eyebrow, title, description, action = '') {
  return `<div class="page-title-row"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p class="page-description">${description}</p></div>${action}</div>`;
}
function notice(text) {
  return `<div class="notice">${icon('info')}<span>${text}</span></div>`;
}
function unavailableNotice() {
  return notice(
    '<strong>This collection is being prepared.</strong> Its data service is not connected yet. No records or totals are shown until real data is available.',
  );
}
function empty(symbol, title, description, action = '', large = false) {
  return `<div class="empty-state ${large ? 'large-empty' : ''}"><span class="empty-symbol">${icon(symbol)}</span><h3>${title}</h3><p>${description}</p>${action}</div>`;
}
function pill(text, live = false) {
  return `<span class="pill ${live ? 'pill-live' : ''}">${live ? icon('check') : ''}${text}</span>`;
}
function landscape() {
  return `<div class="hero-art" aria-hidden="true"><svg viewBox="0 0 500 320" preserveAspectRatio="xMidYMid slice"><defs><pattern id="contours" width="150" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)"><path d="M-30 60Q45-30 120 60T270 60M-30 80Q45-10 120 80T270 80M-30 100Q45 10 120 100T270 100" fill="none" stroke="#9bad7f" stroke-opacity=".11"/></pattern></defs><rect width="500" height="320" fill="url(#contours)"/><circle cx="342" cy="79" r="29" fill="#c4d49a" opacity=".7"/><path d="M0 240Q120 100 250 160T530 136V330H0Z" fill="#546a43"/><path d="M-20 281Q90 179 230 217T520 184V330H0Z" fill="#697f4c"/><path d="M150 330Q260 220 500 235V330Z" fill="#889963"/><path d="M230 320Q160 255 240 229Q310 207 291 176" fill="none" stroke="#b5bf8b" stroke-width="10" opacity=".55"/><g fill="#c4c6a3" stroke="#2e4431" stroke-width="1.2"><path d="M238 174v-25l15-9 15 9v25Z"/><path d="M269 177v-18h22v18Z"/><path d="M290 179v-29l12-7 14 7v29Z"/><path d="M316 181v-20h24v20Z"/><path d="M265 150v-28h10v38h-6"/></g><g fill="#354f32"><path d="M250 174v-10q4-6 8 0v10ZM299 179v-11q4-6 8 0v11Z"/><rect x="246" y="150" width="4" height="5"/><rect x="258" y="150" width="4" height="5"/><path d="M268 120q2-7 4-7t3 7Z"/></g><g stroke="#314932" stroke-width="3" fill="#3e5735"><path d="M113 246v-32m0 17-13-9m13 0 12-10"/><ellipse cx="110" cy="208" rx="21" ry="13"/><path d="M389 266v-29m0 13-13-8m13-3 12-8"/><ellipse cx="389" cy="229" rx="21" ry="13"/><path d="M422 213v-23m0 12-9-7"/><ellipse cx="422" cy="185" rx="16" ry="10"/></g><path d="M20 285Q110 215 167 233M325 296Q400 260 490 278M352 310Q440 279 500 300" fill="none" stroke="#aabb82" stroke-width="1" opacity=".5"/></svg></div>`;
}

function overview() {
  const greeting = state.user
    ? `Welcome, ${escapeHtml(state.user.displayName.split(' ')[0])}.`
    : 'A place for every story.';
  return (
    pageHeading(
      'THE QARYATI WORKSPACE',
      greeting,
      'Explore, connect and preserve the knowledge of Palestinian villages.',
      `<span class="page-corner">${icon('leaf')}Rooted in place. Connected by knowledge.</span>`,
    ) +
    `<section class="hero" aria-labelledby="hero-title"><div class="hero-copy"><span class="eyebrow">OUR PLACES. OUR COLLECTIVE MEMORY.</span><h2 id="hero-title">Small places.<br><em>Enduring stories.</em></h2><p>A thoughtful home for village identity, history and heritage. Built on reliable sources, one record at a time.</p><div class="hero-actions"><a class="button button-light" href="#villages">Explore villages ${icon('arrow')}</a><a class="button button-ghost" href="#knowledge">Discover collections</a></div></div>${landscape()}<span class="hero-caption">A LANDSCAPE OF LIVING MEMORY</span></section>` +
    `<section class="metrics" aria-label="Collection availability">${[
      ['Villages', 'villages', 'Village directory'],
      ['Population records', 'population', 'Historical population data'],
      ['Sources', 'sources', 'References & provenance'],
      ['Heritage & landmarks', 'heritage', 'Places & cultural memory'],
    ]
      .map(
        ([label, symbol, foot]) =>
          `<article class="metric"><div class="metric-heading">${label}<span class="metric-icon">${icon(symbol)}</span></div><div class="metric-value" aria-label="Not connected">—</div><p class="metric-foot"><span class="mini-dot"></span>${foot}</p></article>`,
      )
      .join('')}</section>` +
    `<div class="dashboard-grid"><section class="panel"><div class="panel-head"><div><h2 class="panel-title">Your village directory</h2><p class="panel-sub">A growing picture of people and place.</p></div><a class="text-link" href="#villages">View directory ${icon('arrow')}</a></div>${empty('villages', 'Ready for the first chapter', 'Village records will appear here once the directory service is connected.')} </section><section class="panel"><div class="panel-head"><div><h2 class="panel-title">Workspace essentials</h2><p class="panel-sub">Built with trust at its foundation.</p></div></div><div class="coverage-list">${[
      ['shield', 'Authentication', 'Sign in & role-based access', true],
      [
        'sources',
        'Source-backed records',
        'References for every important claim',
        false,
      ],
      ['history', 'Change history', 'An accountable record of changes', false],
    ]
      .map(
        ([symbol, title, sub, live]) =>
          `<div class="coverage-row"><span class="coverage-icon">${icon(symbol)}</span><div><div class="coverage-label">${title}</div><div class="coverage-description">${sub}</div></div>${pill(live ? 'Connected' : 'Planned', live)}</div>`,
      )
      .join('')}</div></section></div>` +
    `<section class="lower-note">${icon('book')}<div><h3>Good knowledge begins with a good source.</h3><p>Historical and population records will keep their references, context and verification status together.</p></div><a class="text-link" href="#sources">Explore sources ${icon('arrow')}</a></section>`
  );
}

function villages() {
  const tabs = [
    'Identity',
    'Geography',
    'Population',
    'History',
    'Heritage',
    'Economy',
    'Facilities',
  ];
  const fields = {
    Identity: [
      'Current Arabic & English names',
      'Alternative and historical names',
      'Naming origin',
      'Governorate & local authority',
    ],
    Geography: [
      'Latitude & longitude',
      'Location description',
      'Elevation & land area',
      'Nearby places',
    ],
    Population: [
      'Population count',
      'Reference year',
      'Source reference',
      'Verification status',
    ],
    History: [
      'Historical overview',
      'Sourced timeline events',
      'Date precision',
      'Verification status',
    ],
    Heritage: [
      'Landmarks & site types',
      'Site coordinates',
      'Crafts, food & traditions',
      'Supporting sources',
    ],
    Economy: [
      'Agricultural products',
      'Traditional crafts',
      'Industries',
      'Economic descriptions',
    ],
    Facilities: [
      'Schools & clinics',
      'Libraries & community centers',
      'Parks & sports facilities',
      'Facility locations',
    ],
  };
  return (
    pageHeading(
      'PLACES & IDENTITY',
      'Village directory',
      'Structured records of the villages, their names and the worlds around them.',
      `<button class="button" data-prepared="Village creation">${icon('plus')}Add village</button>`,
    ) +
    unavailableNotice() +
    `<section class="panel"><div class="panel-head"><div><h2 class="panel-title">All villages</h2><p class="panel-sub">Your collection will live here.</p></div>${pill('Awaiting connection')}</div><div class="toolbar"><div class="search-box">${icon('search')}<input aria-label="Search villages" placeholder="Search becomes available with village data" disabled /></div><select aria-label="Filter by governorate" disabled><option>All governorates</option></select></div><div class="table-wrap"><table><thead><tr><th>Village</th><th>Governorate</th><th>Alternative names</th><th>Last updated</th></tr></thead></table></div>${empty('villages', 'A directory waiting to take root', 'Village data is not connected yet. Your future records will be searchable, filterable and linked to their sources.', '', true)}</section>` +
    `<h2 class="section-heading">Inside a village record</h2><p class="page-description">Each village brings these connected layers together.</p><section class="panel" style="margin-top:16px"><div class="tabs" role="tablist" aria-label="Village record sections">${tabs.map((tab) => `<button class="tab ${state.tab === tab ? 'active' : ''}" role="tab" id="tab-${tab}" aria-selected="${state.tab === tab}" aria-controls="record-fields" data-tab="${tab}">${tab}</button>`).join('')}</div><div id="record-fields" role="tabpanel" aria-labelledby="tab-${state.tab}"><dl class="detail-fields">${fields[state.tab].map((field) => `<div class="detail-field"><dt>RECORD FIELD</dt><dd>${field}</dd></div>`).join('')}</dl></div></section>`
  );
}

function governorates() {
  const list = state.governorates;
  const action =
    state.user?.role === 'ADMIN'
      ? `<button class="button" id="add-governorate-button">${icon('plus')}Add governorate</button>`
      : '';
  const rows = list.data
    .map(
      (item) =>
        `<tr><td><strong>${escapeHtml(item.nameEn || 'English name not provided')}</strong></td><td lang="ar" dir="rtl">${escapeHtml(item.nameAr)}</td><td>${escapeHtml(new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(item.createdAt)))}</td></tr>`,
    )
    .join('');
  let content;
  if (list.loading)
    content = empty(
      'geography',
      'Loading governorates…',
      'Fetching the latest reference records from your workspace.',
    );
  else if (list.error)
    content = empty(
      'info',
      'Could not load governorates',
      escapeHtml(list.error),
      '<button class="button button-outline" id="retry-governorates">Try again</button>',
    );
  else if (!list.data.length)
    content = empty(
      'geography',
      list.q ? 'No matching governorates' : 'Start with a place.',
      list.q
        ? 'Try a different Arabic or English name.'
        : 'Add your first governorate to prepare the foundation for village records.',
      state.user?.role === 'ADMIN' && !list.q
        ? '<button class="button button-outline" id="empty-add-governorate">Add governorate</button>'
        : '',
    );
  else
    content = `<div class="table-wrap"><table><thead><tr><th>English name</th><th>Arabic name</th><th>Created</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  return (
    pageHeading(
      'THE GEOGRAPHY OF YOUR WORKSPACE',
      'Governorates',
      'Shared administrative reference data, ready to connect each village to its governorate.',
      action,
    ) +
    (state.user?.role !== 'ADMIN'
      ? notice(
          'Governorates are available to everyone. Sign in with an administrator account to add reference records.',
        )
      : notice(
          'Governorates are live. New records are saved to PostgreSQL and logged in the change history.',
        )) +
    `<section class="panel" aria-busy="${list.loading}"><div class="panel-head"><div><h2 class="panel-title">Governorate directory</h2><p class="panel-sub">${list.loaded && !list.error ? `${list.meta.total} ${list.meta.total === 1 ? 'record' : 'records'}${list.q ? ' matching your search' : ' in your workspace'}` : 'Arabic and English names, in one place.'}</p></div>${pill('Connected', true)}</div><form class="toolbar" id="governorate-search"><div class="search-box">${icon('search')}<input type="search" name="q" aria-label="Search governorates" placeholder="Search in Arabic or English…" value="${escapeHtml(list.q)}" maxlength="100" /></div><select name="sort" aria-label="Sort governorates"><option value="nameEn" ${list.sort === 'nameEn' ? 'selected' : ''}>English name</option><option value="nameAr" ${list.sort === 'nameAr' ? 'selected' : ''}>Arabic name</option></select><select name="order" aria-label="Sort direction"><option value="asc" ${list.order === 'asc' ? 'selected' : ''}>Ascending</option><option value="desc" ${list.order === 'desc' ? 'selected' : ''}>Descending</option></select><button class="button button-outline" type="submit">Search</button></form><div aria-live="polite">${content}</div>${list.loaded && !list.error && list.meta.totalPages > 1 ? `<div class="pagination"><button class="button button-outline" data-governorates-page="${list.page - 1}" ${list.page <= 1 || list.loading ? 'disabled' : ''}>Previous</button><span>Page ${list.page} of ${list.meta.totalPages}</span><button class="button button-outline" data-governorates-page="${list.page + 1}" ${list.page >= list.meta.totalPages || list.loading ? 'disabled' : ''}>Next</button></div>` : ''}</section>`
  );
}

async function loadGovernorates() {
  const list = state.governorates;
  const request = ++list.request;
  list.loading = true;
  list.error = '';
  if (state.page === 'governorates') $('#main').innerHTML = governorates();
  try {
    const query = new URLSearchParams({
      q: list.q,
      page: String(list.page),
      limit: '20',
      sort: list.sort,
      order: list.order,
    });
    const result = await api(`/governorates?${query}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (request !== list.request) return;
    list.data = result.data;
    list.meta = result.meta;
    list.loaded = true;
  } catch (error) {
    if (request !== list.request) return;
    list.error =
      error.name === 'TimeoutError' || error instanceof TypeError
        ? 'The server could not be reached. Please try again.'
        : error.message;
    list.loaded = true;
  } finally {
    if (request === list.request) {
      list.loading = false;
      if (state.page === 'governorates') $('#main').innerHTML = governorates();
    }
  }
}

function population() {
  return (
    pageHeading(
      'PEOPLE THROUGH TIME',
      'Population records',
      'A historical view of village populations, with a year and a source for every record.',
    ) +
    unavailableNotice() +
    `<section class="panel"><div class="panel-head"><div><h2 class="panel-title">Population history</h2><p class="panel-sub">Keep differing sources visible. Preserve the context.</p></div>${pill('Awaiting connection')}</div><div class="table-wrap"><table><thead><tr><th>Village</th><th>Reference year</th><th>Population</th><th>Source</th><th>Verification</th></tr></thead></table></div>${empty('population', 'People are more than a single number', 'Population records will preserve changes over time, with references and accountable verification.', '', true)}</section>` +
    `<div class="role-grid">${[
      [
        'calendar',
        'Year by year',
        'Every population figure belongs to a reference year.',
      ],
      [
        'sources',
        'Always sourced',
        'Different reports stay distinct instead of silently overwriting one another.',
      ],
      [
        'shield',
        'Reviewed with care',
        'Editors contribute. Reviewers verify. The record keeps that distinction.',
      ],
    ]
      .map(
        ([symbol, title, description]) =>
          `<article class="role-card">${icon(symbol)}<h3>${title}</h3><p>${description}</p></article>`,
      )
      .join('')}</div>`
  );
}

function sources() {
  return (
    pageHeading(
      'KNOWLEDGE WITH CONTEXT',
      'Sources & references',
      'The evidence behind the record. Organize publications, links and reference details.',
      `<button class="button" data-prepared="Source creation">${icon('plus')}Add source</button>`,
    ) +
    unavailableNotice() +
    `<section class="panel"><div class="panel-head"><div><h2 class="panel-title">Reference library</h2><p class="panel-sub">Reliable information starts here.</p></div>${pill('Awaiting connection')}</div><div class="table-wrap"><table><thead><tr><th>Title</th><th>Publisher</th><th>Publication year</th><th>Reference link</th></tr></thead></table></div>${empty('sources', 'Give every story a reference', 'Sources will link to population figures and historical information, keeping their origins easy to trace.', '', true)}</section>` +
    `<div class="lower-note">${icon('info')}<div><h3>A reference does not have to be a website.</h3><p>Books, archival material and other documented sources can retain bibliographic details even when a URL is unavailable.</p></div></div>`
  );
}

function knowledge() {
  return (
    pageHeading(
      'CONNECTED LAYERS OF VILLAGE LIFE',
      'Knowledge collections',
      'From the landscape to local livelihoods, every layer adds a little more understanding.',
    ) +
    `<div class="section-grid">${collections.map((item, index) => `<button class="section-card" data-collection="${index}">${icon(item.icon)}<h3>${item.title}</h3><p>${item.description}</p>${pill('View collection structure')}</button>`).join('')}</div>`
  );
}

function collection(index) {
  const item = collections[index];
  if (!item) return knowledge();
  return (
    pageHeading(
      'KNOWLEDGE COLLECTION',
      item.title,
      item.description,
      `<a class="button button-outline" href="#knowledge">All collections</a>`,
    ) +
    unavailableNotice() +
    `<section class="panel"><div class="panel-head"><h2 class="panel-title">Collection structure</h2>${pill('Planned')}</div><dl class="detail-fields">${item.fields.map((field) => `<div class="detail-field"><dt>RECORD FIELD</dt><dd>${field}</dd></div>`).join('')}</dl>${empty(item.icon, 'A connected part of the village story', 'This collection will be linked to village records as its service becomes available.')}</section>`
  );
}

function users() {
  const admin = state.user?.role === 'ADMIN';
  const account = state.user
    ? `<section class="panel"><div class="account-banner"><span class="avatar">${escapeHtml(state.user.displayName[0].toUpperCase())}</span><div><h3>${escapeHtml(state.user.displayName)}</h3><p>${escapeHtml(state.user.email)}</p></div>${pill(escapeHtml(state.user.role), true)}</div></section>`
    : notice(
        '<strong>Sign in to see your account.</strong> Workspace access is managed by your administrator.',
      );
  return (
    pageHeading(
      'THE PEOPLE BEHIND THE RECORD',
      'Contributors',
      'Clear responsibilities. Shared knowledge. An accountable workspace.',
      admin
        ? `<button class="button" id="create-user-button">${icon('plus')}Create account</button>`
        : `<button class="button" id="account-action">${icon('shield')}${state.user ? 'View my account' : 'Sign in'}</button>`,
    ) +
    account +
    `<div class="role-grid">${[
      [
        'book',
        'Editor',
        'Create and edit village information. Connect records to the sources that support them.',
      ],
      [
        'shield',
        'Reviewer',
        'Contribute information and verify population and historical records.',
      ],
      [
        'users',
        'Administrator',
        'Manage contributors, assign roles and oversee access to the workspace.',
      ],
    ]
      .map(
        ([symbol, title, description]) =>
          `<article class="role-card">${icon(symbol)}<h3>${title}</h3><p>${description}</p></article>`,
      )
      .join('')}</div>` +
    (admin
      ? `<section class="panel created-users"><div class="panel-head"><div><h2 class="panel-title">Accounts created this session</h2><p class="panel-sub">Account creation is live. The complete contributor directory is not connected yet.</p></div>${pill('Creation connected', true)}</div>${state.created.length ? `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>${state.created.map((user) => `<tr><td>${escapeHtml(user.displayName)}</td><td>${escapeHtml(user.email)}</td><td>${escapeHtml(user.role)}</td></tr>`).join('')}</tbody></table></div>` : empty('users', 'Make room for your team', 'Create an editor, reviewer or administrator account. New accounts are saved to the project database.')}</section>`
      : `<div class="lower-note">${icon('shield')}<div><h3>Access is managed with care.</h3><p>Only administrators can create accounts. Your current role is checked by the server for protected actions.</p></div></div>`)
  );
}

function audit() {
  return (
    pageHeading(
      'AN ACCOUNTABLE WORKSPACE',
      'Change history',
      'A record of who changed what, and when.',
    ) +
    notice(
      '<strong>Account creation is audited.</strong> Those entries are stored in the database. The history-reading service is not connected to this page yet.',
    ) +
    `<section class="panel"><div class="panel-head"><div><h2 class="panel-title">Workspace activity</h2><p class="panel-sub">Preserving context as the knowledge evolves.</p></div>${pill('Viewing not connected')}</div><div class="table-wrap"><table><thead><tr><th>Contributor</th><th>Action</th><th>Record</th><th>Date & time</th></tr></thead></table></div>${empty('audit', 'The history will have a home here', 'Once connected, authorized administrators will be able to review recorded changes and their context.', '', true)}</section>`
  );
}

function renderNavigation() {
  $('#navigation').innerHTML = pages
    .map(
      (page) =>
        `${page.separate ? '<div class="nav-separator"></div><div class="nav-label">WORKSPACE MANAGEMENT</div>' : ''}<a class="nav-link ${state.page === page.id || (state.page.startsWith('collection-') && page.id === 'knowledge') ? 'active' : ''}" href="#${page.id}" ${state.page === page.id ? 'aria-current="page"' : ''}>${icon(page.icon)}${page.label}</a>`,
    )
    .join('');
}

function renderSession() {
  $('#account-name').textContent = state.user?.displayName || 'Guest workspace';
  $('#account-role').textContent = state.user
    ? `${state.user.role.toLowerCase()} account`
    : 'Sign in to contribute';
  $('#account-avatar').textContent =
    state.user?.displayName[0]?.toUpperCase() || 'Q';
  $('#session-button').innerHTML = state.user
    ? `Sign out ${icon('arrow')}`
    : `Sign in ${icon('arrow')}`;
}

function render() {
  const requested = location.hash.slice(1) || 'overview';
  state.page =
    pages.some((page) => page.id === requested) ||
    /^collection-[0-5]$/.test(requested)
      ? requested
      : 'overview';
  const views = {
    overview,
    villages,
    governorates,
    population,
    sources,
    knowledge,
    users,
    audit,
  };
  $('#main').innerHTML = state.page.startsWith('collection-')
    ? collection(Number(state.page.split('-')[1]))
    : views[state.page]();
  $('#breadcrumb-page').textContent =
    pages.find((page) => page.id === state.page)?.label ||
    'Knowledge collections';
  document.title = `Qaryati — ${$('#breadcrumb-page').textContent}`;
  renderNavigation();
  renderSession();
  $('#sidebar').classList.remove('open');
  $('#sidebar-backdrop').hidden = true;
  $('#menu-toggle').setAttribute('aria-expanded', 'false');
  if (
    state.page === 'governorates' &&
    !state.governorates.loaded &&
    !state.governorates.loading
  )
    void loadGovernorates();
}

function signOut(message = 'You have signed out.') {
  state.user = null;
  state.token = null;
  state.created = [];
  clearTimeout(state.expiryTimer);
  if ($('#user-dialog').open) $('#user-dialog').close();
  if ($('#governorate-dialog').open) $('#governorate-dialog').close();
  $('#user-form').reset();
  render();
  toast(message);
}

async function api(path, options = {}) {
  const response = await fetch(`/api/v1${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && state.token && path !== '/auth/login')
      signOut('Your session has ended. Please sign in again.');
    if (response.status === 403 && state.token) {
      // Refresh changed permissions before allowing another admin action.
      const me = await fetch('/api/v1/auth/me', {
        headers: { Authorization: `Bearer ${state.token}` },
      });
      if (me.ok) {
        state.user = await me.json();
        render();
        if (state.user.role !== 'ADMIN') $('#user-dialog').close();
      }
    }
    const friendly =
      response.status === 429
        ? 'Too many requests. Please wait a minute before trying again.'
        : data.error?.message || 'The request could not be completed.';
    throw new Error(Array.isArray(friendly) ? friendly.join('. ') : friendly);
  }
  return data;
}

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = $('#login-submit');
  submit.disabled = true;
  submit.textContent = 'Signing in…';
  $('#login-error').textContent = '';
  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: $('#login-email').value.trim().toLowerCase(),
        password: $('#login-password').value,
      }),
    });
    state.token = data.accessToken;
    state.user = await api('/auth/me');
    clearTimeout(state.expiryTimer);
    state.expiryTimer = setTimeout(
      () => signOut('Your session has expired. Please sign in again.'),
      data.expiresIn * 1000,
    );
    $('#login-dialog').close();
    $('#login-form').reset();
    $('#login-password').type = 'password';
    $('#password-toggle').setAttribute('aria-pressed', 'false');
    $('#password-toggle').setAttribute('aria-label', 'Show password');
    render();
    toast(`Welcome back, ${state.user.displayName}.`);
  } catch (error) {
    state.token = null;
    state.user = null;
    $('#login-error').textContent =
      error instanceof TypeError
        ? 'Unable to reach the server. Check your connection and try again.'
        : error.message;
  } finally {
    submit.disabled = false;
    submit.innerHTML = `Sign in ${icon('arrow')}`;
    $('#login-password').value = '';
  }
});

$('#user-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (state.user?.role !== 'ADMIN') return;
  const submit = $('#user-submit');
  submit.disabled = true;
  submit.textContent = 'Creating account…';
  $('#user-error').textContent = '';
  try {
    const user = await api('/auth/users', {
      method: 'POST',
      body: JSON.stringify({
        email: $('#user-email').value.trim().toLowerCase(),
        password: $('#user-password').value,
        displayName: $('#user-name').value.trim(),
        role: $('#user-role').value,
      }),
    });
    // Ignore a response from a session that was signed out while the request ran.
    if (!state.token) return;
    state.created.unshift(user);
    $('#user-dialog').close();
    $('#user-form').reset();
    render();
    toast(`Account created for ${user.displayName}.`);
  } catch (error) {
    $('#user-error').textContent =
      error instanceof TypeError
        ? 'Unable to reach the server. Please try again.'
        : error.message;
  } finally {
    submit.disabled = false;
    submit.innerHTML = `Create account ${icon('plus')}`;
    $('#user-password').value = '';
  }
});

function openLogin() {
  $('#login-error').textContent = '';
  $('#login-dialog').showModal();
}
$('#session-button').addEventListener('click', () =>
  state.user ? signOut() : openLogin(),
);
$('#sidebar-account').addEventListener('click', () =>
  state.user ? (location.hash = 'users') : openLogin(),
);
$('#menu-toggle').addEventListener('click', () => {
  const open = $('#sidebar').classList.toggle('open');
  $('#sidebar-backdrop').hidden = !open;
  $('#menu-toggle').setAttribute('aria-expanded', String(open));
});
$('#sidebar-backdrop').addEventListener('click', () => {
  $('#sidebar').classList.remove('open');
  $('#sidebar-backdrop').hidden = true;
  $('#menu-toggle').setAttribute('aria-expanded', 'false');
  $('#menu-toggle').focus();
});
$('#password-toggle').addEventListener('click', () => {
  const input = $('#login-password');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  $('#password-toggle').setAttribute('aria-pressed', String(show));
  $('#password-toggle').setAttribute(
    'aria-label',
    show ? 'Hide password' : 'Show password',
  );
});
document.addEventListener('submit', (event) => {
  if (event.target.id !== 'governorate-search') return;
  event.preventDefault();
  const fields = new FormData(event.target);
  state.governorates.q = String(fields.get('q') || '').trim();
  state.governorates.sort = fields.get('sort');
  state.governorates.order = fields.get('order');
  state.governorates.page = 1;
  void loadGovernorates();
});
$('#governorate-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (state.user?.role !== 'ADMIN') return;
  const submit = $('#governorate-submit');
  submit.disabled = true;
  submit.textContent = 'Saving…';
  $('#governorate-error').textContent = '';
  try {
    const nameEn = $('#governorate-en').value.trim();
    const record = await api('/governorates', {
      method: 'POST',
      body: JSON.stringify({
        nameAr: $('#governorate-ar').value.trim(),
        ...(nameEn ? { nameEn } : {}),
      }),
    });
    $('#governorate-dialog').close();
    $('#governorate-form').reset();
    state.governorates.page = 1;
    state.governorates.q = '';
    await loadGovernorates();
    toast(`Governorate saved: ${record.nameEn || record.nameAr}.`);
  } catch (error) {
    $('#governorate-error').textContent =
      error instanceof TypeError
        ? 'Unable to reach the server. Please try again.'
        : error.message;
  } finally {
    submit.disabled = false;
    submit.innerHTML = `Save governorate ${icon('plus')}`;
  }
});
document.addEventListener('click', (event) => {
  const button = event.target.closest(
    '[data-close], [data-tab], [data-prepared], [data-collection], [data-governorates-page], #retry-governorates, #add-governorate-button, #empty-add-governorate, #create-user-button, #account-action',
  );
  if (!button) return;
  if (button.dataset.close) $(`#${button.dataset.close}`).close();
  if (button.dataset.tab) {
    state.tab = button.dataset.tab;
    render();
    $(`#tab-${state.tab}`).focus();
  }
  if (button.dataset.prepared)
    toast(
      `${button.dataset.prepared} will be available when its data service is connected.`,
    );
  if (button.dataset.collection)
    location.hash = `collection-${button.dataset.collection}`;
  if (button.id === 'create-user-button' && state.user?.role === 'ADMIN') {
    $('#user-error').textContent = '';
    $('#user-dialog').showModal();
  }
  if (button.id === 'account-action')
    state.user ? toast(`Signed in as ${state.user.email}.`) : openLogin();
  if (
    ['add-governorate-button', 'empty-add-governorate'].includes(button.id) &&
    state.user?.role === 'ADMIN'
  ) {
    $('#governorate-form').reset();
    $('#governorate-error').textContent = '';
    $('#governorate-dialog').showModal();
  }
  if (button.id === 'retry-governorates') void loadGovernorates();
  if (button.dataset.governoratesPage) {
    state.governorates.page = Number(button.dataset.governoratesPage);
    void loadGovernorates();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    $('#sidebar').classList.remove('open');
    $('#sidebar-backdrop').hidden = true;
    $('#menu-toggle').setAttribute('aria-expanded', 'false');
  }
  if (
    event.target.matches('[role="tab"]') &&
    ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)
  ) {
    event.preventDefault();
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    const current = tabs.indexOf(event.target);
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabs.length - 1
          : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) %
            tabs.length;
    tabs[next].click();
  }
});
document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('close', () => {
    dialog.querySelectorAll('input[name="password"]').forEach((input) => {
      input.value = '';
      input.type = 'password';
    });
    if (dialog.id === 'login-dialog') {
      $('#password-toggle').setAttribute('aria-pressed', 'false');
      $('#password-toggle').setAttribute('aria-label', 'Show password');
    }
  });
});
window.addEventListener('hashchange', () => {
  render();
  $('#main').focus();
});
async function checkConnection() {
  const status = $('#connection');
  try {
    const response = await fetch('/api/v1', {
      signal: AbortSignal.timeout(5000),
    });
    state.connected = response.ok;
  } catch {
    state.connected = false;
  }
  status.className = `connection ${state.connected ? 'connected' : 'offline'}`;
  status.innerHTML = `<span class="status-dot"></span>${state.connected ? 'Server connected' : 'Server unavailable'}`;
}
hydrateIcons();
render();
checkConnection();
setInterval(checkConnection, 60000);
