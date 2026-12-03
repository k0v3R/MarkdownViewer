<!-- Prefix the title with the area, e.g. "viewer: …", "editor: …", "main: …" -->

## What

<!-- What does this PR change? -->

## Why

<!-- Link the issue, or describe the motivation. -->

## How

<!-- Key implementation choices. If viewer CSS/behaviour changed, say how it
     was checked against `npm run dev:renderer` and ADR-0002. -->

## Checklist

- [ ] `npm run typecheck` passes
- [ ] `npm test` passes
- [ ] Viewer changes were compared against `npm run dev:renderer` / `src/lib/sample.ts`
- [ ] No hand edits to `src/assets/file-icons/`
- [ ] Docs updated if the change is user-visible (`README.md`, `docs/architecture.md`, ADR)
- [ ] `NOTICE.md` / `THIRD-PARTY-NOTICES.md` updated if dependencies or vendored material changed
