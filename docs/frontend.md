# Qaryati frontend

An English, left-to-right workspace served by the existing NestJS application at `http://localhost:3000/`.

## Run

Start Docker PostgreSQL, then run `npm run start:dev` from the inner `qaryati` directory. Open the root URL in a browser and choose **Sign in**. Use the administrator account created with `npm run auth:bootstrap`.

The frontend lives in `public/`: plain HTML, CSS and JavaScript. No additional frontend build or separate development server is needed. Run the backend from the project directory so the static-assets path resolves correctly. When deploying, include `public/` alongside `dist/` and the runtime dependencies. `npm run build` builds the backend; frontend files are served directly.

## Connected behavior

- Imported village details show **Record sources** with code, dated classification/year and official publisher links. The current source-matched rural dataset contains 360 imported records, with held/excluded cases documented separately. This is not an exhaustive/current village-classification claim.

- Public governorate listing, bilingual search, sorting and pagination at `#governorates`; administrators can create governorates with audited database persistence. See `api/governorates.md`.
- Real village directory at `#villages`, current-name search, governorate filters, sorting/pagination and detail pages at `#village-<id>`. Editors/reviewers/admins can create and replace identity/location/alias data; administrators can logically remove a record after confirmation. Stale versions show a conflict with an explicit reload action.
- The overview displays the real village count and latest updated records. Missing data in other collections is still shown as unavailable rather than invented.

- Sign in through POST `/api/v1/auth/login` and load the current user through GET `/api/v1/auth/me`.
- Show the current account and role, with administrator-only account creation through POST `/api/v1/auth/users`.
- Show successfully created accounts for the current browser session only. This is not a complete user-directory listing; created accounts are persisted by the backend.
- Show request errors, validation errors, unavailable-server status and session expiry.
- Keep the token in JavaScript memory only. Refreshing the page signs the user out; signing out clears session state. Password fields clear after requests or dialog closure. No credentials or tokens are written to localStorage or sessionStorage.
- Escape server-provided text before rendering. UI role checks supplement backend authorization; they do not replace it.

## Prepared views

Population, references, knowledge collections and change-history listing remain prepared views. Village details currently show persisted identity, location, alternative names and administrative affiliation; sourced naming origins, narratives, population history and other supporting collections remain future work.

Village creation and directory search/filter controls are connected. Source creation still explains that its service is not connected. Unknown totals use dashes, not fabricated counts. There is no sample village data masquerading as real records. Audit entries exist for account/governorate/village changes; listing them is not yet implemented.

## Validation

Browser QA checked desktop and 390px mobile layouts, navigation, record tabs, dialogs, mocked login/account creation, sign-out and escaping server-provided account text. Auth HTTP integration tests use a separate real PostgreSQL database. The UI does not rely on external fonts, images or CDNs.

The village milestone additionally passed a real browser plus isolated PostgreSQL workflow: sign-in, creation/alias persistence, paired-coordinate validation, concurrent edit conflict/reload, editing, search/filtering, removal confirmation/cancel, soft-delete retention, mobile layout and sign-out. Synthetic accounts and records were removed afterwards. Application data was not changed by that test.

Next: implement source references and sourced population history, followed by the replaceable external location provider and remaining knowledge modules.
# Population history

Each village detail now includes Population history. Contributors can create a source, add/edit population drafts and inspect source links; REVIEWER/ADMIN explicitly approve, ADMIN can confirm logical removal. Visitors see only reviewed records. Edits reset review and logout clears private draft state. This is functional for manual sourced records; no real population figures were imported. See [API and limits](api/population.md).

## History, landmarks and heritage

Agriculture & economy and Facilities are also connected as sourced, reviewed collections. Contributors can add/edit, reviewers/admins approve, and admins confirm removal. Facilities optionally support coordinates. Saving/reloading one collection refreshes only that collection; each panel keeps its pagination. No economy/facility facts were automatically seeded. See [API](api/economy-facilities.md).

Every village detail also contains Historical events, Landmarks and Heritage & traditions, with source-backed draft forms, collection-specific dates/categories/coordinates, review/removal confirmations, reload and pagination. Visitors see approved content only. Independent guest/browser tests cover all three review/edit cycles, BCE display, coordinate feedback, escaped content, mobile layout and clearing drafts on logout. No production content was invented or seeded. See [knowledge API](api/knowledge.md).
