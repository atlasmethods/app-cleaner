// Mirrors `sweep_core::features::sysinfo` (serde camelCase).

export interface OsInfo {
  name: string;
  version: string;
  kernel: string;
  hostname: string;
  arch: string;
}

export interface CpuInfo {
  brand: string;
  cores: number;
  usage: number;
}

export interface MemoryInfo {
  total: number;
  used: number;
}

export interface DiskInfo {
  name: string;
  mount: string;
  total: number;
  available: number;
  fs: string;
}

export interface SysInfo {
  os: OsInfo;
  cpu: CpuInfo;
  memory: MemoryInfo;
  disks: DiskInfo[];
  uptimeSecs: number;
}

export const SYSINFO_GET = 'sysinfo.get';
