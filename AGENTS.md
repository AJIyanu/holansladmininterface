# HolanSL frontend instructions

Read the [primary backend AGENTS.md](../holansl_backend/AGENTS.md) for shared
project rules. That file is authoritative for workflow, backend contracts and
cross-project policy. Read each entry point once; do not recurse between them.
Keep one AGENTS.md in this repository.

## Frontend standards

- Render all select fields with the shared shadcn `Select` from
  `@/components/ui/select`. Select triggers use `bg-white/30 backdrop-blur-md`.

- Keep full item references (`invoice-reference.serial-number`) in app/code for
  precise internal referencing. Client-facing invoice previews, PDFs and email
  attachments show only each item's S/N (1, 2, 3, …), alongside its description.
  The invoice number itself remains visible in the document metadata.

- Read [architecture](docs/ARCHITECTURE.md), [branding](docs/BRANDING.md),
  [UI standards](docs/UI_STANDARDS.md) and [verification](docs/DEVELOPMENT.md).
- Consult the backend [app/API docs](../holansl_backend/docs/apps/README.md) for
  contracts and [security policy](../holansl_backend/docs/SECURITY.md) for access.
- Existing CRM frontend references remain under docs/crm-frontend/. Current code
  and these approved standards take precedence over stale examples there.

## Working rules

- Present a plan and wait for approval, then edit files directly. No copy/paste
  implementation or Bash scaffolding is required.
- Backend precedes dependent frontend work. Reading the backend is allowed;
  modifying it requires explicit permission for both repositories.
- Preserve Party-based CRM, built tasks, account routes, authentication helpers,
  HTTP-only cookies and single refresh/retry behaviour.
- Use Server Components for initial data/access checks; isolate interactive UI.
  Use authenticated server helpers/Server Actions/protected Route Handlers, not
  authenticated browser-to-Django calls.
- Internal application navigation must use Next.js `Link`, not raw anchors or
  `window.location`. Action controls must use the shared shadcn `Button`, not raw
  button elements. Button-styled internal navigation must use `Button asChild`
  with `Link`. Retain semantic anchors for external URLs, downloads, `mailto:`
  and `tel:` links.
- Use backend-provided permissions for UI visibility; never treat UI hiding or
  mobile restrictions as backend authorization.
- Use approved semantic theme tokens and typography. Do not introduce unrelated
  UK identity/content or make unapproved logo/theme redesigns.
- All internal links must use Next.js `Link`. Button-styled internal navigation
  must use the shared shadcn `Button` with `asChild` and `Link`; all other action
  controls must also use the shared shadcn `Button`.
- Use human-readable names for folders, files, routes, breadcrumbs and page
  naming. Prefer a display name or a stable unique property, optionally combined
  with a meaningful sub-level; do not use UUIDs as names. If an existing API
  contract requires an opaque UUID identifier, keep it only as the data value
  needed by that contract, explain why it is unavoidable, and request approval
  before introducing any new UUID-based naming convention.
- Buttons that start asynchronous work must immediately show a loading state and
  remain disabled until completion to prevent repeated submissions. Purely local
  controls such as carousel navigation, tabs and quantity increments are exempt.
- Every new page route must include a colocated `loading.tsx` skeleton. Protected
  or remotely loaded media must show a skeleton until it loads or fails.
- Retain tablet/desktop-only sensitive account mutations, compact/full mobile
  security tables, viewport-bound dialogs, scoped forms and confirmation flows.
- Use pnpm, Prettier, ESLint and TypeScript checks. Declare dependencies in
  package.json/pnpm-lock.yaml and report additions/upgrades with reasons.
- For each added, changed or corrected feature, append a timestamped entry to
  DEVELOPMENT_LOG.local.md according to the shared
  [logging standard](../holansl_backend/docs/DEVELOPMENT_LOGGING.md).
  This file must remain ignored and untracked.
