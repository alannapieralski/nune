import { appendFileSync, cpSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [stateDir, ...args] = process.argv.slice(2);
const [command] = args;

function readState(name, fallback) {
  const file = join(stateDir, name);

  if (!existsSync(file)) {
    return fallback;
  }

  return JSON.parse(readFileSync(file, 'utf8'));
}

function print(tag, data) {
  return process.stdout.write(`\nNUNE_${tag}:${JSON.stringify(data)}\n`);
}

function removeUnused(specs, usedBy) {
  const present = new Set(specs.map(({ name }) => name));

  for (const { name, uuid } of specs) {
    if (present.has(usedBy[name])) {
      print('ERROR', {
        message: `${name} is in use`,
      });

      continue;
    }

    present.delete(name);

    print('REMOVED', {
      uuid,
    });
  }
}

function runEntityScript() {
  const script = readFileSync(0, 'utf8');
  const specs = JSON.parse(Buffer.from(/base64_decode\('([^']*)'\)/.exec(script)[1], 'base64').toString());
  const { failCreate, failRemove, usedBy = {} } = readState('entities.json', {});
  const isRemoval = script.includes('NUNE_REMOVED');

  if (isRemoval && failRemove) {
    return print('ERROR', {
      message: failRemove,
    });
  }

  if (isRemoval) {
    return removeUnused(specs, usedBy);
  }

  for (const { name, type } of specs) {
    print('CREATED', {
      name,
      type,
      id: '1',
      uuid: `uuid-${name}`,
      url: null,
    });

    if (type === 'node') {
      print('URL', {
        name,
        url: `/${name}`,
      });
    }
  }

  if (failCreate) {
    return print('ERROR', {
      message: failCreate,
    });
  }

  print('DONE', {});
}

appendFileSync(join(stateDir, 'calls.log'), `${args.join(' ')}\n`);

const response = readState('responses.json', {})[command];

if (response) {
  process.stdout.write(response.stdout ?? '');
  process.stderr.write(response.stderr ?? '');
  process.exitCode = response.exitCode ?? 0;
} else if (command === 'config:export') {
  const destination = args.find((arg) => arg.startsWith('--destination=')).split('=')[1];

  cpSync(join(stateDir, 'active-config'), destination, {
    recursive: true,
  });
} else if (command === 'php:script') {
  runEntityScript();
}
