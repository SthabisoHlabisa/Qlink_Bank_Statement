# QlinkAutomation

Playwright suite for the Qlink (Ensemble Management Portal) disbursements
flows, arranged as a Page Object Model project.

## Layout

```
config/          env loading + credentials/URL/SFTP accessors (no page objects)
pages/           page objects, grouped by feature area
  Login/           LoginPage lives here (kept at pages/LoginPage.ts)
  Disbursements/   production config, diagram, message viewer, visual trace
  Infrastructure/  portal shell + SQL tool screens
fixtures/       extended Playwright `test` (page objects injected as fixtures)
utils/          screen-agnostic helpers
tests/          *.spec.ts only, grouped by feature area
archive/        superseded specs and placeholders, not collected by Playwright
```

## Dependency direction

```
tests  ->  fixtures  ->  pages  ->  config
```

Nothing points back up. `pages/` must never import from `tests/`, and no
selector or credential literal lives in a spec.

## Current state

The restructure moved and added folders only — no file contents were changed,
and no selector, method, or test logic was touched. All 5 specs still collect
(15 tests across 3 browser projects).

`LoginPage` is fully modelled. The Disbursement specs still drive the portal
through inline locators; `pages/Disbursements/README.md` records the intended
class split, and `pages/Infrastructure/README.md` does the same for the portal
shell. Extraction is left to you so the behaviour changes land as reviewable
commits rather than hidden inside a reorganisation.

## Conventions

- One page object per screen, taking `Page` in the constructor.
- Selectors live in `private get` accessors, never inline in actions.
- Actions are named for intent (`login()`, `selectNamespace()`).
- URLs and credentials come from `config/credentials.ts` (`.env`, never hardcoded).
- Re-export new page objects from `pages/index.ts`.

## Commands

```bash
npx playwright test                          # everything
npx playwright test tests/Disbursements      # one feature area
npx playwright test --ui                     # inspector
npx playwright show-report                    # last HTML report
```
# Qlink_Bank_Statement
