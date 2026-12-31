import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
const errors = [];
const fail = (file, reason) => errors.push(file + ': ' + reason);
const kebab = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const pascal = /^[A-Z][A-Za-z0-9]*$/;
const featureLayers = new Set(['api', 'components', 'hooks', 'lib', 'providers', 'screens', 'state']);
for (const file of files) {
  const absolute = path.join(root, file);
  if (!existsSync(absolute)) { fail(file, 'tracked file is missing'); continue; }
  const feature = /^(apps\/(?:web|mobile)\/src\/features)\/([^/]+)\/([^/]+)\/(.+)$/.exec(file);
  if (file.startsWith('apps/web/src/features/') || file.startsWith('apps/mobile/src/features/')) {
    if (!feature || !kebab.test(feature[2]) || !featureLayers.has(feature[3])) {
      fail(file, 'expected features/<kebab-case-domain>/<feature-layer>/file');
    } else {
      const name = path.posix.basename(file);
      if (name.endsWith('.tsx') && !pascal.test(name.slice(0, -4))) fail(file, 'React components use PascalCase');
      if (name.endsWith('.ts') && !kebab.test(name.slice(0, -3))) fail(file, 'TypeScript modules use kebab-case');
      if (feature[3] === 'screens' && !name.endsWith('Screen.tsx')) fail(file, 'screen components must end in Screen.tsx');
      if (feature[3] === 'hooks' && !/^use-[a-z0-9-]+\.ts$/.test(name)) fail(file, 'hook modules use use-*.ts');
    }
  }
  if (file.startsWith('apps/web/src/app/') && file.includes('/admin/') && !file.startsWith('apps/web/src/app/(admin)/admin/')) {
    fail(file, 'administrator web routes belong in the (admin) route group');
  }
  if (file.startsWith('packages/api-client/src/') && file.endsWith('.ts') && file.split('/').length === 4 && !file.endsWith('/index.ts')) {
    fail(file, 'shared API modules belong in a domain directory, not the package root');
  }
  if (/^(apps\/(?:web|mobile)|packages\/api-client)\/tests\//.test(file) && !/\/tests\/unit\/[a-z0-9-]+\.test\.ts$/.test(file)) {
    fail(file, 'unit tests belong in tests/unit/ using kebab-case.test.ts');
  }
  const java = /^services\/api\/src\/(?:main|test)\/java\/(.+)\/([^/]+)\.java$/.exec(file);
  if (java) {
    if (!/^(?:[a-z][a-z0-9]*\/)*[a-z][a-z0-9]*$/.test(java[1]) || !pascal.test(java[2])) fail(file, 'Java packages use lowercase and classes use PascalCase');
    const source = readFileSync(absolute, 'utf8');
    const declared = /^\s*package\s+([\w.]+)\s*;/m.exec(source)?.[1];
    if (declared !== java[1].replaceAll('/', '.')) fail(file, 'Java package declaration does not match directory');
  }
  if (/(?:^|\/)(?:node_modules|\.next|\.expo|target|dist|\.turbo)(?:\/|$)/.test(file)) fail(file, 'generated build artifacts must not be tracked');
  if (/(?:^|\/)\.env(?:\.|$)/.test(file) && !file.endsWith('.env.example')) fail(file, 'private environment files must not be tracked');
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Repository structure verified (' + files.length + ' tracked files).');
}
