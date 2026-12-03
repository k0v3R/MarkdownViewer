# Markdown Viewer

A simple `.md` viewer for Windows: the classic Notepad shell wrapped around a markdown preview that replicates the ZCode viewer.

## Language

**Document**:
A piece of text open in the app — saved or unsaved — with its own mode, dirty state, encoding and line endings.
_Avoid_: File, buffer

**Tab**:
The window slot that presents one Document; several Tabs can be open at once.
_Avoid_: Page, pane

**Mode**:
How a Document is presented: **Preview** (rendered markdown) or **Edit** (plain text, classic Notepad).
_Avoid_: View mode

**Dirty**:
A Document whose buffer differs from its last saved state; shown as `*` in the window title.
_Avoid_: Unsaved, modified

**Open conflict**:
An open request hitting a Tab that already holds the path — resolved by reload, confirm-first, or ignoring the duplicate.

**Save conflict**:
Disk content having changed outside the app since the Document's recorded state; the user picks Overwrite, Reload or Cancel.

**Encoding**:
The on-disk byte representation of a Document: UTF-8, UTF-8 BOM, UTF-16 LE/BE or ANSI (Windows-1252), with its line endings.

**Session**:
App-level window settings (bounds, theme, word wrap, status bar, zoom, last opened file, recent files list) persisted between launches.
_Avoid_: Preferences, settings

**Anchor**:
A `#heading` link target inside a Document, addressed by the heading's slug.
_Avoid_: Bookmark

**Code field**:
A fenced code block in Preview: a rounded background-coloured card with a header (language chip, wrap/copy actions) and a highlighted body. Mermaid fields use the same component with ZCode's transparent, borderless override, no chip, and a preview action.
_Avoid_: Code snippet, text block

**Language chip**:
The colored file icon plus lowercase language label in a Code field header; resolved through the ZCode icon chain (language → representative filename → stem/well-known name → extension → material icon).
_Avoid_: Language badge, tag

**Activity scrollbar**:
The viewer pane's scrollbar: its thumb is transparent at rest and fades in while scrolling or when the pointer nears the bar, darkening on hover and drag.
_Avoid_: Auto-hide scrollbar, overlay scrollbar

**Virtual scrollbar**:
The table's hover-only horizontal scrollbar under the frame, driven by JS instead of the native bar; it exists only while the table overflows and sticks to the viewport bottom for tall tables.
_Avoid_: Custom scrollbar, fake scrollbar

**Gallery**:
Two or more images in one paragraph rendered as a responsive row of fixed-height thumbnails instead of full-size images. Image-only lines separated by blank lines are joined into one paragraph first (ZCode's rule); any real text between them keeps them ordinary paragraphs.
_Avoid_: Image grid, carousel

**Lightbox**:
The full-window image preview: blurred app-background overlay, pan/zoom, previous/next within the image's Gallery (a standalone image has no navigation), download and close.
_Avoid_: Image modal, zoom view
