'use strict';
/**
 * Records the Store's Search state transitions as native mgu-render client streams.
 * These are renderer-protocol recordings (not a fabricated vehicle session):
 * ID7 records the HMI-speller result states; ID8 also records the drawn keyboard.
 *
 *   node apps/scoc_store/tools/record_search.js <review directory>
 */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const HERE = path.join(__dirname, '..');
const REPO = path.join(HERE, '..', '..');
const RENDER = path.join(REPO, 'native', 'mgu-render');
const { RenderClient } = require(path.join(HERE, 'lib', 'mgu_render_client.js'));
const kit = require(path.join(HERE, 'src', 'kit_record.js'));
const { frame, placement } = require(path.join(HERE, 'src', 'store_frame.js'));
const fixture = require('./fixture.js');
const UNITS = [{ name: 'id7', w: 1796, h: 632 }, { name: 'id8', w: 2880, h: 764 }];

function screen(name) {
    const found = fixture.screens().find((s) => s[0] === name);
    if (!found) throw new Error(`unknown fixture screen: ${name}`);
    const [, over, stOver] = found;
    return fixture.model(over, stOver);
}

function record(file, unit, names) {
    return new Promise((resolve, reject) => {
        const gpu = new RenderClient('scoc_store', { warn() {}, info() {} }, { file, kit, mode: 'embed' });
        gpu.on('error', reject);
        gpu.on('ready', () => {
            try {
                const p = placement(unit.w, unit.h);
                gpu.place({ x: 0, y: 0, w: unit.w, h: unit.h, scale: p.scale, ox: p.ox, oy: p.oy });
                for (const name of names) {
                    const m = screen(name);
                    if (unit.name === 'id8' && m.st) m.st.unit = { hmi: 'ID8', firmware: 'DEMO / NOT FROM VEHICLE' };
                    gpu.frame(frame(m, { textScale: p.scale, focus: m.focus, scroll: m.scroll || {}, layout: p.layout }).rec);
                }
                gpu.close();
                resolve({ unit: unit.name, frames: names });
            } catch (e) {
                gpu.close();
                reject(e);
            }
        });
        gpu.connect();
    });
}

async function main() {
    const out = path.resolve(process.argv[2] || '.impeccable/review/automotive-studio-final-review');
    const dir = path.join(out, 'recordings');
    fs.mkdirSync(dir, { recursive: true });
    const sequences = [
        { unit: UNITS[0], file: 'id7-search-flow.bin', frames: ['store', 'search-results', 'search-empty', 'offline'] },
        { unit: UNITS[1], file: 'id8-search-flow.bin', frames: ['store', 'search-keyboard', 'search-results', 'search-empty', 'offline'] }
    ];
    const results = [];
    for (const s of sequences) results.push(await record(path.join(dir, s.file), s.unit, s.frames));
    const replay = sequences.map((s) => `build/host/mgu-render --replay /out/recordings/${s.file} --out /out/recordings/${s.file.replace('.bin', '.pam')}`).join(' && ');
    const r = cp.spawnSync('docker', ['run', '--rm', '-v', `${RENDER}:/w`, '-v', `${out}:/out`, '-w', '/w', '-u',
        `${process.getuid()}:${process.getgid()}`, 'mgu-render-test', 'sh', '-c', replay], { stdio: ['ignore', 'ignore', 'inherit'] });
    if (r.status !== 0) throw new Error('mgu-render replay failed for Search recordings');
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({
        kind: 'native mgu-render protocol recording', source: 'synthetic UI fixtures only; NOT FROM VEHICLE', sequences: results
    }, null, 2) + '\n');
    console.log(`recorded ${results.map((r) => `${r.unit}:${r.frames.length} frames`).join(', ')} in ${dir}`);
}

main().catch((e) => { console.error(`record_search: ${e.message}`); process.exitCode = 1; });
