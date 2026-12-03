/**
 * Build icon assets from the vector source src/assets/app-icon.svg:
 *   build/icon.ico          multi-size ICO (exe / window / file associations)
 *   src/assets/app-icon-32.png  title bar icon
 * The SVG is rasterized by Chromium inside a hidden window (no extra deps).
 * Run: npx electron scripts/make-icons.js
 */
const { app, BrowserWindow } = require("electron");
const { mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const root = join(__dirname, "..");
const SIZES = [256, 128, 64, 48, 32, 16];

/** Multi-size PNG-in-ICO container. */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  const datas = [];
  let offset = 6 + 16 * images.length;
  for (const { size, buffer } of images) {
    const entry = Buffer.alloc(16);
    const dimension = size >= 256 ? 0 : size; // 0 means 256
    entry[0] = dimension;
    entry[1] = dimension;
    entry[2] = 0; // palette
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    datas.push(buffer);
    offset += buffer.length;
  }
  return Buffer.concat([header, ...entries, ...datas]);
}

app.whenReady().then(async () => {
  mkdirSync(join(root, "build"), { recursive: true });

  const svg = readFileSync(join(root, "src", "assets", "app-icon.svg"), "utf8");
  const dataUrl = "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");

  const win = new BrowserWindow({ show: false });
  await win.loadURL("data:text/html,<body></body>");
  const dataUrls = await win.webContents.executeJavaScript(
    `(async () => {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("svg load failed"));
        img.src = ${JSON.stringify(dataUrl)};
      });
      const sizes = ${JSON.stringify(SIZES)};
      return sizes.map((s) => {
        const canvas = document.createElement("canvas");
        canvas.width = s;
        canvas.height = s;
        canvas.getContext("2d").drawImage(img, 0, 0, s, s);
        return canvas.toDataURL("image/png");
      });
    })()`,
  );
  await win.destroy();

  const buffers = dataUrls.map((url) => Buffer.from(url.split(",")[1], "base64"));
  writeFileSync(
    join(root, "build", "icon.ico"),
    buildIco(SIZES.map((size, i) => ({ size, buffer: buffers[i] }))),
  );
  writeFileSync(join(root, "src", "assets", "app-icon-32.png"), buffers[SIZES.indexOf(32)]);
  console.log("icons built from app-icon.svg: build/icon.ico, src/assets/app-icon-32.png");
  app.exit(0);
});
