import { fsFailureState } from "./fake-fs-state";

type FsModule = typeof import("node:fs");

function errnoError(code: string, message: string): NodeJS.ErrnoException {
  const error = new Error(message) as NodeJS.ErrnoException;
  error.code = code;
  return error;
}

/**
 * Wraps the real node:fs: pass-through unless a failure switch in
 * fake-fs-state matches, so tests can inject realistic write/rename
 * failures against real files on disk.
 */
export function build(importOriginal: () => Promise<FsModule>): Promise<FsModule> {
  return importOriginal().then((actual) => ({
    ...actual,
    writeFileSync(path: unknown, data: unknown, ...rest: unknown[]): void {
      if (fsFailureState.failTmpWrites && String(path).endsWith(".tmp")) {
        throw errnoError("ENOSPC", "ENOSPC: no space left on device, write");
      }
      Reflect.apply(actual.writeFileSync, actual, [path, data, ...rest]);
    },
    renameSync(from: unknown, to: unknown): void {
      if (fsFailureState.failRenameTo && String(to) === fsFailureState.failRenameTo) {
        throw errnoError("EPERM", `EPERM: operation not permitted, rename '${from}' -> '${to}'`);
      }
      actual.renameSync(String(from), String(to));
    },
  })) as Promise<FsModule>;
}
