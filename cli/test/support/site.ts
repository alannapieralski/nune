import { existsSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { PAGE_FIXTURES } from './paths.js';

const REDESIGN = '\n.box{height:1400px;background:#a30;}';
const SESSION_COOKIE = 'SESSabc=1; Path=/';

const readFixture = (name: string) => readFileSync(join(PAGE_FIXTURES, name), 'utf8');

/** A local site that serves test/fixtures/<name>.html at /<name>. */
export class TestSite {
  url = '';
  isRedesigned = false;
  private flakyVisits = 0;
  private readonly server = createServer((request, response) => this.respond(request, response));

  async start(): Promise<this> {
    await new Promise<void>((ready) => {
      this.server.listen(0, '127.0.0.1', ready);
    });
    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
    return this;
  }

  stop(): void {
    this.server.closeAllConnections();
    this.server.close();
  }

  private respond(request: IncomingMessage, response: ServerResponse): void {
    const { pathname } = new URL(request.url ?? '/', this.url);
    const send = (status: number, type: string, body: string, headers = {}) => {
      response.writeHead(status, { 'content-type': type, ...headers }).end(body);
    };
    const page = `${pathname.slice(1)}.html`;
    if (pathname === '/layout.css') return send(200, 'text/css', readFixture('layout.css') + (this.isRedesigned ? REDESIGN : ''));
    if (pathname === '/login') return send(200, 'text/html', readFixture('clean.html'), { 'set-cookie': SESSION_COOKIE });
    if (pathname === '/account') return send(request.headers.cookie?.includes('SESSabc') ? 200 : 403, 'text/html', readFixture('clean.html'));
    if (pathname === '/flaky') return send(this.flakyVisits++ === 0 ? 500 : 200, 'text/html', readFixture('clean.html'));
    if (existsSync(join(PAGE_FIXTURES, page))) return send(200, 'text/html', readFixture(page));
    send(404, 'text/plain', 'not found');
  }
}

/** A URL on this machine that nothing listens to. */
export async function unusedUrl(): Promise<string> {
  const site = await new TestSite().start();
  site.stop();
  return site.url;
}
