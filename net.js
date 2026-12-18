/* Zarlı Futbol – online oda bağlantısı.
   Sunucumuz yok: iki telefon, herkese açık ücretsiz bir MQTT sunucusunda (WebSocket) aynı "oda" konusuna yazıp okur.
   Oda kodu 5 hane: ilk hane hangi sunucunun kullanıldığını, kalan 4 hane odayı söyler.
   Mesajlar sırayla numaralanır; bağlantı kopup gelince eksik kalanlar yeniden istenir, böylece hiçbir hamle kaybolmaz. */
(function (root) {
  'use strict';
  const BROKERS = [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt',
    'wss://test.mosquitto.org:8081/mqtt',
  ];
  const TOPIC = (code) => 'zarlifutbol/v1/oda/' + code;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const rid = () => Math.random().toString(36).slice(2, 10);
  // Sayfa dış sunucuya bağlanmayı yasaklıyorsa (Claude linki, uygulama önizlemesi) bunu ayrıca bildir: internet sorunu değil.
  let blocked = false;
  try { document.addEventListener('securitypolicyviolation', (e) => { if (/^wss?:/.test(String(e.blockedURI || ''))) blocked = true; }); } catch (e) {}

  // ---- Küçük bir MQTT 3.1.1 istemcisi (yalnızca QoS 0: bağlan, abone ol, yayınla, ping)
  function varint(n) { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; o.push(b); } while (n > 0); return o; }
  const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (type, body) => new Uint8Array([type, ...varint(body.length), ...body]);
  function mqtt(url, clientId, h) {
    let ws, buf = new Uint8Array(0), ping = null, open = false, lastIn = Date.now();
    try { ws = new WebSocket(url, ['mqtt']); } catch (e) { setTimeout(() => h.close('ws'), 0); return { close() {}, publish() {}, subscribe() {} }; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 0x02, 0, 30, ...str(clientId)]));
    ws.onmessage = (ev) => {
      lastIn = Date.now();
      const add = new Uint8Array(ev.data), nb = new Uint8Array(buf.length + add.length); nb.set(buf); nb.set(add, buf.length); buf = nb;
      for (;;) {
        if (buf.length < 2) break;
        let len = 0, mul = 1, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; len += (b & 127) * mul; mul *= 128; } while (b & 128);
        if (buf.length < i + len) break;
        const type = buf[0] >> 4, body = buf.subarray(i, i + len); buf = buf.slice(i + len);
        if (type === 2) { // CONNACK
          if (body[1] !== 0) { h.close('refused'); try { ws.close(); } catch (e) {} return; }
          open = true; lastIn = Date.now(); ping = setInterval(() => { if (Date.now() - lastIn > 20000) return kill(); try { ws.send(new Uint8Array([0xC0, 0])); } catch (e) {} }, 8000); h.open();
        } else if (type === 3) { // PUBLISH
          const tl = (body[0] << 8) | body[1], topic = dec.decode(body.subarray(2, 2 + tl));
          h.message(topic, dec.decode(body.subarray(2 + tl))); // yalnızca QoS 0: paket numarası yok
        }
      }
    };
    const end = (why) => { if (ping) clearInterval(ping); ping = null; const was = open; open = false; h.close(why, was); };
    ws.onclose = () => end('closed');
    // Telefon arka plana gidince ya da Wi-Fi/mobil veri değişince soket "açık" görünüp ölebilir (ne mesaj gelir ne kapanır).
    //  Sunucu her pinge cevap verir: 20 sn hiçbir şey gelmezse ya da yoklamaya 3 sn içinde cevap yoksa soket kapatılıp yeniden bağlanılır.
    const kill = () => { ws.onclose = null; ws.onmessage = null; try { ws.close(); } catch (e) {} end('stale'); };
    ws.onerror = () => {};
    return {
      subscribe(topic) { ws.send(packet(0x82, [0, 1, ...str(topic), 0])); },
      publish(topic, text) { if (!open) return false; try { ws.send(packet(0x30, [...str(topic), ...enc.encode(text)])); return true; } catch (e) { return false; } },
      close() { ws.onclose = null; if (ping) clearInterval(ping); open = false; try { ws.send(new Uint8Array([0xE0, 0])); ws.close(); } catch (e) {} },
      isOpen: () => open,
      probe() { if (!open) return; const t = Date.now(); try { ws.send(new Uint8Array([0xC0, 0])); } catch (e) { return kill(); } setTimeout(() => { if (open && lastIn < t) kill(); }, 3000); },
    };
  }

  // ---- Oda: güvenilir, sıralı mesajlaşma
  // opts: { onStatus(st), onPeer(name), onData(obj), onFull(), onLost(bool) }
  function Room(opts) {
    const me = rid();
    let code = null, broker = 0, cli = null, role = null, peer = null, peerName = '', myName = '';
    let outSeq = 0, inSeq = 0; const out = [], hold = {};
    let lastHeard = 0, lost = false, closed = false, retry = 0, hb = null, helloT = null, tryT = null, everUp = false;
    const topic = () => TOPIC(code);
    const raw = (o) => cli && cli.publish(topic(), JSON.stringify(Object.assign({ f: me }, o)));
    const status = (s) => opts.onStatus && opts.onStatus(s);

    function connect(onFail, onUp) {
      if (closed) return;
      if (cli) cli.close();
      status('baglaniyor');
      let up = false, opened = false; // opened: bu deneme hiç bağlandı mı
      const url = (root.ZNET_BROKER || BROKERS[broker]);
      clearTimeout(tryT);
      tryT = setTimeout(() => { if (!up) { cli && cli.close(); cli = null; down(); } }, 7000);
      setTimeout(() => { if (blocked && !up && !opened) { clearTimeout(tryT); cli && cli.close(); cli = null; down(); } }, 600); // sayfa yasaklıyorsa 7 sn bekleme
      const down = () => {
        clearTimeout(tryT);
        if (closed) return;
        if (!opened && onFail) return onFail();
        status('koptu');
        const wait = Math.min(8000, 1000 * 2 ** retry++);
        setTimeout(() => { if (!closed && !(cli && cli.isOpen())) connect(); }, wait);
      };
      cli = mqtt(url, 'zf-' + me + '-' + rid().slice(0, 4), {
        open() { up = true; opened = true; everUp = true; retry = 0; clearTimeout(tryT); cli.subscribe(topic()); status('bagli'); if (onUp) { onUp(); onUp = null; } setTimeout(() => { if (role === 'guest' && !peer) hello(); beat(); }, 300); },
        message(t, text) { let o; try { o = JSON.parse(text); } catch (e) { return; } if (o && o.f !== me) heard(o); },
        close() { cli = null; up = false; down(); },
      });
    }
    function beat() { if (peer) raw({ hb: outSeq, ack: inSeq, to: peer }); }
    function heard(o) {
      if (o.hello !== undefined && role === 'host') { // biri katılmak istiyor
        if (!peer || peer === o.f) { const isNew = !peer; peer = o.f; peerName = String(o.hello).slice(0, 12); lastHeard = Date.now(); raw({ welcome: myName, to: peer }); if (isNew && opts.onPeer) opts.onPeer(peerName); }
        else raw({ full: 1, to: o.f });
        return;
      }
      if (o.to && o.to !== me) return;
      if (o.full && role === 'guest' && !peer) { clearInterval(helloT); opts.onFull && opts.onFull(); return; }
      if (o.welcome !== undefined && role === 'guest') {
        if (!peer) { peer = o.f; peerName = String(o.welcome).slice(0, 12); clearInterval(helloT); lastHeard = Date.now(); opts.onPeer && opts.onPeer(peerName); }
        return;
      }
      if (o.f !== peer) return;
      lastHeard = Date.now(); if (lost) { lost = false; opts.onLost && opts.onLost(false); }
      if (o.nack) { for (let s = o.nack; s <= outSeq; s++) raw({ s, d: out[s - 1], to: peer }); return; }
      if (o.hb !== undefined) { if (o.hb > inSeq) raw({ nack: inSeq + 1, to: peer }); return; }
      if (o.s) {
        if (o.s <= inSeq) return;
        if (o.s > inSeq + 1) { hold[o.s] = o.d; raw({ nack: inSeq + 1, to: peer }); return; }
        deliver(o.d);
        while (hold[inSeq + 1] !== undefined) { const d = hold[inSeq + 1]; delete hold[inSeq + 1]; deliver(d); }
      }
    }
    function deliver(d) { inSeq++; try { opts.onData && opts.onData(d); } catch (e) { console.error(e); } }
    function hello() { if (peer) return; raw({ hello: myName }); }
    function startTimers() {
      hb = setInterval(() => {
        beat();
        if (peer && !lost && Date.now() - lastHeard > 12000) { lost = true; opts.onLost && opts.onLost(true); }
        if (!closed && !(cli && cli.isOpen()) && everUp && document.visibilityState === 'visible') { /* yeniden bağlanma zaten sırada */ }
      }, 3000);
      document.addEventListener('visibilitychange', onVis); root.addEventListener('online', onVis); root.addEventListener('pageshow', onVis);
    }
    function onVis() { if (document.visibilityState !== 'visible' || closed) return; if (!(cli && cli.isOpen())) { retry = 0; connect(); } else { cli.probe(); beat(); } } // ekrana dönünce soket yoklanır
    return {
      me,
      get code() { return code; }, get role() { return role; }, get peerName() { return peerName; }, get hasPeer() { return !!peer; },
      host(name, done) { // sırayla sunucuları dener, ilk açılan sunucuda oda kurar
        role = 'host'; myName = name; startTimers();
        const go = (i) => {
          if (i >= BROKERS.length || blocked) { status('yok'); return done && done(null); }
          broker = i; code = String(i + 1) + String(1000 + Math.floor(Math.random() * 9000));
          connect(() => go(i + 1), () => done && done(code));
        };
        go(0);
      },
      join(c, name, done) {
        c = String(c).replace(/\D/g, '');
        if (c.length !== 5 || +c[0] < 1 || +c[0] > BROKERS.length) return done && done('kod');
        role = 'guest'; myName = name; code = c; broker = +c[0] - 1; startTimers();
        let said = false; const fail = (why) => { if (said || peer) return; said = true; clearInterval(helloT); done && done(why); };
        connect(() => { status('yok'); fail('sunucu'); });
        helloT = setInterval(hello, 2000);
        setTimeout(() => { if (!closed) fail('bulunamadi'); }, 20000);
      },
      send(d) { outSeq++; out.push(d); raw({ s: outSeq, d, to: peer }); },
      close() { closed = true; clearInterval(hb); clearInterval(helloT); clearTimeout(tryT); document.removeEventListener('visibilitychange', onVis); root.removeEventListener('online', onVis); root.removeEventListener('pageshow', onVis); if (cli) { if (peer) this.send({ t: 'leave' }); const c = cli; setTimeout(() => c.close(), 200); } },
      connected: () => !!(cli && cli.isOpen()),
    };
  }
  root.ZNet = { Room, BROKERS, blocked: () => blocked };
})(window);
