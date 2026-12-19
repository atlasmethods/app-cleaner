// System restore helpers: point labels, delete rules and messages.
import type { PointKind, RestorePoint } from '../api/restore';

export const KIND_LABEL: Record<PointKind, string> = {
  'windows-restore-point': 'Windows',
  timeshift: 'Timeshift',
  snapper: 'Snapper',
  tmutil: 'Time Machine',
  'clearsweep-backup': 'ClearSweep backup',
};

export function kindLabel(kind: PointKind): string {
  return KIND_LABEL[kind] ?? kind;
}

export function deleteBlockedReason(p: RestorePoint): string | null {
  if (p.deletable) return null;
  if (p.isNewest) return 'The most recent restore point cannot be deleted';
  if (p.kind === 'windows-restore-point') {
    return 'Windows can only delete restore points in bulk (use "Delete all but the most recent")';
  }
  return 'This restore point cannot be deleted';
}

export function backupKindLabel(p: RestorePoint): string {
  switch (p.backupKind) {
    case 'registry':
      return 'Registry backup';
    case 'config':
      return 'Configuration backup';
    case 'uninstall-entry':
      return 'Uninstall entry backup';
    case 'drivers':
      return 'Driver backup';
    case 'startup':
      return 'Startup item';
    case 'plugins':
      return 'Browser add-on';
    default:
      return 'Backup';
  }
}

export function restoreMessage(p: RestorePoint): string {
  switch (p.backupKind) {
    case 'startup':
      return 'The startup item is put back as it was. If a file with the same name already exists it is left alone.';
    case 'plugins':
      return 'The add-on is put back into its browser profile. The browser must be closed, and an add-on that is already installed is never replaced.';
    default:
      return 'The saved items are put back as they were. Changes made to them since then are overwritten.';
  }
}

export function restorablePoints(points: RestorePoint[]): RestorePoint[] {
  return points.filter((p) => p.restorable);
}

export function hasOlderWindowsPoints(points: RestorePoint[]): boolean {
  return points.filter((p) => p.kind === 'windows-restore-point').length > 1;
}

export function splitPoints(points: RestorePoint[]): { system: RestorePoint[]; backups: RestorePoint[] } {
  return {
    system: points.filter((p) => p.kind !== 'clearsweep-backup'),
    backups: points.filter((p) => p.kind === 'clearsweep-backup'),
  };
}

export function descriptionProblem(d: string): string | null {
  const t = d.trim();
  if (t.length === 0) return 'Enter a description';
  if (t.length > 200) return 'Use at most 200 characters';
  if (t.startsWith('-')) return 'The description cannot start with a dash';
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(t)) return 'The description cannot contain control characters';
  return null;
}
