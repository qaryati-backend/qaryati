# Qaryati frontend

An English, left-to-right workspace served by the existing NestJS application at `http://localhost:3000/`.

## Run

Start Docker PostgreSQL, then run `npm run start:dev` from the inner `qaryati` directory. Open the root URL in a browser and choose **Sign in**. Use the administrator account created with `npm run auth:bootstrap`.

The frontend lives in `public/`: plain HTML, CSS and JavaScript. No additional frontend build or separate development server is needed. Run the backend from the project directory so the static-assets path resolves correctly. When deploying, include `public/` alongside `dist/` and the runtime dependencies. `npm run build` builds the backend; frontend files are served directly.

## Connected behavior

- Public governorate listing, bilingual search, sorting and pagination at `#governorates`; administrators can create governorates with audited database persistence. See `api/governorates.md`.

- Sign in through POST `/api/v1/auth/login` and load the current user through GET `/api/v1/auth/me`.
- Show the current account and role, with administrator-only account creation through POST `/api/v1/auth/users`.
- Show successfully created accounts for the current browser session only. This is not a complete user-directory listing; created accounts are persisted by the backend.
- Show request errors, validation errors, unavailable-server status and session expiry.
- Keep the token in JavaScript memory only. Refreshing the page signs the user out; signing out clears session state. Password fields clear after requests or dialog closure. No credentials or tokens are written to localStorage or sessionStorage.
- Escape server-provided text before rendering. UI role checks supplement backend authorization; they do not replace it.

## Prepared views

The overview, village directory, population, references, knowledge collections and change-history views provide responsive page structures and explicit connection states. The village page includes navigable Identity, Geography, Population, History, Heritage, Economy and Facilities tabs describing each record layer.

Village/source creation controls explain that their services are not connected. Search/filter controls remain disabled until the real directory API exists. Unknown totals use dashes, not fabricated counts. There is no sample village data masquerading as real records. Audit entries already exist for account creation; listing them is not yet implemented.

## Validation

Browser QA checked desktop and 390px mobile layouts, navigation, record tabs, dialogs, mocked login/account creation, sign-out and escaping server-provided account text. Auth HTTP integration tests use a separate real PostgreSQL database. The UI does not rely on external fonts, images or CDNs.

Next: implement village APIs using the existing governorate IDs, then connect directory search, pagination, detail views and create/edit forms.
