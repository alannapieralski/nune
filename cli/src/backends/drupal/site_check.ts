import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import type { ProjectConfig } from '../../core/config.js';
import type { EnvCheck } from './env.js';

type SiteResponse = { status: number; fatalError?: string };

const TIMEOUT_MS = 30_000;
const FIRST_SERVER_ERROR = 500;
const ERROR_LENGTH = 300;
const PHP_FATAL_ERROR = /(?:<b>Fatal error<\/b>:|^(?:PHP )?Fatal error:)[^\n]*/m;

const findFatalError = (body: string) =>
  PHP_FATAL_ERROR.exec(body)?.[0].replace(/<[^>]+>/g, '').slice(0, ERROR_LENGTH);

/** Requests a page, and gives null when the site does not answer. */
function requestSite(url: string, canUseAnyCertificate: boolean): Promise<SiteResponse | null> {
  const send = url.startsWith('https:') ? httpsRequest : httpRequest;
  return new Promise((done) => {
    const request = send(url, { timeout: TIMEOUT_MS, rejectUnauthorized: !canUseAnyCertificate }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => {
        body += chunk;
      });
      response.on('error', () => done(null));
      response.on('end', () => done({ status: response.statusCode ?? 0, fatalError: findFatalError(body) }));
    });
    request.on('timeout', () => request.destroy());
    request.on('error', () => done(null));
    request.end();
  });
}

export async function checkSite(baseUrl: string, config: ProjectConfig): Promise<EnvCheck> {
  const response = await requestSite(baseUrl, config.ignoreHttpsErrors === true);
  if (!response) return { name: 'site', ok: false, detail: `${baseUrl} is not reachable`, fix: 'Start the local site' };
  const { status, fatalError } = response;
  const detail = `${baseUrl} returned ${status}${fatalError ? `: ${fatalError}` : ''}`;
  const isBroken = status >= FIRST_SERVER_ERROR || fatalError !== undefined;
  if (!isBroken) return { name: 'site', ok: true, detail };
  return { name: 'site', ok: false, detail, fix: 'Run composer install in the container, then read the site log' };
}
