'use strict';
/* mgu-store's own updater (upstream code, mounted at /up) with the SCOC stick mounted at /media/SCOCTEST: it lists, installs
 * and removes scoc-updater. With SCOC_REPO=<owner>/<repo> it reads that GitHub repository instead (online, no token).
 * Run by release/test_scoc_stick.sh in Docker (Node 8.16.2, root), never by hand on a PC. */
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { Updater } = require('/up/native/mgu-updater/js/updater');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'up-stick-'));
const mk = (d) => { d.split('/').reduce((a, p) => { const x = a + '/' + p; if (p && !fs.existsSync(x)) fs.mkdirSync(x); return x; }, ''); return d; };
const opt = mk(path.join(T, 'opt')), oap = mk(path.join(T, 'oap')), state = mk(path.join(T, 'state')), media = '/media';
mk(path.join(T, 'shm'));
// the stick, mounted at /media/SCOCTEST
fs.writeFileSync(path.join(T, 'mounts'), `proc /proc proc rw 0 0\n/dev/sda1 ${path.join(media, 'SCOCTEST')} vfat ro 0 0\n`);
const deployLog = path.join(T, 'deploy.log');
fs.writeFileSync(deployLog, '');
Object.assign(process.env, { TOOL_ROOT: opt, OAP_ROOT: oap, FAKE_DEPLOY_LOG: deployLog });
const deploySh = path.join(T, 'mgu-deploy.sh');
fs.writeFileSync(deploySh, `#!/bin/sh\nexec ${process.execPath} /up/native/mgu-updater/test/fake_deploy.js "$@"\n`, { mode: 0o755 });
const tool = (id, version) => { mk(path.join(opt, id, 'versions', version)); fs.writeFileSync(path.join(opt, id, 'versions', version, 'component.json'), JSON.stringify({ id, kind: 'tool', version })); fs.symlinkSync(`versions/${version}`, path.join(opt, id, 'current')); };
tool('mgu-deploy', '0.8.36');
tool('mgu-updater', '0.8.65');
// SCOC_APP: the renderer SCOC Store requires, and mgu-store's own Store installed (uid 20001), which must stay as it is
const APP = !!process.env.SCOC_APP;
const mguStore = path.join(oap, 'oap_12201', 'data', 'apps', 'robertn_store.json');
if (APP) {
    tool('mgu-render', '1.1.0');
    mk(path.join(oap, 'oap_12201', 'data', 'apps'));
    fs.writeFileSync(mguStore, JSON.stringify({ userId: 20001 }));
    mk(path.join(oap, 'oap_20001', 'source'));
    fs.writeFileSync(path.join(oap, 'oap_20001', 'source', 'package.json'), JSON.stringify({ name: 'robertn_store', version: '0.9.48' }));
}
const before = APP ? fs.readFileSync(mguStore, 'utf8') + fs.readFileSync(path.join(oap, 'oap_20001', 'source', 'package.json'), 'utf8') : '';
const sources = path.join(T, 'sources.json');
fs.writeFileSync(sources, JSON.stringify({ schema: 1, sources: [{ id: 'mgu-store', type: 'file', path: mk(path.join(T, 'emptycat')), builtin: true }].concat(process.env.SCOC_REPO ? [{ id: 'scoc', type: 'github', repo: process.env.SCOC_REPO }] : []) }));
fs.writeFileSync(path.join(T, 'emptycat', 'catalog.json'), JSON.stringify({ schema: 2, components: [] }));
const conf = { sources, credentials_dir: path.join(T, 'cred'), state_dir: state, tool_root: opt, oap_root: oap, mainapp_uid: '12201', store_app: 'robertn_store',
    deploy: deploySh, lease: path.join(T, 'lease.json'), ca_file: '', github_client_id: '', builtin_repo: 'robertnisipeanu/mgu-store',
    fetch_uid: '12990', fetch_gid: '12990', build_uid: '12995', build_gid: '12995', mounts: path.join(T, 'mounts'), usb_roots: media,
    web_secret: path.join(T, 'web-secret'), web_uid: '12996', web_gid: '12202', socket: path.join(T, 'shm', 'updater.sock'), socket_group: 'staff',
    deploy_tool: 'mgu-deploy', uplink_tool: 'mgu-uplink', bootstrap_check_s: '6', privacy_tool: '', reboot: '', stats_url: '' };
if (process.env.SCOC_REPO) conf.lease = '';
const u = new Updater(conf);
const comp = (id) => u.state().components.find((c) => c.id === id) || {};
const ask = (req) => new Promise((resolve) => {
    const s = net.connect(conf.socket); let buf = '', sent = false, error = null; s.setEncoding('utf8');
    s.on('data', (d) => { buf += d; let nl; while ((nl = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, nl)); buf = buf.slice(nl + 1);
        if (!sent) { sent = true; s.write(JSON.stringify(req) + '\n'); setTimeout(() => { s.end(); resolve(error); }, 400); } else if (m.type === 'error' && m.op === req.op && error === null) error = m.error; } });
});
const until = (pred, ms) => new Promise((res, rej) => { const end = Date.now() + ms; const t = setInterval(() => { if (pred()) { clearInterval(t); res(); } else if (Date.now() > end) { clearInterval(t); rej(new Error('timeout ' + JSON.stringify(comp('scoc-updater')))); } }, 200); });
const idle = () => until(() => !u.state().busy && !u.state().components.some((c) => c.queued), 30000);
let fails = 0;
const ok = (n, c, d) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '\n     ' + d}`); if (!c) fails++; };
u.serve().then(() => u.refresh()).then(() => u.check()).then(() => until(() => comp('scoc-updater').id, 15000)).then(() => {
    const c = comp('scoc-updater');
    console.log('sources:', JSON.stringify(u.state().sources.map((s) => [s.id, s.status, s.error])));
    ok('mgu-store lists SCOC Store (test) from ' + (process.env.SCOC_REPO || 'the stick') + ', as a removable tool', c.kind === 'tool' && c.title === 'SCOC Store (test)' && /^\d+\.\d+\.\d+$/.test(c.version || '') &&
        c.status === 'available' && (process.env.SCOC_REPO ? c.source === 'scoc' : /^usb:/.test(c.source)), JSON.stringify(c));
    return ask({ op: 'install', id: 'scoc-updater' });
}).then((err) => idle().then(() => err)).then((err) => {
    const c = comp('scoc-updater');
    ok('mgu-store\'s Install runs the deploy tool on the kit', err === null && /^install .*scoc-updater@\d+\.\d+\.\d+\.tgz/m.test(fs.readFileSync(deployLog, 'utf8')) && c.installed === c.version,
        `${err} ${fs.readFileSync(deployLog, 'utf8')} ${JSON.stringify(c)}`);
    ok('...and mgu-store offers its Remove', c.uninstallable === true, JSON.stringify(c));
    if (!APP) {
        return null;
    }
    const a = comp('scoc_store');
    ok('mgu-store lists the SCOC Store app, built on the unit, its requirements met', a.kind === 'app' && /^\d+\.\d+\.\d+$/.test(a.version || '') && a.status === 'available' && a.source === 'scoc',
        JSON.stringify(a));
    return ask({ op: 'install', id: 'scoc_store' }).then((err) => idle().then(() => {
        const log = fs.readFileSync(deployLog, 'utf8');
        ok('mgu-store\'s Install runs the deploy tool on the SCOC Store package', err === null && /^install .*scoc_store@\d+\.\d+\.\d+\.tgz/m.test(log) && comp('scoc_store').installed === comp('scoc_store').version,
            `${err} ${log} ${JSON.stringify(comp('scoc_store'))}`);
        return ask({ op: 'uninstall', id: 'scoc_store', secret: u.secret });
    })).then((err) => idle().then(() => {
        const log = fs.readFileSync(deployLog, 'utf8');
        ok('mgu-store\'s Remove takes the SCOC Store app away', err === null && /^uninstall scoc_store\b/m.test(log) && !comp('scoc_store').installed, `${err} ${log}`);
    }));
}).then(() => ask({ op: 'uninstall', id: 'scoc-updater', secret: u.secret })).then((err) => {
    return err;
}).then((err) => idle().then(() => err)).then((err) => {
    ok('mgu-store\'s Remove runs the deploy tool\'s uninstall', err === null && /^uninstall scoc-updater --yes$/m.test(fs.readFileSync(deployLog, 'utf8')) && !comp('scoc-updater').installed,
        `${err} ${fs.readFileSync(deployLog, 'utf8')}`);
    if (APP) {
        const log = fs.readFileSync(deployLog, 'utf8');
        ok('mgu-store\'s own Store: never touched (no deploy call names it, its files as they were)', !/robertn_store/.test(log) &&
            fs.readFileSync(mguStore, 'utf8') + fs.readFileSync(path.join(oap, 'oap_20001', 'source', 'package.json'), 'utf8') === before, log);
        ok('the deploy tool changed SCOC\'s two components only (besides reading its status)',
            log.split('\n').filter(Boolean).every((l) => /\bscoc(-updater|_store)\b/.test(l) || /^status( --json)?$/.test(l)), log);
    }
}).catch((e) => ok('scenario', false, e.stack)).then(() => { u.server.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0); });
