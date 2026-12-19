// Mirrors `sweep_core::features::restore` (serde camelCase).
export const RESTORE_METHODS = [
  'restore.list_points',
  'restore.create_point',
  'restore.delete_point',
  'restore.delete_old',
  'restore.restore',
  'restore.open_system_tool',
] as const;

export type RestoreMethod = (typeof RESTORE_METHODS)[number];

export type PointKind = 'windows-restore-point' | 'timeshift' | 'snapper' | 'tmutil' | 'clearsweep-backup';
export type BackupKind = 'registry' | 'config' | 'uninstall-entry' | 'drivers' | 'startup' | 'plugins';

export interface RestorePoint {
  id: string;
  description: string;
  createdAt: string | null;
  kind: PointKind;
  sizeBytes?: number;
  deletable: boolean;
  restorable: boolean;
  isNewest: boolean;
  note?: string;
  backupKind?: BackupKind;
}

export interface ListPointsResult {
  os: 'windows' | 'linux' | 'macos';
  supported: boolean;
  tool: string | null;
  tools: string[];
  hint: string | null;
  canCreate: boolean;
  canDeleteOld: boolean;
  canOpenSystemTool: boolean;
  needsAdmin: boolean;
  warnings: string[];
  points: RestorePoint[];
}

export interface OpResult {
  ok: boolean;
  message: string;
  throttled?: boolean;
  deleted?: number;
  remaining?: number;
}
