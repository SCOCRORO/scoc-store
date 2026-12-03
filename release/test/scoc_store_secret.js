'use strict';
/* In Docker as root (release/test_scoc_store_safety.sh): scoc-updater, configured as release/scoc_beside.js ships
 * it, writes its privileged secret into SCOC Store's data folder only, never into mgu-store's Store, and listens
 * on the socket SCOC Store opens. /w is the repository. */
const fs = require('fs');
const mkdirp = (d) => require('child_process').execFileSync('mkdir', ['-p', d]);   // Node 8: no recursive mkdirSync
const os = require('os');
const path = require('path');
const { Updater } = require('/w/native/mgu-updater/js/updater');
const beside = require('/w/release/scoc_beside');

let fails = 0;
const ok = (n, c, d) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '\n     ' + d}`); if (!c) fails++; };

// the conf scoc-updater ships: updater.conf with the beside overrides (key = value lines)
const conf = {};
beside.conf().split('\n').forEach((l) => { const m = /^\s*([a-z_]+)\s*=\s*(.*?)\s*$/.exec(l); if (m) conf[m[1]] = m[2]; });
const appSocket = /const SOCKET = '([^']+)'/.exec(fs.readFileSync('/w/apps/scoc_store/src/store.js', 'utf8'))[1];
ok('SCOC Store opens the socket scoc-updater listens on, not mgu-store\'s', conf.socket === appSocket && appSocket === '/dev/shm/scoc-updater/updater.sock',
    `${conf.socket} vs ${appSocket}`);
ok('scoc-updater names SCOC Store as its screen', conf.store_app === 'scoc_store', conf.store_app);

// a head unit's app folders: mgu-store's Store (uid 20001, holding mgu-store's secret) and SCOC Store (uid 20002)
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'scoc-secret-'));
fs.chmodSync(T, 0o755);   // the app's uid reaches its home through these, as on the unit
const oap = path.join(T, 'oap');
const reg = path.join(oap, 'oap_12201', 'data', 'apps');
mkdirp(reg);
const app = (id, uid) => {
    fs.writeFileSync(path.join(reg, `${id}.json`), JSON.stringify({ userId: uid }));
    const data = path.join(oap, `oap_${uid}`, 'data');
    mkdirp(data);
    fs.chownSync(path.join(oap, `oap_${uid}`), uid, uid);
    fs.chownSync(data, uid, uid);
    return data;
};
const mguData = app('robertn_store', 20001), scocData = app('scoc_store', 20002);
fs.writeFileSync(path.join(mguData, 'updater-secret'), 'mgu-store-secret', { mode: 0o400 });
fs.chownSync(path.join(mguData, 'updater-secret'), 20001, 20001);
Object.assign(conf, { oap_root: oap, mainapp_uid: '12201', state_dir: path.join(T, 'state'), run_dir: path.join(T, 'run'),
    web_secret: path.join(T, 'run', 'web-secret'), socket: path.join(T, 'updater.sock'), sources: path.join(T, 'sources.json'),
    credentials_dir: path.join(T, 'cred'), tool_root: path.join(T, 'opt'), trust_keys: path.join(T, 'keys'), trust_state: path.join(T, 'state', 'trust.json'),
    lease: '', deploy: '/bin/false', mounts: path.join(T, 'mounts'), log_file: '' });
fs.writeFileSync(conf.mounts, '');
const u = new Updater(conf);
u.writeSecrets().then(() => {
    const mine = path.join(scocData, 'updater-secret');
    const st = fs.existsSync(mine) && fs.statSync(mine);
    ok('scoc-updater writes its secret into SCOC Store\'s data folder, owned by SCOC Store, 0400',
        st && st.uid === 20002 && (st.mode & 0o777) === 0o400 && fs.readFileSync(mine, 'utf8') === u.secret, JSON.stringify(st));
    ok('...and leaves mgu-store\'s Store and its secret as they were', fs.readFileSync(path.join(mguData, 'updater-secret'), 'utf8') === 'mgu-store-secret' &&
        fs.readdirSync(mguData).join() === 'updater-secret', fs.readdirSync(mguData).join());
    ok('mgu-store\'s secret is not SCOC\'s', u.secret !== 'mgu-store-secret');
}).catch((e) => ok('scenario', false, e.stack)).then(() => { console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0); });
