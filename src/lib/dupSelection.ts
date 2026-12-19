// Selection rules of the duplicate finder.
import type { AutoSelectResult, DupGroup } from '../api/duplicates';

export type Selection = ReadonlySet<string>;

function selectedIn(group: DupGroup, sel: Selection): number {
  let n = 0;
  for (const f of group.files) if (sel.has(f.path)) n++;
  return n;
}

export interface GroupState {
  selected: number;
  total: number;
  atLimit: boolean;
  all: boolean;
}

export function groupState(group: DupGroup, sel: Selection): GroupState {
  const selected = selectedIn(group, sel);
  const total = group.files.length;
  return { selected, total, atLimit: selected === total - 1, all: selected >= total };
}

export function canSelect(group: DupGroup, sel: Selection, path: string): boolean {
  if (sel.has(path)) return true;
  return selectedIn(group, sel) < group.files.length - 1;
}

export function toggleFile(group: DupGroup, sel: Selection, path: string): Set<string> {
  const next = new Set(sel);
  if (next.has(path)) {
    next.delete(path);
  } else if (canSelect(group, sel, path)) {
    next.add(path);
  }
  return next;
}

export function keepOnly(group: DupGroup, sel: Selection, keep: string): Set<string> {
  const next = new Set(sel);
  for (const f of group.files) {
    if (f.path === keep) next.delete(f.path);
    else next.add(f.path);
  }
  return next;
}

export function fromAuto(groups: readonly DupGroup[], auto: AutoSelectResult): Set<string> {
  const byId = new Map(groups.map((g) => [g.groupId, g]));
  const out = new Set<string>();
  for (const a of auto.groups) {
    const g = byId.get(a.groupId);
    if (!g) continue;
    const listed = new Set(g.files.map((f) => f.path));
    const picked = a.selected.filter((p) => listed.has(p));
    if (picked.length >= g.files.length) continue;
    for (const p of picked) out.add(p);
  }
  return out;
}

export function blockedGroups(groups: readonly DupGroup[], sel: Selection): string[] {
  return groups.filter((g) => g.files.length > 0 && selectedIn(g, sel) >= g.files.length).map((g) => g.groupId);
}

export function canDelete(groups: readonly DupGroup[], sel: Selection): boolean {
  return selectedPaths(groups, sel).length > 0 && blockedGroups(groups, sel).length === 0;
}

export function selectedPaths(groups: readonly DupGroup[], sel: Selection): string[] {
  const out: string[] = [];
  for (const g of groups) for (const f of g.files) if (sel.has(f.path)) out.push(f.path);
  return out;
}

export function selectedBytes(groups: readonly DupGroup[], sel: Selection): number {
  let n = 0;
  for (const g of groups) for (const f of g.files) if (sel.has(f.path)) n += f.bytes;
  return n;
}

export function groupsTouched(groups: readonly DupGroup[], sel: Selection): number {
  return groups.filter((g) => selectedIn(g, sel) > 0).length;
}

export function removeFiles(groups: readonly DupGroup[], gone: ReadonlySet<string>): DupGroup[] {
  const out: DupGroup[] = [];
  for (const g of groups) {
    const files = g.files.filter((f) => !gone.has(f.path));
    if (files.length < 2) continue;
    const total = files.reduce((s, f) => s + f.bytes, 0);
    const max = files.reduce((m, f) => Math.max(m, f.bytes), 0);
    out.push({ ...g, files, wastedBytes: total - max });
  }
  return out;
}
