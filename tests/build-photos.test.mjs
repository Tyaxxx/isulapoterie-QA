// Tests for tools/build-photos.ps1 with the real tools and photos, on temporary copies
// (dev only, not published). Run: node --test tests/
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REAL_SOURCES = path.join(ROOT, 'photo-sources');
const TOOLS = ['build-photos.ps1', 'correction-state.seed.json', 'correct-photos.ps1', 'generate-photos.ps1', 'PhotoCorrection.cs'];
const COMMIT = 'a'.repeat(40);
const skip = fs.existsSync(path.join(REAL_SOURCES, '01-bols-coupelles')) ? false : 'photo-sources is not versioned: no originals here';

const roots = [];
after(() => { for (const root of roots) fs.rmSync(root, { recursive: true, force: true }); });

/** Copies of the original photos and of the published ones, with the tools. */
function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'isula build '));
  roots.push(root);
  const s = { photos: path.join(root, 'photos'), site: path.join(root, 'site') };
  s.published = path.join(s.site, 'website', 'photos');
  fs.cpSync(REAL_SOURCES, s.photos, { recursive: true });
  fs.cpSync(path.join(ROOT, 'website', 'photos'), s.published, { recursive: true });
  fs.rmSync(path.join(s.published, '.correction-state.json'), { force: true });
  fs.mkdirSync(path.join(s.site, 'tools'));
  for (const tool of TOOLS) fs.copyFileSync(path.join(ROOT, 'tools', tool), path.join(s.site, 'tools', tool));
  return s;
}

function build(s, ...extra) {
  return new Promise((resolve) => {
    const child = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(s.site, 'tools', 'build-photos.ps1'),
      '-PhotosDir', s.photos, '-SourceCommit', COMMIT, ...extra]);
    let out = '';
    child.stdout.on('data', (text) => { out += text; });
    child.stderr.on('data', (text) => { out += text; });
    child.on('close', (code) => resolve({ code, out }));
  });
}

/** { relative path: hash } of the published photos. */
function hashes(s) {
  const files = fs.readdirSync(s.published, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  return Object.fromEntries(files.map((entry) => {
    const file = path.join(entry.parentPath, entry.name);
    return [path.relative(s.published, file).replaceAll('\\', '/'), crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')];
  }).sort());
}
const withoutRecords = ({ 'photos.js': a, 'source.json': b, '.correction-state.json': c, ...images }) => images;
const bowl = (s, name) => path.join(s.photos, '01-bols-coupelles', name);

describe('build-photos.ps1', { skip, concurrency: 4 }, () => {
  test('the 42 published photos stay byte-identical, and a second run changes nothing', async () => {
    const s = setup();
    const before = hashes(s);
    const r = await build(s);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /42 photos: 0 corrected, 42 unchanged/);
    const { 'source.json': source, '.correction-state.json': state, ...rest } = hashes(s);
    assert.deepEqual(rest, before);
    assert.ok(source && state);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(s.published, 'source.json'), 'utf8')), { commit: COMMIT });
    const first = hashes(s);
    assert.equal((await build(s)).code, 0);
    assert.deepEqual(hashes(s), first);
  });

  test('adding and removing a photo touches only that photo', async () => {
    const s = setup();
    const before = withoutRecords(hashes(s));
    fs.copyFileSync(bowl(s, '05-gres.jpg'), bowl(s, '22-gres.jpg'));
    fs.rmSync(bowl(s, '01-faience.jpg'));
    const r = await build(s);
    assert.equal(r.code, 0, r.out);
    const { '01-bols-coupelles/22-gres.jpg': added, ...others } = withoutRecords(hashes(s));
    delete before['01-bols-coupelles/01-faience.jpg'];
    assert.ok(added);
    assert.deepEqual(others, before);
    const js = fs.readFileSync(path.join(s.published, 'photos.js'), 'utf8');
    assert.match(js, /22-gres\.jpg/);
    assert.doesNotMatch(js, /01-bols-coupelles\/01-faience/);
  });

  const refused = {
    'an iPhone photo': (s) => fs.writeFileSync(bowl(s, '22-gres.heic'), 'x'),
    'a .webp photo (published as is, with its GPS position)': (s) => fs.writeFileSync(bowl(s, '22-gres.webp'), 'x'),
    'a photo outside a category': (s) => fs.copyFileSync(bowl(s, '05-gres.jpg'), path.join(s.photos, '22-gres.jpg')),
    'a subfolder': (s) => fs.mkdirSync(bowl(s, 'old')),
    'two photos with the same published name': (s) => fs.copyFileSync(bowl(s, '05-gres.jpg'), bowl(s, '05-gres.no-correction.jpg')),
    'a link to another folder': (s) => { fs.symlinkSync(path.join(s.site, 'tools'), path.join(s.photos, '05-x'), 'junction'); },
    'a title that is not a title': (s) => fs.writeFileSync(bowl(s, 'title.txt'), 'x'.repeat(2000)),
    'an unreadable photo': (s) => fs.writeFileSync(bowl(s, '22-gres.jpg'), 'not a photo'),
    'no photo at all': (s) => { fs.rmSync(s.photos, { recursive: true }); fs.mkdirSync(s.photos); },
    'a failing photo tool': (s) => fs.writeFileSync(path.join(s.site, 'tools', 'generate-photos.ps1'), 'exit 3'),
  };
  for (const [name, change] of Object.entries(refused)) {
    test(`refuses ${name}`, async () => {
      const s = setup();
      change(s);
      const r = await build(s);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /Error: /);
      assert.ok(!fs.existsSync(path.join(s.published, 'source.json')), 'never marked as built');
    });
  }

  test('refuses to lose more than half of the photos, unless allowed', async () => {
    const s = setup();
    fs.rmSync(path.join(s.photos, '01-bols-coupelles'), { recursive: true });
    fs.rmSync(path.join(s.photos, '03-vases', '01-gres.jpg'));
    const site = `${s.site} 2`;
    fs.cpSync(s.site, site, { recursive: true });
    const [r, allowed] = await Promise.all([build(s), build({ ...s, site }, '-AllowLargeDrop')]);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /42 to 20/);
    assert.equal(allowed.code, 0, allowed.out);
  });
});
