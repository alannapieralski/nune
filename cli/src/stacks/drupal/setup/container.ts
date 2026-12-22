import { existsSync } from 'node:fs';
import { join } from 'node:path';

const COMPOSE_FILES = ['docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml'];

/** The command prefix that runs something inside the project's container, or "" without one. */
function guessContainer(root: string): string {
  if (existsSync(join(root, '.ddev'))) {
    return 'ddev exec';
  }

  const hasComposeFile = COMPOSE_FILES.some((fileName) => existsSync(join(root, fileName)));

  if (hasComposeFile) {
    return 'docker compose exec -T web';
  }

  return '';
}

export {
  guessContainer,
};
