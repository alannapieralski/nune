import { existsSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { PAGE_FIXTURES } from './paths.js';

const OK = 200;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const SERVER_ERROR = 500;
const REDESIGN = '\n.box{height:1400px;background:#a30;}';
const SESSION_COOKIE = 'SESSabc=1; Path=/';

function readFixture(name: string) {
  return readFileSync(join(PAGE_FIXTURES, name), 'utf8');
}

class TestSite {
  url = '';
  isRedesigned = false;
  isBroken = false;
  requestedPaths: string[] = [];
  socketHosts: string[] = [];
  private flakyVisits = 0;
  private readonly server = createServer((request, response) => this.respond(request, response));

  async start(): Promise<this> {
    await new Promise<void>((ready) => {
      this.server.listen(0, '127.0.0.1', ready);
    });

    this.server.on('upgrade', (request, socket) => {
      this.socketHosts.push(request.headers.host?.split(':')[0] ?? '');
      socket.destroy();
    });

    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;

    return this;
  }

  stop(): void {
    this.server.closeAllConnections();
    this.server.close();
  }

  private sendStylesheet(send: (status: number, type: string, body: string) => void): void {
    let styles = readFixture('layout.css');

    if (this.isRedesigned) {
      styles += REDESIGN;
    }

    send(OK, 'text/css', styles);
  }

  private statusOfAccount(request: IncomingMessage): number {
    if (request.headers.cookie?.includes('SESSabc')) {
      return OK;
    }

    return FORBIDDEN;
  }

  private statusOfFlakyVisit(): number {
    this.flakyVisits += 1;

    if (this.flakyVisits === 1) {
      return SERVER_ERROR;
    }

    return OK;
  }

  private respond(request: IncomingMessage, response: ServerResponse): void {
    if (this.isBroken) {
      request.socket.destroy();

      return;
    }

    const { pathname } = new URL(request.url ?? '/', this.url);

    this.requestedPaths.push(pathname);

    function send(status: number, type: string, body: string, headers = {}) {
      response.writeHead(status, {
        'content-type': type,
        ...headers,
      }).end(body);
    }

    const page = `${pathname.slice(1)}.html`;

    if (pathname === '/layout.css') {
      return this.sendStylesheet(send);
    }

    if (pathname === '/login') {
      return send(OK, 'text/html', readFixture('clean.html'), {
        'set-cookie': SESSION_COOKIE,
      });
    }

    if (pathname === '/account') {
      return send(this.statusOfAccount(request), 'text/html', readFixture('clean.html'));
    }

    if (pathname === '/flaky') {
      return send(this.statusOfFlakyVisit(), 'text/html', readFixture('clean.html'));
    }

    if (existsSync(join(PAGE_FIXTURES, page))) {
      return send(OK, 'text/html', readFixture(page));
    }

    send(NOT_FOUND, 'text/plain', 'not found');
  }
}

/** A URL on this machine that nothing listens to. */
async function unusedUrl(): Promise<string> {
  const site = await new TestSite().start();

  site.stop();

  return site.url;
}

export {
  TestSite,
  unusedUrl,
};
