import { request as httpRequest, type IncomingMessage } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { ERROR_TEXT_LENGTH } from '../../../canon/core/limits.js';
import { allowsAnyCertificate } from '../../../canon/core/project/config.js';
import type { ProjectConfig } from '../../../canon/core/project/config_types.js';
import { COMPOSER_INSTALL_FIX, type EnvCheck } from './env_check.js';

type SiteResponse = {
  status: number;
  fatalError?: string;
};

const TIMEOUT_MS = 30_000;
const FIRST_SERVER_ERROR = 500;
const PHP_FATAL_ERROR = /(?:<b>Fatal error<\/b>:|^(?:PHP )?Fatal error:)[^\n]*/m;
const HTML_TAG = /<[^>]+>/g;

function findFatalError(body: string): string | undefined {
  const [fatalError] = PHP_FATAL_ERROR.exec(body) ?? [];

  return fatalError?.replace(HTML_TAG, '').slice(0, ERROR_TEXT_LENGTH);
}

function readResponse(response: IncomingMessage, done: (result: SiteResponse | null) => void): void {
  let body = '';

  response.setEncoding('utf8');

  response.on('data', (chunk) => {
    body += chunk;
  });

  response.on('error', () => done(null));

  response.on('end', () => done({
    status: response.statusCode ?? 0,
    fatalError: findFatalError(body),
  }));
}

/** Requests a page, and gives null when the site does not answer. */
function requestSite(url: string, canUseAnyCertificate: boolean): Promise<SiteResponse | null> {
  let send = httpRequest;

  if (url.startsWith('https:')) {
    send = httpsRequest;
  }

  const options = {
    timeout: TIMEOUT_MS,
    rejectUnauthorized: !canUseAnyCertificate,
  };

  return new Promise((done) => {
    const request = send(url, options, (response) => readResponse(response, done));

    request.on('timeout', () => request.destroy());
    request.on('error', () => done(null));
    request.end();
  });
}

function describeResponse(baseUrl: string, { status, fatalError }: SiteResponse): string {
  const answered = `${baseUrl} returned ${status}`;

  if (!fatalError) {
    return answered;
  }

  return `${answered}: ${fatalError}`;
}

async function checkSite(baseUrl: string, config: ProjectConfig): Promise<EnvCheck> {
  const response = await requestSite(baseUrl, allowsAnyCertificate(config));

  if (!response) {
    return {
      name: 'site',
      ok: false,
      detail: `${baseUrl} is not reachable`,
      fix: 'Start the local site',
    };
  }

  const detail = describeResponse(baseUrl, response);
  const isBroken = response.status >= FIRST_SERVER_ERROR || response.fatalError !== undefined;

  if (!isBroken) {
    return {
      name: 'site',
      ok: true,
      detail,
    };
  }

  return {
    name: 'site',
    ok: false,
    detail,
    fix: `Run ${COMPOSER_INSTALL_FIX}, then read the site log`,
  };
}

export {
  checkSite,
};
