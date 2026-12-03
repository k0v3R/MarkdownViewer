/** Shared failure switches for the mocked node:fs used by tests/files.test.ts. */
export interface FsFailureState {
  /** When true, a writeFileSync onto any *.tmp path fails like a full disk. */
  failTmpWrites: boolean;
  /** When set, a renameSync onto exactly this path fails like a permission/sharing violation. */
  failRenameTo: string | null;
}

export const fsFailureState: FsFailureState = {
  failTmpWrites: false,
  failRenameTo: null,
};
