// Diagnostic: load an mdimg:// image inside a real BrowserWindow <img>,
// exactly how the viewer loads it. Run: npx electron scripts/test-mdimg.js
const { app, BrowserWindow, protocol } = require("electron");
const { existsSync, statSync } = require("node:fs");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

// Build the fixture URL from this script's location, so it works from any checkout.
const FIXTURE_IMAGE = join(__dirname, "..", "tests", "fixtures", "test-image.png");
// mdimg://local/<encoded path>: path segments percent-encoded ("D:" -> "D%3A").
const MDIMG_URL = "mdimg://local/" + FIXTURE_IMAGE.split("\\").map(encodeURIComponent).join("/");

const IMAGE_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp", ".ico", ".avif",
]);

protocol.registerSchemesAsPrivileged([
  { scheme: "mdimg", privileges: { standard: true, secure: true, stream: true } },
]);

app.whenReady().then(async () => {
  protocol.handle("mdimg", (request) => {
    try {
      const url = new URL(request.url);
      const rawPath = decodeURIComponent(url.pathname.replace(/^\//, ""));
      console.log("HANDLER REQUEST:", request.url, "->", JSON.stringify(rawPath));
      if (!/^[A-Za-z]:[\\/]/.test(rawPath)) {
        return new Response("Bad path", { status: 400 });
      }
      const ext = rawPath.slice(rawPath.lastIndexOf(".")).toLowerCase();
      if (!IMAGE_EXTENSIONS.has(ext) || !existsSync(rawPath) || !statSync(rawPath).isFile()) {
        return new Response("Not found", { status: 404 });
      }
      return net_fetch(pathToFileURL(rawPath).toString());
    } catch (error) {
      console.log("HANDLER ERROR:", error);
      return new Response("Bad request", { status: 400 });
    }
  });

  const { net } = require("electron");
  const net_fetch = net.fetch;

  const win = new BrowserWindow({ show: false });
  await win.loadURL("data:text/html,<body></body>");
  const result = await win.webContents.executeJavaScript(
    `new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve("LOADED " + img.naturalWidth + "x" + img.naturalHeight);
      img.onerror = (e) => resolve("ERROR");
      img.src = "${MDIMG_URL}";
      setTimeout(() => resolve("TIMEOUT"), 5000);
    })`,
  );
  console.log("RENDERER IMG RESULT (host form):", result);

  // Also verify how the URL is parsed by Chromium (host/path normalization).
  const parsed = await win.webContents.executeJavaScript(
    `(() => { try { const u = new URL("${MDIMG_URL}"); return u.protocol + " host=" + u.hostname + " path=" + u.pathname; } catch (e) { return "PARSE ERROR " + e.message; } })()`,
  );
  console.log("RENDERER URL PARSE (host form):", parsed);

  app.exit(0);
});
