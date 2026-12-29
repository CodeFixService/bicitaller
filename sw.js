/* BiciTaller · Service worker
   G227: cada teléfono abre con la versión que tiene guardada (al instante y con mala señal). Antes preguntaba por internet cada archivo en cada apertura.
   La versión nueva llega como en las otras apps: al administrador apenas se publica; a los demás cuando se libera, con "🔄 Actualizar".
   Cada versión vive en su propio caché "bt-app-<versión>" y "bt-meta" guarda cuál se está usando. También recibe las notificaciones. */
// G227: la lista no lleva los íconos de 512 (los pide el teléfono al instalar) ni las letras que casi nadie usa: la elegida se guarda al usarla.
//   'x/' ya es la página 'x/index.html': no se baja dos veces. 'no-cache' = pregunta si cambió; lo que ya bajó la página no se baja de nuevo.
//   app.css y app.js van con el mismo '?v=' que usan las páginas: con otra dirección se bajarían dos veces.
const BASE = ['./', 'manifest.webmanifest', 'icons/icon-192.png',
  'shared/app.css?v=2.2', 'shared/app.js?v=2.2', 'shared/adelanto.js', 'shared/tarde.js', 'shared/publica.js', 'shared/ayuda-mas.js', 'shared/errores.js', 'shared/cola.js', 'shared/empresa.js', 'shared/buscar.js', 'shared/limpiar.js', 'shared/equipos.js', 'shared/filtro.js', 'shared/vendor/letras/inter.woff2', 'shared/ui.js', 'shared/vendor/bootstrap-utilities.min.css', 'shared/seguro.js', 'shared/vitrina.js', 'shared/datos.js', 'shared/carga.js', 'shared/ayuda.js', 'shared/fechas.js', 'shared/midominio.js', 'shared/encargos.js', 'shared/garantias.js', 'shared/ficha.js', 'shared/tallas.js', 'shared/arriendos.js', 'shared/ofertas.js', 'shared/ia.js', 'shared/est-motor.js', 'shared/est-importador.js', 'shared/est-links.js', 'shared/estudio.js', 'shared/recurrente.js', 'shared/cierre.js', 'shared/qr.js', 'shared/comprobante.js', 'shared/tap.js', 'shared/boleta.js', 'shared/modulos.js', 'shared/premium.js', 'shared/humano.js', 'shared/verificar.js', 'shared/pagos.js', 'shared/respaldo.js', 'shared/voz.js', 'shared/fotos.js', 'shared/fabrica.js', 'shared/catalogo.js', 'shared/ingreso.js', 'shared/auto.js', 'shared/barra.js', 'shared/tema.css', 'shared/iconos.js', 'shared/instalar.js', 'shared/config.js', 'shared/vendor/supabase.js', 'shared/vendor/qrcode.js', 'shared/vendor/leaflet.js', 'shared/vendor/leaflet.css',
  'admin/', 'admin/admin.js', 'taller/', 'taller/taller.js', 'cliente/', 't/', 'r/', 'n/', 'd/', 'u/', 'p/', 'g/', 'legal/'];
const META = 'bt-meta';
let reinstalando = null;
const pedirVersion = () => fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.json()).then((j) => String(j.version));

// Algunos hostings (Cloudflare) redirigen ".../index.html" a ".../": se guarda una copia sin la marca de redirección.
async function limpia(res) {
  if (!res || !res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}
async function versionActual() {
  const r = await (await caches.open(META)).match('actual');
  return r ? r.text() : null;
}
// G227 🔤 Las letras ya guardadas pasan de una versión a otra (la elegida sigue sirviendo sin internet). Si algún día cambia una letra, va con otro nombre.
async function traerLetras(c, pre) {
  for (const k of await caches.keys()) {
    if (!k.startsWith(pre)) continue;
    const v = await caches.open(k);
    for (const r of await v.keys()) if (/\/vendor\/letras\//.test(r.url) && !(await c.match(r))) await c.put(r, await v.match(r));
  }
}
// Descarga todos los archivos de una versión y la deja como la actual (si falta algo, no cambia nada).
async function instalarVersion(v) {
  const c = await caches.open('bt-app-' + v);
  const marca = '?v=' + v + '&t=' + Date.now();
  const conf = await (await fetch('shared/config.js' + marca, { cache: 'no-store' })).text();
  if (!conf.includes("VERSION: '" + v + "'")) throw new Error('La versión ' + v + ' aún se está publicando. Prueba de nuevo en unos minutos.');
  await Promise.all(BASE.map(async (f) => {
    const res = await fetch(f, { cache: 'no-cache' });
    if (!res.ok) throw new Error('No se pudo descargar ' + f);
    await c.put(new Request(f), await limpia(res));
  }));
  await traerLetras(c, 'bt-app-');
  await (await caches.open(META)).put('actual', new Response(v));
  for (const k of await caches.keys()) if (k.startsWith('bt-') && k !== META && k !== 'bt-app-' + v) await caches.delete(k);
  return v;
}

// G227: si ya hay un sw.js trabajando, el nuevo toma el mando al cerrar la app. Relevarlo con la app abierta dejaba a veces la recarga pegada (3 a 10 % en las pruebas).
//   La versión no espera por esto: "Actualizar" la baja con cualquiera de los dos.
self.addEventListener('install', (e) => {
  // Primera vez en este celular: guarda la versión publicada hoy. Si ya había una, la conserva.
  e.waitUntil(versionActual().then((v) => v || pedirVersion().then(instalarVersion)).catch((err) => cfxFalla(err, 'install')).then(() => self.registration.active || self.skipWaiting()));
});
// La copia de antes de G227 (bt-v2.75) sobra cuando ya hay una versión completa guardada.
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  await self.clients.claim();
  const v = await versionActual();
  if (!v || !(await caches.has('bt-v2.75'))) return;
  await caches.delete('bt-v2.75');
  // Esa copia mostraba siempre lo último publicado: si salió otra versión mientras este sw.js esperaba, se baja, para no volver atrás.
  pedirVersion().then((n) => n !== v && instalarVersion(n)).catch(() => {});
})()));

// Botón "Actualizar": baja la versión publicada y avisa cuando está lista.
self.addEventListener('message', (e) => {
  if (!e.data || e.data.tipo !== 'actualizar') return;
  const port = e.ports && e.ports[0];
  e.waitUntil(pedirVersion().then(instalarVersion)
    .then((v) => port && port.postMessage({ ok: true, version: v }))
    .catch((err) => port && port.postMessage({ ok: false, error: (err && err.message) || String(err) })));
});

// Primero la versión guardada; si falta un archivo, se pide a internet.
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // Supabase y otros: siempre a internet
  if (/\/(version\.json|sw\.js)$/.test(url.pathname)) return; // siempre desde internet
  e.respondWith((async () => {
    const v = await versionActual();
    if (!v && !reinstalando) reinstalando = pedirVersion().then(instalarVersion).catch((err) => cfxFalla(err, 'install')).then(() => { reinstalando = null; });
    const c = v ? await caches.open('bt-app-' + v) : null;
    const hit = c && (await c.match(req, { ignoreSearch: true }) || (/\/index\.html$/.test(url.pathname) && await c.match(url.pathname.replace(/index\.html$/, ''))));
    if (hit) return limpia(hit);
    try {
      const res = await limpia(await fetch(req));
      if (res.ok && c && url.pathname.startsWith(new URL(self.registration.scope).pathname)) c.put(req, res.clone());
      return res;
    } catch (err) {
      // Sin internet: lo guardado, aunque sea de la copia anterior a G227 (si aún no se alcanza a bajar una versión completa).
      const g = await caches.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await caches.match('./', { ignoreSearch: true }));
      if (g) return limpia(g);
      return Response.error();
    }
  })());
});

// G61 a 📲 Confirma al servidor que el aviso llegó (así deja de reenviarlo). Sin red: el servidor reintenta.
function cfxAck(e, d) {
  if (!d || !d.ack || !/^https:\/\//.test(d.ackUrl || '')) return;
  e.waitUntil(fetch(d.ackUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: d.ackKey || '', Authorization: 'Bearer ' + (d.ackKey || '') }, body: JSON.stringify({ p_grupo: d.ack }) }).catch(() => {}));
}
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: e.data && e.data.text() }; }
  cfxAck(e, d);
  e.waitUntil(self.registration.showNotification(d.title || 'BiciTaller', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge.png', tag: d.tag, data: { url: d.url || '/' }, renotify: !!d.tag, vibrate: [200, 100, 200]
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url || '/').replace(/^\//, ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    for (const c of l) { if (c.url.split('#')[0] === url.split('#')[0] && 'focus' in c) { c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});

// >>> CFX fallas del service worker (no editar aquí: nucleo/sw-errores.js con sincronizar.py)
// G214 parte 4 · 🛟 Fallas del service worker (avisos push, instalar la app en el teléfono, tocar una notificación). Antes nadie las veía: aquí no hay página ni CFX_ERRORES.
//   Se las pasa a una página abierta (errores.js decide: apagado no hace nada). Si no hay ninguna (llegó un push con la app cerrada), van directo a la base con la dirección que trae el push.
//   Sin internet no es falla. Envuelve waitUntil: mira la falla y la deja seguir igual. sincronizar.py lo copia al final del sw.js de cada app.
async function cfxFalla(err, donde, push) {
  try {
    const m = String((err && err.message) || err || '').slice(0, 300), lista = donde === 'install' ? (typeof ARCHIVOS !== 'undefined' ? ARCHIVOS : typeof FILES !== 'undefined' ? FILES : typeof BASE !== 'undefined' ? BASE : []) : [];
    if (!m || navigator.onLine === false || /aún se está publicando|AbortError/.test(m)) return;
    const f = { m, d: 'sw.js · ' + donde, lista: lista.map((x) => new URL(x, self.registration.scope).href) };
    const [c] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (c) { c.postMessage({ cfxFalla: f }); return; }
    if (!push || !/^https:\/\/.+\/cfx_push_recibido$/.test(push.ackUrl || '') || /Failed to fetch|NetworkError|Load failed/i.test(m)) return;
    await fetch(push.ackUrl.replace(/cfx_push_recibido$/, 'cfx_error_lote'), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: push.ackKey || '', Authorization: 'Bearer ' + (push.ackKey || '') },
      body: JSON.stringify({ p_lote: [{ t: 'js', m, d: f.d, b: 'service worker', n: 1 }] }) });
  } catch (e) { /* anotar nunca rompe el service worker */ }
}
(() => {
  try {
    const w0 = ExtendableEvent.prototype.waitUntil;
    ExtendableEvent.prototype.waitUntil = function (p) {
      let push = null; try { push = this.type === 'push' && this.data ? this.data.json() : null; } catch (e) { /* no era JSON */ }
      w0.call(this, Promise.resolve(p).then(() => {}, (e) => cfxFalla(e, this.type, push)));
      return w0.call(this, p);
    };
    self.addEventListener('error', (e) => { cfxFalla(e.error || e.message, 'error'); });
    self.addEventListener('unhandledrejection', (e) => { cfxFalla(e.reason, 'promesa'); });
  } catch (e) { /* navegador antiguo: igual que antes */ }
})();
// <<< CFX fallas del service worker
