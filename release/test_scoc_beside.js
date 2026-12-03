'use strict';
/* release/scoc_beside.js: the scoc-updater kit has its own identity and changes nothing of mgu-store.
 *   node release/test_scoc_beside.js */
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { build } = require('./scoc_beside');

let failures = 0;
const ok = (name, cond, detail) => {
    console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond || detail === undefined ? '' : '\n     ' + detail}`);
    if (!cond) failures++;
};
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'scoc-beside-'));
const keys = path.join(T, 'keys');
fs.mkdirSync(keys);
fs.copyFileSync(path.join(__dirname, '..', 'native', 'mgu-updater', 'test', 'fixtures', 'signing', 'test-key.pem'), path.join(keys, 'bench-1.pem'));

build({ keys: path.join(T, 'none'), version: '1.0.0', out: T }).then(() => ok('no root key: refused', false), (e) => ok('no root key: refused', /at least one root public key/.test(e.message)))
    .then(() => build({ keys, version: '1.0.0', out: T }))
    .then((r) => {
        const x = path.join(T, 'x');
        fs.mkdirSync(x);
        cp.execFileSync('tar', ['-xzf', r.file, '-C', x]);
        const c = JSON.parse(fs.readFileSync(path.join(x, 'component.json'), 'utf8'));
        const conf = fs.readFileSync(path.join(x, 'files', 'updater.conf'), 'utf8');
        const val = (k) => { const m = new RegExp(`^${k}[ \\t]*=[ \\t]*(.*)$`, "m").exec(conf); return m ? m[1].trim() : undefined; };
        const unit = fs.readFileSync(path.join(x, 'units', 'scoc-updater.service'), 'utf8');
        ok('kit: id scoc-updater, its own unit, enabled, recmgr', c.id === 'scoc-updater' && c.units[0].name === 'scoc-updater.service' &&
            c.enable[0].unit === 'scoc-updater.service' && c.recmgr.join() === 'scoc-updater' && c.restart.join() === 'scoc-updater.service' && c.uninstallable === true);
        ok('kit: requires only the deploy tool (nothing is built on the unit, no mgu-python)', Object.keys(c.requires).join() === 'mgu-deploy');
        ok('kit: every file has its sha256, the key is shipped', c.files.every((f) => /^[0-9a-f]{64}$/.test(f.sha256)) && fs.existsSync(path.join(x, 'files', 'keys', 'bench-1.pem')));
        ok('conf: its own identity and folders', val('self_id') === 'scoc-updater' && val('beside') === 'mgu-store' && val('state_dir') === '/var/opt/scoc-updater/state' &&
            val('local_conf') === '/var/opt/scoc-updater/updater.local.conf' && val('socket') === '/dev/shm/scoc-updater/updater.sock' &&
            val('web_port') === '8471' && val('run_dir') === '/run/scoc-updater' && val('log_file') === '/tmp/scoc-updater.log' && val('store_app') === 'scoc_store' && val('builtin_repo') === 'SCOCRORO/scoc-store');
        ok('conf: no reboot, no MainApp patch, no builds, no statistics, no default sources, signed only',
            val('reboot') === '' && val('privacy_tool') === '' && val('python') === '' && val('stats_url') === '' && val('default_sources') === '' &&
            val('require_signed') === 'all' && val('trust_keys') === 'keys');
        ok('conf: every key appears once', conf.split('\n').filter((l) => /^self_id\s*=/.test(l)).length === 1 && conf.split('\n').filter((l) => /^state_dir\s*=/.test(l)).length === 1);
        ok('conf: nothing points at mgu-store\'s own folders but the deploy tool and the uplink it reads',
            conf.split('\n').filter((l) => !/^\s*#/.test(l) && /\/var\/opt\/mgu-updater|\/run\/mgu-updater|\/dev\/shm\/mgu-updater/.test(l)).length === 0,
            conf.split('\n').filter((l) => !/^\s*#/.test(l) && /mgu-updater/.test(l)).join('\n'));
        ok('unit: runs /var/opt/scoc-updater with its own run folder', /ExecStart=\/var\/opt\/scoc-updater\/current\/mgu-updater/.test(unit) &&
            /MGU_UPDATER_DIR=\/var\/opt\/scoc-updater MGU_UPDATER_RUN=\/run\/scoc-updater/.test(unit));
        return build({ keys, version: '1.0.0', out: path.join(T, 'again') }).then((r2) => ok('kit: the same bytes when built again', r2.sha256 === r.sha256));
    })
    .then(() => {
        fs.rmSync(T, { recursive: true, force: true });
        console.log(failures ? failures + ' failed' : 'all passed');
        process.exitCode = failures ? 1 : 0;
    });
