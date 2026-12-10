const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function readRepoFile(relPath) {
    return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function checkDistAssets() {
    assert.ok(fs.existsSync(DIST), 'dist/ directory must exist (run npm run build:static)');
    assert.ok(fs.existsSync(path.join(DIST, 'robots.txt')), 'dist/robots.txt is missing');

    for (const htmlFile of ['index.html', 'admin.html']) {
        const htmlPath = path.join(DIST, htmlFile);
        assert.ok(fs.existsSync(htmlPath), `dist/${htmlFile} is missing`);

        const html = fs.readFileSync(htmlPath, 'utf8');
        const refs = [...html.matchAll(/(?:src|href)=["'](assets\/[^"']+)["']/g)].map(m => m[1]);
        assert.ok(refs.length > 0, `${htmlFile} should reference local assets`);

        for (const ref of refs) {
            const target = path.join(DIST, ref);
            assert.ok(fs.existsSync(target), `Missing asset referenced by ${htmlFile}: ${ref}`);
        }
    }
}

function checkSearchLogic() {
    const code = readRepoFile('assets/js/search.js');
    const ctx = {};
    vm.runInNewContext(code, ctx);

    const sample = [
        { id: '1', title: 'Metrópolis', genre: 'ciencia-ficcion', director: 'Fritz Lang', year: 1927, description: 'Ciudad futurista', contentType: 'movie' },
        { id: '2', title: 'Nosferatu', genre: 'terror', director: 'F. W. Murnau', year: 1922, description: 'Vampiro clásico', contentType: 'movie' },
        { id: '3', title: 'Sherlock Jr.', genre: 'comedia', director: 'Buster Keaton', year: 1924, description: 'Proyeccionista', contentType: 'movie' }
    ];

    assert.deepStrictEqual(ctx.filterMovies(sample, 'metropolis', 'all', 'featured').map(m => m.id), ['1']);
    assert.deepStrictEqual(ctx.filterMovies(sample, 'ciencia ficcion', 'all', 'featured').map(m => m.id), ['1']);
    assert.deepStrictEqual(ctx.filterMovies(sample, 'terror', 'all', 'featured').map(m => m.id), ['2']);
    assert.deepStrictEqual(ctx.filterMovies(sample, 'fritz 1927', 'all', 'featured').map(m => m.id), ['1']);
    assert.deepStrictEqual(ctx.filterMovies(sample, '', 'all', 'featured', true, ['2']).map(m => m.id), ['2']);
    assert.deepStrictEqual(ctx.filterMovies(sample, '', 'all', 'oldest').map(m => m.id), ['2', '3', '1']);
}

function checkNoPrivateKeysOrEnv() {
    assert.ok(!fs.existsSync(path.join(ROOT, '.env')), '.env file must never be committed');

    const skipDirs = new Set(['node_modules', '.git', '.wrangler', 'dist', 'uploads']);
    const privateKeyPattern = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/;

    function walk(dir) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (skipDirs.has(entry.name)) continue;
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                walk(fullPath);
            } else if (entry.isFile()) {
                const stat = fs.statSync(fullPath);
                if (stat.size > 512 * 1024) continue;
                const content = fs.readFileSync(fullPath, 'utf8');
                if (privateKeyPattern.test(content)) {
                    const rel = path.relative(ROOT, fullPath);
                    assert.fail(`Private key detected in ${rel}`);
                }
            }
        }
    }

    walk(ROOT);
}

checkDistAssets();
checkSearchLogic();
checkNoPrivateKeysOrEnv();

console.log('All CineLibre verification checks passed.');
