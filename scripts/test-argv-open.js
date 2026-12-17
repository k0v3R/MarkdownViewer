// Repro loop for the "file from argv may not open" race (ticket 07).
// Runs the built app (out/main) N times with a .md argument and checks that
// the renderer actually received the initial path.
//
// Usage: node scripts/test-argv-open.js [runs]   (default 20)
// Exit code 0 = every run opened the file.
const { spawn, execFileSync } = require("node:child_process");
const path = require("node:path");

const RUNS = Number(process.argv[2] ?? 20);
const ROOT = path.resolve(__dirname, "..");
const ELECTRON = path.join(ROOT, "node_modules", "electron", "dist", "electron.exe");
const APP = path.join(ROOT, "out", "main", "index.js");
const TARGET = path.join(ROOT, "tests", "fixtures", "sample.md");
const MARKER = process.env.OPEN_MARKER ?? "INITIAL_PATH_DELIVERED";

function runOnce(index) {
  return new Promise((resolve) => {
    const child = spawn(ELECTRON, [APP, TARGET], {
      cwd: ROOT,
      windowsHide: true,
      env: { ...process.env, ELECTRON_ENABLE_LOGGING: "1" },
    });
    let output = "";
    let opened = false;
    let deliveredPath = null;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      // The marker alone is not enough: the app once delivered its own entry
      // bundle (out/main/index.js) instead of the requested file. Assert on
      // the delivered path itself.
      const expected = path.resolve(TARGET).toLowerCase();
      const got = deliveredPath ? path.resolve(deliveredPath).toLowerCase() : null;
      const ok = opened && got === expected;
      try {
        // Kill the whole process tree so the next run starts a fresh instance
        // (the app holds a single-instance lock).
        if (process.platform === "win32") {
          execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
        } else {
          child.kill("SIGKILL");
        }
      } catch {
        /* already gone */
      }
      if (opened && got !== expected) {
        process.stdout.write(`  delivered: ${got ?? "(none)"}\n  expected:  ${expected}\n`);
      }
      resolve(ok);
    };
    const onData = (buf) => {
      output += buf.toString();
      if (!opened && output.includes(MARKER)) {
        // The marker line may straddle chunks, so scan the accumulated text.
        const line = output.split("\n").find((l) => l.includes(MARKER));
        deliveredPath = line?.slice(line.indexOf(MARKER) + MARKER.length).trim() || null;
        opened = true;
      }
      // Give the renderer a moment after delivery to render the tab.
      if (opened) setTimeout(finish, 500);
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("exit", () => finish());
    setTimeout(finish, 10000);
    void index;
  });
}

(async () => {
  let failures = 0;
  for (let i = 0; i < RUNS; i += 1) {
    const ok = await runOnce(i);
    if (!ok) failures += 1;
    process.stdout.write(`run ${i + 1}: ${ok ? "opened" : "NOT OPENED"}\n`);
    // Let the single-instance lock fully release between runs.
    await new Promise((r) => setTimeout(r, 400));
  }
  process.stdout.write(`\n${RUNS - failures}/${RUNS} runs opened the file\n`);
  process.exit(failures === 0 ? 0 : 1);
})();
