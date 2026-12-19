// End-to-end test fixtures: start the server, sandbox and API calls.
import { test as base, expect, type Page } from '@playwright/test';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const bin = path.join(root, 'target', 'debug', process.platform === 'win32' ? 'clearsweep.exe' : 'clearsweep');

export interface ServerInfo {
  url: string;
  origin: string;
  token: string;
  dir: string;
}

export function resetSandbox(dir: string): void {
  const r = spawnSync(bin, ['dev-fixture', dir], { encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`dev-fixture failed (${r.status}): ${r.stderr}\nBuild the CLI with: cargo build -p sweep-cli --features testutil`);
  }
}

export async function callApi<T = unknown>(server: ServerInfo, method: string, params: unknown = {}): Promise<T> {
  const res = await fetch(`${server.origin}/api/call`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Sweep-Token': server.token },
    body: JSON.stringify({ callId: `t-${Math.random()}`, method, params }),
  });
  const lines = (await res.text()).split('\n').filter(Boolean).map((l) => JSON.parse(l) as { type: string; value?: unknown; error?: { message: string } });
  const last = lines[lines.length - 1];
  if (!last || last.type === 'error') throw new Error(`${method} failed: ${last?.error?.message ?? 'no result'}`);
  return last.value as T;
}

export interface StartedServer {
  info: ServerInfo;
  stop: () => Promise<void>;
  child: ChildProcess;
}

export async function startServer(args: string[] = ['--no-exit-on-idle']): Promise<StartedServer> {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'clearsweep-e2e-'));
  const empty = path.join(tmp, 'empty-path');
  const dirs = {
    HOME: path.join(tmp, 'home'),
    XDG_CONFIG_HOME: path.join(tmp, 'home', '.config'),
    XDG_CACHE_HOME: path.join(tmp, 'home', '.cache'),
    XDG_DATA_HOME: path.join(tmp, 'home', '.local', 'share'),
    CLEARSWEEP_ROOT: path.join(tmp, 'root'),
    CLEARSWEEP_DATA_DIR: path.join(tmp, 'data'),
    TMPDIR: path.join(tmp, 'root', 'tmp'),
  };
  for (const d of Object.values(dirs)) mkdirSync(d, { recursive: true });
  mkdirSync(empty, { recursive: true });
  resetSandbox(tmp);
  const sandboxEnv = { ...dirs, PATH: empty, CLEARSWEEP_FAKE_PROCESSES: '', CLEARSWEEP_TEST_IGNORE_CTIME: '1' };

  const child: ChildProcess = spawn(
    bin,
    ['ui', '--no-open', ...args, '--port', '0', '--print-url'],
    { env: { ...process.env, ...sandboxEnv }, stdio: ['ignore', 'pipe', 'pipe'] },
  );

  let stderr = '';
  child.stderr?.on('data', (d: Buffer) => (stderr += d.toString()));

  const url = await new Promise<string>((resolve, reject) => {
    let out = '';
    const timer = setTimeout(() => reject(new Error(`clearsweep did not print a URL in time. stderr: ${stderr}`)), 15_000);
    child.stdout?.on('data', (d: Buffer) => {
      out += d.toString();
      const m = /ClearSweep running at (http:\/\/\S+)/.exec(out);
      if (m?.[1]) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`clearsweep exited early (code ${code}). stderr: ${stderr}`));
    });
  });

  const u = new URL(url);
  const info: ServerInfo = { url, origin: u.origin, token: u.searchParams.get('t') ?? '', dir: tmp };
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise<void>((r) => child.once('exit', () => r()));
      child.kill('SIGTERM');
      const t = setTimeout(() => child.kill('SIGKILL'), 3000);
      await exited;
      clearTimeout(t);
    }
    rmSync(tmp, { recursive: true, force: true });
  };
  return { info, stop, child };
}

export interface Sandbox {
  dir: string;
  home: string;
  chromeCache: (profile?: string) => string;
  chromeData: (profile?: string) => string;
}

interface TestOptions {
  allowHttpStatuses: number[];
}

interface TestFixtures {
  sandbox: Sandbox;
  app: Page;
  consoleErrors: string[];
}

interface WorkerFixtures {
  server: ServerInfo;
}

export const test = base.extend<TestFixtures & TestOptions, WorkerFixtures>({
  allowHttpStatuses: [[], { option: true }],

  server: [
    async ({}, use) => {
      const { info, stop } = await startServer();
      try {
        await use(info);
      } finally {
        await stop();
      }
    },
    { scope: 'worker' },
  ],

  consoleErrors: [
    async ({ page, allowHttpStatuses }, use) => {
      const errors: string[] = [];
      const allowed = (text: string) =>
        allowHttpStatuses.some((s) => text.includes(`status of ${s}`)) ||
        (allowHttpStatuses.includes(0) && text.includes('net::ERR_'));
      page.on('console', (m) => {
        if (m.type() === 'error' && !allowed(m.text())) errors.push(`console.error: ${m.text()}`);
      });
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('response', (r) => {
        if (r.status() >= 400 && !allowHttpStatuses.includes(r.status())) errors.push(`http ${r.status()}: ${r.url()}`);
      });
      await use(errors);
      expect(errors, 'no console errors / page errors').toEqual([]);
    },
    { auto: true },
  ],

  sandbox: async ({ server }, use) => {
    resetSandbox(server.dir);
    const home = path.join(server.dir, 'home');
    await use({
      dir: server.dir,
      home,
      chromeCache: (p = 'Default') => path.join(home, '.cache', 'google-chrome', p),
      chromeData: (p = 'Default') => path.join(home, '.config', 'google-chrome', p),
    });
  },

  app: async ({ page, server, sandbox }, use) => {
    void sandbox;
    await page.goto(server.url);
    await expect(page.getByTestId('tab-home')).toBeVisible();
    await use(page);
  },
});

export { expect };

export async function noHorizontalScroll(page: Page): Promise<{ scrollWidth: number; innerWidth: number }> {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
}
