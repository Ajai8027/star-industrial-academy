import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const projectDir = process.cwd();
const rootDir = path.resolve(projectDir, '..');
const distDir = path.join(projectDir, 'dist');
const htmlPath = path.join(distDir, 'index.html');
const outputPath = path.join(rootDir, 'index.html');

const MIME_TYPES = {
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
};

console.log('Building production bundle before inlining...');
execSync('npm run build', {
  cwd: projectDir,
  stdio: 'inherit',
  shell: true,
});

const html = readFileSync(htmlPath, 'utf8');

function distFileFor(assetRef) {
  const relative = assetRef.replace(/^\/+/, '').replace(/^\.\//, '');
  return path.join(distDir, relative);
}

function dataUriFor(assetRef) {
  const file = distFileFor(assetRef);
  if (!existsSync(file)) {
    throw new Error(`Offline asset not found: ${file}`);
  }

  const extension = path.extname(file).toLowerCase();
  const mime = MIME_TYPES[extension] || 'application/octet-stream';
  return `data:${mime};base64,${readFileSync(file).toString('base64')}`;
}

const ASSET_REFERENCE = /(?:\/|\.\/|\.\.\/)assets\/[A-Za-z0-9._-]+/g;

function inlineAssetRefs(text) {
  const inlined = text.replace(ASSET_REFERENCE, (assetRef) => dataUriFor(assetRef));
  const unresolved = inlined.match(ASSET_REFERENCE);

  if (unresolved) {
    throw new Error(
      `Unresolved asset references after inlining: ${[...new Set(unresolved)].join(', ')}`,
    );
  }

  return inlined;
}

const scriptMatch = html.match(
  /<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*><\/script>/i,
);
const styleMatch = html.match(
  /<link\b[^>]*rel="stylesheet"[^>]*\bhref="([^"]+\.css)"[^>]*>/i,
);
const iconMatch = html.match(/<link\b[^>]*rel="icon"[^>]*>/i);

if (!scriptMatch || !styleMatch) {
  throw new Error('Could not locate the Vite JS/CSS tags in dist/index.html');
}

const jsSource = inlineAssetRefs(readFileSync(distFileFor(scriptMatch[1]), 'utf8'));
const cssSource = inlineAssetRefs(readFileSync(distFileFor(styleMatch[1]), 'utf8'));

const safeJs = jsSource.replace(/<\/script/gi, '<\\/script');
const safeCss = cssSource.replace(/<\/style/gi, '<\\/style');

let output = html;

if (iconMatch) {
  const iconTag = `<link rel="icon" href="${dataUriFor('/assets/star_logo.svg')}" type="image/svg+xml" />`;
  output = output.replace(iconMatch[0], () => iconTag);
}

output = output.replace(styleMatch[0], () => `<style>${safeCss}</style>`);
output = output.replace(scriptMatch[0], () => '');
output = output.replace('</body>', () => `<script>${safeJs}</script>\n  </body>`);

const shellHtml = html
  .replace(scriptMatch[0], '')
  .replace(styleMatch[0], '')
  .replace(iconMatch?.[0] || '', '');

const problems = [];
if (output.includes(scriptMatch[0])) {
  problems.push('the external script tag was not replaced');
}
if (output.includes(styleMatch[0])) {
  problems.push('the external stylesheet tag was not replaced');
}
if (/<script[^>]+type=["']module["']/i.test(shellHtml)) {
  problems.push('a module script tag remains');
}
if (/\b(src|href)=["']\//i.test(shellHtml)) {
  problems.push('an absolute path reference remains');
}
if (/\/assets\//.test(shellHtml)) {
  problems.push('an /assets/ reference remains');
}
if (/\b(src|href)=["']https?:\/\//i.test(shellHtml)) {
  problems.push('an external URL remains');
}
if (/\bcrossorigin\b/i.test(shellHtml)) {
  problems.push('a crossorigin attribute remains');
}

if (problems.length > 0) {
  throw new Error(`Offline HTML validation failed: ${problems.join(', ')}`);
}

mkdirSync(path.dirname(outputPath), { recursive: true });
writeFileSync(outputPath, output, 'utf8');

const sizeKb = (Buffer.byteLength(output, 'utf8') / 1024).toFixed(1);
console.log(`Created ${path.relative(rootDir, outputPath)} (${sizeKb} KB)`);
console.log('CSS, JS and image assets are embedded; no network resources remain.');
