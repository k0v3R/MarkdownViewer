# Markdown Viewer

A simple markdown viewer for Windows: classic Notepad shell (Electron) with a ZCode-style markdown preview. Build & run instructions in [README.md](README.md).

## Repo layout

Root holds only tool-pinned files (npm, git, auto-discovered configs, license/notice files, agent docs); everything else lives in folders — rationale in [docs/adr/0001-repository-layout.md](docs/adr/0001-repository-layout.md). Process/IPC contracts: [docs/architecture.md](docs/architecture.md).

## Viewer fidelity

The preview must match ZCode's markdown viewer. Read [docs/architecture.md#viewer-rendering](docs/architecture.md#viewer-rendering) and [ADR-0002](docs/adr/0002-zcode-viewer-parity.md) before touching `src/viewer/` or `src/styles/viewer.css`. Do not hand-edit `src/assets/file-icons/` (1146 vendored material icons — the chain in `fileIcons.ts` decides which one is used), and keep the three scrollbar models separate (pane activity bar, 6px code-field bar, overflow-gated table bar). Compare against `npm run dev:renderer` with the `src/lib/sample.ts` fixture.

## Agent skills

### Issue tracker

Local markdown: specs and tickets live under `.scratch/<feature-slug>/` (spec.md + issues/NN-slug.md). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five canonical role strings (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `GLOSSARY.md` + `docs/adr/`. See `docs/agents/domain.md`.
