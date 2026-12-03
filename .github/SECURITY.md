# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| latest `main` | yes |
| tagged releases | yes (latest tag) |
| older tags | no |

## Reporting a vulnerability

Do **not** open a public issue for a security problem.

Use GitHub's **Report a vulnerability** (Security → Advisories) on this
repository, or contact the maintainer (@k0v3R) privately.

Please include:

- what an attacker can do,
- how to reproduce (steps or a sample `.md` — the viewer and `mdimg://` loader
  are the interesting surfaces),
- affected commit or release.

## Scope notes

Markdown Viewer is a local desktop app. It reads and writes local `.md`/`.markdown`
files, renders relative images through a custom `mdimg://` protocol restricted
to drive-absolute paths with an image extension, and hands `http(s)`,
`mailto:` and `tel:` URLs to the OS. There is no telemetry, no auto-update and
no network listener.

Out of scope: social engineering of the user into opening a malicious file,
and issues in upstream Chromium/Electron that are not specific to this app
(report those to [Electron](https://github.com/electron/electron) unless they
need a local mitigation here).
