/* © 2026 POCUS Bedside Simulator contributors. All rights reserved. */
// mini-broker.js — a tiny MQTT-3.1.1-over-WebSocket broker for OFFLINE testing of js/link.js
// (tools/test-link.js and the browser tests start it; it never ships and never runs in
// production — the live app uses public brokers). Node core only: the WebSocket server side
// is hand-rolled RFC 6455. Supports exactly what link.js uses: CONNECT/CONNACK, SUBSCRIBE
// (qos 0) /SUBACK, PUBLISH qos 0 routed on exact topic match, PINGREQ/PINGRESP, DISCONNECT.
// Usage: node tools/mini-broker.js [port]
const http = require('http'), crypto = require('crypto');

function start(port, cb) {
  const clients = new Set();
  const server = http.createServer((req, res) => { res.writeHead(426); res.end(); });
  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    if (!key) { socket.destroy(); return; }
    const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    const proto = (req.headers['sec-websocket-protocol'] || '').split(',')[0].trim();
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      'Sec-WebSocket-Accept: ' + accept + (proto ? '\r\nSec-WebSocket-Protocol: ' + proto : '') + '\r\n\r\n');
    const c = { socket, subs: new Set(), buf: Buffer.alloc(0), mq: Buffer.alloc(0) };
    clients.add(c);
    socket.on('data', d => { c.buf = Buffer.concat([c.buf, d]); onWsData(c); });
    socket.on('close', () => clients.delete(c));
    socket.on('error', () => clients.delete(c));
  });

  function wsSend(c, payload) {                              // binary frame, server → client unmasked
    const len = payload.length;
    let head;
    if (len < 126) head = Buffer.from([0x82, len]);
    else { head = Buffer.alloc(4); head[0] = 0x82; head[1] = 126; head.writeUInt16BE(len, 2); }
    try { c.socket.write(Buffer.concat([head, payload])); } catch (e) { }
  }
  function onWsData(c) {
    for (; ;) {
      if (c.buf.length < 2) return;
      const fin = c.buf[0] & 0x80, op = c.buf[0] & 0x0f, masked = c.buf[1] & 0x80;
      let len = c.buf[1] & 0x7f, pos = 2;
      if (len === 126) { if (c.buf.length < 4) return; len = c.buf.readUInt16BE(2); pos = 4; }
      else if (len === 127) { if (c.buf.length < 10) return; len = Number(c.buf.readBigUInt64BE(2)); pos = 10; }
      const maskLen = masked ? 4 : 0;
      if (c.buf.length < pos + maskLen + len) return;
      let payload = c.buf.slice(pos + maskLen, pos + maskLen + len);
      if (masked) {
        const mask = c.buf.slice(pos, pos + 4), un = Buffer.alloc(len);
        for (let i = 0; i < len; i++) un[i] = payload[i] ^ mask[i & 3];
        payload = un;
      }
      c.buf = c.buf.slice(pos + maskLen + len);
      if (op === 8) { try { c.socket.end(); } catch (e) { } clients.delete(c); return; }
      if (op === 9) { try { c.socket.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload])); } catch (e) { } continue; }
      if (op === 1 || op === 2) { if (fin) { c.mq = Buffer.concat([c.mq, payload]); onMqData(c); } }
    }
  }
  function onMqData(c) {
    for (; ;) {
      if (c.mq.length < 2) return;
      let mult = 1, len = 0, pos = 1, d;
      do {
        if (pos >= c.mq.length) return;
        d = c.mq[pos++]; len += (d & 127) * mult; mult *= 128;
      } while (d & 128);
      if (c.mq.length < pos + len) return;
      const type = c.mq[0] >> 4, body = c.mq.slice(pos, pos + len);
      c.mq = c.mq.slice(pos + len);
      if (type === 1) wsSend(c, Buffer.from([0x20, 2, 0, 0]));                       // CONNECT → CONNACK ok
      else if (type === 8) {                                                        // SUBSCRIBE → SUBACK
        const pid = body.readUInt16BE(0), tl = body.readUInt16BE(2);
        c.subs.add(body.slice(4, 4 + tl).toString('utf8'));
        wsSend(c, Buffer.from([0x90, 3, pid >> 8, pid & 255, 0]));
      } else if (type === 3) {                                                      // PUBLISH qos0 → route
        const tl = body.readUInt16BE(0), topic = body.slice(2, 2 + tl).toString('utf8');
        const pkt = Buffer.concat([Buffer.from([0x30]), encodeRemLen(body.length), body]);
        clients.forEach(o => { if (o !== c && o.subs.has(topic)) wsSend(o, pkt); });
      } else if (type === 12) wsSend(c, Buffer.from([0xD0, 0]));                     // PINGREQ → PINGRESP
      else if (type === 14) { try { c.socket.end(); } catch (e) { } clients.delete(c); return; }
    }
  }
  function encodeRemLen(n) { const out = []; do { let d = n % 128; n = Math.floor(n / 128); out.push(n ? d | 128 : d); } while (n); return Buffer.from(out); }

  server.listen(port, '127.0.0.1', () => cb && cb(server));
  return server;
}

if (require.main === module) {
  const port = +(process.argv[2] || 9301);
  start(port, () => console.log('mini MQTT-over-WebSocket broker on ws://127.0.0.1:' + port + '/mqtt'));
} else module.exports = start;
