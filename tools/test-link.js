/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// test-link.js — offline check of the phone-probe pairing layer (js/link.js) and the QR
// encoder (js/qr.js). Usage: node tools/test-link.js
//
// Starts the mini broker (tools/mini-broker.js) on a local port, then runs a host session
// and a join session through it exactly as the app and the phone do — Node 22's built-in
// WebSocket client stands in for the browser's. Node has no WebRTC, so this exercises the
// broker/relay path end to end (hello → status relay → probe frames both ways); the direct
// WebRTC upgrade is covered by the browser test. The QR check re-encodes known strings and
// verifies the matrix invariants (the full decode round-trip runs in the session harness
// with an independent decoder).
const start = require('./mini-broker');
const TEE = require('./load')(['link', 'qr']);

let fail = 0;
function ok(name, cond, detail) { console.log((cond ? 'ok  ' : 'FAIL'), name, cond ? '' : (detail || '')); if (!cond) fail++; }

// --- QR invariants ----------------------------------------------------------------------
['HELLO', 'https://example.netlify.app/probe.html#ABCDE', 'A'.repeat(240)].forEach(t => {
  const q = TEE.QR.matrix(t);
  ok('QR encodes len ' + t.length, !!q && q.size === 17 + 4 * q.version);
  if (q) {
    let dark = 0;
    for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.get(x, y)) dark++;
    const pct = dark * 100 / (q.size * q.size);
    ok('QR dark balance v' + q.version, pct > 35 && pct < 65, pct.toFixed(1) + '%');
  }
});
ok('QR overlong returns null', TEE.QR.matrix('A'.repeat(400)) === null);

// code generator: every character legal, correct length, across many draws
let badCode = null;
for (let i = 0; i < 2000; i++) {
  const c = TEE.Link.makeCode(5);
  if (!/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/.test(c)) { badCode = c; break; }
}
ok('2000 pairing codes well-formed', !badCode, badCode);

// --- link relay end to end --------------------------------------------------------------
start(0, server => {
  const url = 'ws://127.0.0.1:' + server.address().port + '/mqtt';
  const host = TEE.Link.host({ brokers: [url] });
  ok('code shape', /^[A-Z2-9]{5}$/.test(host.code), host.code);
  const timeline = [];
  let phoneGotWin = false, hostGotFrame = false;
  host.onstatus = s => timeline.push('h:' + s);
  host.onmessage = m => {
    if (m.t === 'p') {
      hostGotFrame = true;
      ok('frame content', m.rot === 12.3 && m.du === -2, JSON.stringify(m));
      host.send({ t: 'win', name: 'Subcostal', press: true });
    }
  };
  const phone = TEE.Link.join(host.code.toLowerCase(), { brokers: [url] });   // case-insensitive
  phone.onstatus = s => {
    timeline.push('p:' + s);
    if (s === 'relay' && !phone._sent) { phone._sent = true; phone.send({ t: 'p', rot: 12.3, fan: 0, rock: 0, du: -2, dv: 0, press: null, m: true }); }
  };
  phone.onmessage = m => { if (m.t === 'win' && m.press) phoneGotWin = true; };

  setTimeout(() => {
    ok('host reached relay', host.state === 'relay', host.state + ' timeline ' + timeline.join(','));
    ok('phone reached relay', phone.state === 'relay', phone.state);
    ok('host got probe frame', hostGotFrame);
    ok('phone got window info', phoneGotWin);
    host.close(); phone.close();

    // broker failover: first URL dead, second is the live one
    const h2 = TEE.Link.host({ brokers: ['ws://127.0.0.1:1/mqtt', url] });
    const p2 = TEE.Link.join(h2.code, { brokers: [url] });
    setTimeout(() => {
      ok('failover to second broker', h2.state === 'relay' && p2.state === 'relay', h2.state + '/' + p2.state);
      h2.close(); p2.close();
      server.close();
      console.log(fail ? fail + ' FAILURES' : 'all link checks pass');
      process.exit(fail ? 1 : 0);
    }, 5000);
  }, 2500);
});
