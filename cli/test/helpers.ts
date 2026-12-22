import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync as rf, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AddressInfo } from 'node:net';

const here = dirname(fileURLToPath(import.meta.url));
export const cliRoot = resolve(here, '..');
export const fixtures = join(here, 'fixtures');

let built = false;
export function ensureBuilt() {
  if (built) return;
  execFileSync('node', ['build.mjs'], { cwd: cliRoot, stdio: 'ignore' });
  built = true;
}

export const tmp = (p = 'nune-') => mkdtempSync(join(tmpdir(), p));

export interface RunResult { code: number; json: any; raw: string }

export function nune(args: string[], cwd: string, home: string, extraEnv: Record<string, string> = {}): Promise<RunResult> {
  ensureBuilt();
  return new Promise((ok) => {
    const c = spawn('node', [join(cliRoot, 'dist/nune.js'), ...args], {
      cwd, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NUNE_HOME: home, NUNE_CHROME_PATH: process.env.NUNE_CHROME_PATH || '/usr/bin/google-chrome', ...extraEnv },
    });
    let raw = '';
    c.stdout.on('data', (d) => { raw += d; });
    const t = setTimeout(() => c.kill('SIGKILL'), 240_000);
    c.on('close', (code) => {
      clearTimeout(t);
      let json: any = null;
      try { json = JSON.parse(raw); } catch { /* leave null */ }
      ok({ code: code ?? -1, json, raw });
    });
  });
}

export function writeConfig(home: string, name: string, yml: string) {
  mkdirSync(join(home, 'projects'), { recursive: true });
  writeFileSync(join(home, 'projects', `${name}.yml`), yml);
}

export function gitRepo(): string {
  const dir = tmp('nune-repo-');
  const g = (...a: string[]) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
  g('init', '-q', '-b', 'main');
  g('config', 'user.email', 't@example.com');
  g('config', 'user.name', 't');
  g('config', 'commit.gpgsign', 'false');
  writeFileSync(join(dir, 'README.md'), 'hi\n');
  g('add', '.');
  g('commit', '-q', '-m', 'init');
  return dir;
}

export interface Fixture { server: Server; base: string; setLayout(on: boolean): void }

export function startFixtureServer(): Promise<Fixture> {
  let layoutOn = false;
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const send = (code: number, type: string, body: string) => { res.writeHead(code, { 'content-type': type }); res.end(body); };
    const page = (f: string) => {
      try { return rf(join(fixtures, f), 'utf8'); } catch { return null; }
    };
    if (url.pathname === '/layout.css') {
      const css = page('layout.css') ?? '';
      return send(200, 'text/css', layoutOn ? css + '\n.box{height:400px;background:#a30;}' : css);
    }
    const map: Record<string, string> = {
      '/': 'clean.html', '/clean': 'clean.html', '/console-error': 'console-error.html', '/low-contrast': 'low-contrast.html',
      '/missing-image': 'missing-image.html', '/overflow': 'overflow.html', '/layout': 'layout.html', '/panel': 'panel.html',
    };
    const f = map[url.pathname];
    const html = f ? page(f) : null;
    if (html) return send(200, 'text/html', html);
    send(404, 'text/plain', 'not found');
  });
  return new Promise((ok) => {
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as AddressInfo).port;
      ok({ server, base: `http://127.0.0.1:${port}`, setLayout: (on) => { layoutOn = on; } });
    });
  });
}

