// BiciTaller · Función "servidor" (Supabase → Edge Functions → nombre: servidor)
//  1) { accion: 'crear_cuenta' }  El administrador crea talleres y socios; el dueño crea a su equipo.
//  2) { accion: 'borrar' }        Administrador (o socio con motivo): borra un usuario o un taller completo.
//  3) { accion: 'actualizar_bd' } Solo el administrador: instala la base de datos que viene con esta versión de la función.
//  4) { accion: 'ping' }          Diagnóstico.
//  3) sin acción (cada minuto, pg_cron): envía por push los avisos nuevos de la campanita.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

// ---------- G61 a · 📲 Push insistente (núcleo push.sql): cada aviso lleva su "grupo"; el celular confirma al recibirlo
// (service worker → cfx_push_recibido). Sin confirmación se reenvía a 1, 2, 5, 10, 15, 30 min y luego cada 1 h, hasta 48 h.
// deno-lint-ignore no-explicit-any
type Rpc = { rpc: (f: string, a?: Record<string, unknown>) => any };
type SubPush = { endpoint: string; p256dh: string; auth: string };
const ACK_URL = (Deno.env.get('SUPABASE_URL') || '') + '/rest/v1/rpc/cfx_push_recibido';
const ACK_KEY = Deno.env.get('SUPABASE_ANON_KEY') || '';
const grupos = () => { const m = new Map<string, string>(); return (k: string) => { if (!m.has(k)) m.set(k, crypto.randomUUID()); return m.get(k)!; }; };
function conAck(payload: string, grupo: string) {
  try { const o = JSON.parse(payload); o.ack = grupo; o.ackUrl = ACK_URL; o.ackKey = ACK_KEY; return JSON.stringify(o); } catch { return payload; }
}
async function anotarPush(s: Rpc, lista: (SubPush & { grupo: string; payload: string })[]) {
  if (!lista.length) return;
  try { const r = await s.rpc('cfx_push_anotar', { p_lista: lista.map((x) => ({ grupo: x.grupo, endpoint: x.endpoint, p256dh: x.p256dh, auth: x.auth, payload: x.payload })) }); if (r.error && r.error.code !== 'PGRST202') await anotarFalla(s, 'push (cfx_push_anotar)', r.error); } catch { /* sin push.sql todavía */ }
}
async function reintentarPush(s: Rpc, preparar: () => Promise<boolean>) {
  let data: (SubPush & { payload: string })[] | null = null;
  try { const r = await s.rpc('cfx_push_tomar'); data = r.error ? null : r.data; } catch { return 0; }
  if (!data?.length || !(await preparar())) return 0;
  let n = 0;
  await Promise.allSettled(data.map(async (e) => {
    try { await webpush.sendNotification({ endpoint: e.endpoint, keys: { p256dh: e.p256dh, auth: e.auth } }, e.payload, { TTL: 86400, urgency: 'high' }); n++; }
    catch (err) { const c = (err as { statusCode?: number })?.statusCode; if (c === 404 || c === 410) await s.rpc('cfx_push_muerto', { p_endpoint: e.endpoint }); }
  }));
  return n;
}
// G217 · 🛟 Fallas del servidor → cfx_errores (CM → 🩺 Salud), igual que Estaciona (G214 parte 4). La base decide: con el capturador apagado no guarda nada. Nunca frena ni rompe la función (tope 3 s).
//   o.n = cuántas veces · o.r = cuántas se arreglan solas (el push se reenvía). Lo que se anota no lleva a quién ni qué se envió.
type Falla = { message?: string; code?: string; statusCode?: number; stack?: string };
async function anotarFalla(s: Rpc, donde: string, e: unknown, o: { st?: number; n?: number; r?: number } = {}) {
  try {
    const x = (e || {}) as Falla, m = [o.st || 500, x.code, x.message || String(e)].filter(Boolean).join(' · '), pila = String(x.stack || '').split('\n').slice(1, 4).join('\n');
    let t: number | undefined;
    await Promise.race([
      s.rpc('cfx_error_lote', { p_lote: [{ t: 'funcion', b: 'servidor', m, d: 'función servidor · ' + donde + (pila ? '\n' + pila : ''), n: String(o.n || 1), r: String(o.r || 0) }] }),
      new Promise((ok) => { t = setTimeout(ok, 3000); }),
    ]);
    clearTimeout(t);
  } catch { /* anotar nunca rompe la función */ }
}
// Push que el servicio (Google, Apple…) no aceptó: 1 anotación por código. 404/410 = celular dado de baja, no es falla. Ocupado o sin red: se reenvía solo (cfx_push_tomar).
async function anotarPushFallido(s: Rpc, errores: unknown[]) {
  const cuenta: Record<number, number> = {};
  for (const e of errores) { const c = (e as Falla)?.statusCode || 503; if (c !== 404 && c !== 410) cuenta[c] = (cuenta[c] || 0) + 1; }
  for (const [c, n] of Object.entries(cuenta)) await anotarFalla(s, 'push', { message: 'El servicio de push no aceptó el aviso' }, { st: +c, n, r: +c === 429 || +c >= 500 ? n : 0 });
}
import postgres from 'npm:postgres@3.4.4';
import { INSTALAR, DB_VERSION } from './instalar.ts';

const VERSION = '2.6';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const db = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Cuenta = { email?: string; password?: string; nombre?: string; telefono?: string; rol?: string; taller_nombre?: string; taller_id?: string };

async function crearCuenta(jwt: string, b: Cuenta) {
  const s = db();
  const { data: who, error: e0 } = await s.auth.getUser(jwt);
  if (e0 || !who?.user) return { ok: false, error: 'Inicia sesión de nuevo' };
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  if (password.length < 6) return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres' };
  const { data: prep, error: e1 } = await s.rpc('preparar_cuenta', {
    p_caller: who.user.id, p_email: email, p_nombre: String(b.nombre || ''), p_telefono: String(b.telefono || ''),
    p_rol: ['socio', 'taller', 'equipo', 'cliente'].includes(String(b.rol)) ? b.rol : 'equipo', p_taller_nombre: String(b.taller_nombre || ''),
    p_taller: /^[0-9a-f-]{36}$/i.test(String(b.taller_id || '')) ? b.taller_id : null,
  });
  if (e1) return { ok: false, error: e1.message };
  if (!prep?.ok) return prep;
  const { data: nu, error: e2 } = await s.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { nombre: String(b.nombre || '').trim() },
  });
  if (e2 || !nu?.user) {
    await s.rpc('cancelar_invitacion', { p_email: email });
    const m = (e2 && e2.message) || 'No se pudo crear la cuenta';
    if (!/already|registered|exists|password|invalid/i.test(m)) await anotarFalla(s, 'crear_cuenta', e2 || { message: m });
    return { ok: false, error: /already|registered|exists/i.test(m) ? 'Ese correo ya tiene cuenta' : m };
  }
  return { ok: true, id: nu.user.id };
}

async function borrar(jwt: string, b: { tipo?: string; id?: string; motivo?: string }) {
  const s = db();
  const { data: who, error: e0 } = await s.auth.getUser(jwt);
  if (e0 || !who?.user) return { ok: false, error: 'Inicia sesión de nuevo' };
  if (!/^[0-9a-f-]{36}$/i.test(String(b.id || ''))) return { ok: false, error: 'Dato no válido' };
  const { data: prep, error: e1 } = await s.rpc('preparar_borrado', { p_caller: who.user.id, p_tipo: b.tipo === 'taller' ? 'taller' : 'perfil', p_id: b.id,
    p_motivo: String(b.motivo || '').slice(0, 200) || null });
  if (e1) return { ok: false, error: e1.message };
  if (!prep?.ok) return prep;
  let n = 0;
  for (const id of prep.ids as string[]) {
    const { error } = await s.auth.admin.deleteUser(id);
    if (!error) n++; else await anotarFalla(s, 'borrar', error);
  }
  if (prep.taller) await s.rpc('borrar_taller', { p_id: prep.taller });
  return { ok: true, borrados: n };
}

// Botón "Actualizar base de datos": ejecuta supabase/instalar.sql, que viaja DENTRO de esta función
// (queda fijo al publicarla; no se descarga nada al momento). Se puede repetir: no borra datos.
async function actualizarBd(jwt: string) {
  const s = db();
  const { data: who, error: e0 } = await s.auth.getUser(jwt);
  if (e0 || !who?.user) return { ok: false, error: 'Inicia sesión de nuevo' };
  const { data: adminEmail } = await s.rpc('admin_email');
  const { data: yo } = await s.from('perfiles').select('rol, suspendido').eq('id', who.user.id).maybeSingle();
  if (!yo || yo.rol !== 'admin' || yo.suspendido || !who.user.email_confirmed_at ||
      String(who.user.email || '').toLowerCase() !== String(adminEmail || '').toLowerCase()) {
    return { ok: false, error: 'Solo el administrador actualiza la base de datos' };
  }
  const dbUrl = Deno.env.get('SUPABASE_DB_URL');
  if (!dbUrl) return { ok: false, error: 'La función no tiene acceso a la base de datos (falta SUPABASE_DB_URL)' };
  const { data: antes } = await s.rpc('db_version');
  const sql = postgres(dbUrl, { prepare: false, max: 1, idle_timeout: 5, connect_timeout: 20 });
  try {
    await sql.unsafe(INSTALAR);
    const r = await sql`select public.db_version() as v`;
    return { ok: true, antes: antes || '?', ahora: r[0]?.v || DB_VERSION };
  } catch (e) {
    await anotarFalla(s, 'actualizar_bd', e);
    return { ok: false, error: 'La base de datos rechazó la actualización: ' + String((e as Error).message || e).slice(0, 300) };
  } finally {
    await sql.end({ timeout: 5 }).catch(() => {});
  }
}

async function enviarPush() {
  const s = db();
  const { data, error } = await s.rpc('push_pendientes');
  if (error) throw error;
  const envios = (data?.envios || []) as { endpoint: string; p256dh: string; auth: string; titulo: string; cuerpo: string; url: string; id: string }[];
  const claves = data?.claves || {};
  const reenviados = await reintentarPush(s, async () => { if (!claves.publica || !claves.privada) return false; webpush.setVapidDetails('mailto:soporte@bicitaller.app', claves.publica, claves.privada); return true; });
  if (!envios.length) return { enviados: 0, reenviados };
  if (!claves.publica || !claves.privada) await anotarFalla(s, 'push', { message: 'Faltan las claves push (Admin → Ajustes)' });
  if (!claves.publica || !claves.privada) return { enviados: 0, error: 'Faltan las claves push (Admin → Ajustes → Notificaciones)' };
  webpush.setVapidDetails('mailto:soporte@bicitaller.app', claves.publica, claves.privada);
  let ok = 0, malos = 0; const errores: unknown[] = [];
  const gr = grupos();
  for (let i = 0; i < envios.length; i += 50) {
    const lote = envios.slice(i, i + 50).map((e) => { const g = gr(String(e.id)); return { ...e, grupo: g, payload: conAck(JSON.stringify({ title: e.titulo, body: e.cuerpo, url: e.url || '/', tag: e.id }), g) }; });
    await anotarPush(s, lote);
    const res = await Promise.allSettled(lote.map((e) => webpush.sendNotification(
      { endpoint: e.endpoint, keys: { p256dh: e.p256dh, auth: e.auth } }, e.payload, { TTL: 86400, urgency: 'high' })));
    for (let j = 0; j < res.length; j++) {
      const r = res[j];
      if (r.status === 'fulfilled') ok++;
      else {
        malos++; errores.push(r.reason);
        const code = (r.reason as { statusCode?: number })?.statusCode;
        if (code === 404 || code === 410) await s.rpc('push_borrar_endpoint', { p_endpoint: lote[j].endpoint });
      }
    }
  }
  await anotarPushFallido(s, errores);
  return { enviados: ok, fallidos: malos, reenviados };
}

// G37 · Entrar con QR ({accion: 'qr_entrar'}): el computador entra con la sesión que aprobó el celular (núcleo qr.js + qr.sql).
async function qrEntrar(b: { token?: string; secreto?: string }) {
  const s = db();
  const { data: email, error } = await s.rpc('cfx_qr_canjear', { p_token: String(b.token || ''), p_secreto: String(b.secreto || '') });
  if (error) return { ok: false, error: 'Actualiza la base de datos (falta Entrar con QR)' };
  if (!email) return { ok: false, error: 'El código venció o ya se usó' };
  const { data, error: e2 } = await s.auth.admin.generateLink({ type: 'magiclink', email: String(email) });
  if (e2) await anotarFalla(s, 'qr_entrar', e2);
  if (e2 || !data?.properties?.hashed_token) return { ok: false, error: 'No se pudo abrir la sesión' };
  return { ok: true, token_hash: data.properties.hashed_token };
}

// G211 · 🔒 Quién gatilla el POST sin acción (push, cola, limpieza): el cron de la base (manda { cron: cfx_cron_clave() }), la clave de servicio
// o, con `sesion`, alguien con sesión iniciada (las apps "empujan" el push al tiro). Base vieja sin cfx_cron_clave: pasa como antes.
// deno-lint-ignore no-explicit-any
async function llamadaInterna(s: any, req: Request, body: { cron?: unknown } | null, sesion = false): Promise<boolean> {
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const srv = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (srv && jwt === srv) return true;
  const { data: k, error } = await s.rpc('cfx_cron_clave');
  if (error) return error.code === 'PGRST202' || error.code === '42883';
  if (typeof k === 'string' && k !== '' && String(body?.cron || '') === k) return true;
  if (!sesion || !jwt) return false;
  const { data } = await s.auth.getUser(jwt);
  return !!data?.user;
}
const NO_AUTORIZADO = { ok: false, error: 'No autorizado: solo el cron de la base, el administrador o una sesión iniciada' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  // G99 a ⚡ Aviso de Mercado Pago (webhook): no se confía en lo que llega; la base vuelve a preguntarle a MP por esa referencia.
  { const ref = new URL(req.url).searchParams.get('cfx_mp'); if (ref) { try { const r = await db().rpc('cfx_mp_aviso', { p_ref: ref.slice(0, 80) }); if (r.error) throw r.error; } catch (e) { await anotarFalla(db(), 'aviso de pago (cfx_mp_aviso)', e); /* el cron revisa igual */ } if (new URL(req.url).searchParams.get('cfx_volver')) { try { const { data: v, error: ev } = await db().rpc('cfx_pago_volver', { p_ref: ref.slice(0, 80) }); if (ev) await anotarFalla(db(), 'volver del pago (cfx_pago_volver)', ev); if (typeof v === 'string' && /^https:\/\/[^\s"<>]+$/.test(v)) return new Response(null, { status: 303, headers: { ...CORS, Location: v } }); } catch { /* sin regreso */ } } return new Response('ok', { headers: CORS }); } }
  let paso = 'push';
  try {
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    if (body?.accion === 'ping') return json({ ok: true, version: VERSION, db_version: DB_VERSION, servicio: !!Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), bd: !!Deno.env.get('SUPABASE_DB_URL') });
    if (body?.accion === 'qr_entrar') { paso = 'qr_entrar'; return json(await qrEntrar(body)); }
    if (body?.accion === 'actualizar_bd') {
      const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      try { return json(await actualizarBd(jwt)); }
      catch (e) { await anotarFalla(db(), 'actualizar_bd', e); return json({ ok: false, error: 'Error del servidor: ' + String((e as Error).message || e) }); }
    }
    if (body?.accion === 'crear_cuenta') {
      const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      try { return json(await crearCuenta(jwt, body)); }
      catch (e) { await anotarFalla(db(), 'crear_cuenta', e); return json({ ok: false, error: 'Error del servidor: ' + String((e as Error).message || e) }); }
    }
    if (body?.accion === 'borrar') {
      const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      try { return json(await borrar(jwt, body)); }
      catch (e) { await anotarFalla(db(), 'borrar', e); return json({ ok: false, error: 'Error del servidor: ' + String((e as Error).message || e) }); }
    }
    if (!(await llamadaInterna(db(), req, body, true))) return json(NO_AUTORIZADO, 401);
    return json(await enviarPush());
  } catch (e) {
    await anotarFalla(db(), paso, e);
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
