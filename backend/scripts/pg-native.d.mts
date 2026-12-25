export interface StagedNativeBinaries {
  nativeDir: string;
  initdb: string;
  pgCtl: string;
  postgres: string;
  version: string;
}

export function getLocalPgAppRoot(): string;

export function ensureStagedNativeBinaries(
  backendDir: string,
  appRoot?: string,
): StagedNativeBinaries;
