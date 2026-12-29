// Render the full React views at build time. Browsers only download the small interaction script.
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), 'kn-render-'));
const file = join(temporary, 'views.cjs');
try {
  const { data, study } = JSON.parse(readFileSync(0, 'utf8'));
  await build({
    absWorkingDir: root, entryPoints: ['src/App.jsx'], outfile: file,
    bundle: true, platform: 'node', format: 'cjs', jsx: 'automatic', target: ['node20'],
    define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'silent',
  });
  const { default: views } = await import(pathToFileURL(file).href);
  process.stdout.write(JSON.stringify(views.renderViews(data, study)));
} finally {
  await rm(temporary, { recursive: true, force: true });
}
