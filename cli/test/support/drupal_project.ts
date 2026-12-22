import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DrupalConfig } from '../../src/stacks/drupal/config_types.js';
import { FAKE_DRUSH, makeTempDir } from './paths.js';
import { TestProject } from './project.js';

type DrushResponse = {
  stdout?: string;
  stderr?: string;
  exitCode?: number;
};

const HEALTHY_SITE: Record<string, DrushResponse> = {
  status: {
    stdout: '{"bootstrap":"Successful","drupal-version":"11.4.0"}',
  },
};

class DrupalProject extends TestProject {
  private readonly drushState = makeTempDir();
  private responses = HEALTHY_SITE;

  constructor(config: Partial<DrupalConfig> = {}) {
    super({
      type: 'drupal',
      container: '',
      ...config,
    });

    const drush = this.write('vendor/bin/drush', `#!/bin/sh\nexec node ${FAKE_DRUSH} ${this.drushState} "$@"\n`);

    chmodSync(drush, 0o755);
    this.write('.gitignore', 'vendor\n');
    this.commit('drush');
    this.setActiveConfig({});
    this.drushAnswers({});
  }

  drushAnswers(responses: Record<string, DrushResponse>): void {
    this.responses = {
      ...this.responses,
      ...responses,
    };

    this.saveState('responses.json', this.responses);
  }

  failFixtures(failure: {
    failCreate?: string;
    failRemove?: string;
    usedBy?: Record<string, string>;
  }): void {
    this.saveState('entities.json', failure);
  }

  setActiveConfig(files: Record<string, string>): void {
    const activeConfig = join(this.drushState, 'active-config');

    rmSync(activeConfig, {
      recursive: true,
      force: true,
    });

    mkdirSync(activeConfig, {
      recursive: true,
    });

    for (const [name, content] of Object.entries(files)) {
      writeFileSync(join(activeConfig, name), content);
    }
  }

  drushCalls(): string[] {
    const log = join(this.drushState, 'calls.log');

    if (!existsSync(log)) {
      return [];
    }

    const calls = readFileSync(log, 'utf8').trim();

    return calls.split('\n');
  }

  private saveState(name: string, state: object): void {
    writeFileSync(join(this.drushState, name), JSON.stringify(state));
  }
}

export {
  DrupalProject,
};
