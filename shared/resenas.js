/* Copia reducida: se edita en centromando/nucleo/resenas.js */
(function(){"use strict";if(window.CFX_RESENAS&&!window.CFX_RESENAS.cargador)return;const CSS=".cfx-rs{display:grid;gap:10px;min-width:0;max-width:640px;margin:0 auto}.cfx-rs h2{margin:0;font-size:17p\
x}.cfx-rs p{margin:2px 0}.cfx-rs-sut{color:var(--cfx-texto-2,#71717a);font-size:13px}.cfx-rs-c{border:1px solid var(--cfx-borde,#d4d4d8);border-radius:var(--cfx-radio,14px);padding:12px;display:grid;g\
ap:8px;min-width:0}.cfx-rs input{width:100%;box-sizing:border-box;min-height:44px;border-radius:12px;border:1px solid var(--cfx-borde,#d4d4d8);background:var(--cfx-campo,transparent);color:inherit;fon\
t:inherit;padding:8px 10px}.cfx-rs-bt{display:flex;align-items:center;justify-content:center;text-decoration:none;min-height:44px;min-width:44px;border-radius:12px;border:1px solid var(--cfx-borde,#d4\
d4d8);background:var(--cfx-campo,transparent);color:inherit;font:inherit;font-weight:600;cursor:pointer;padding:6px 12px;box-sizing:border-box}.cfx-rs-bt.pri{width:100%;border:0;background:var(--brand\
,var(--marca,#059669));color:#fff;font-weight:800}.cfx-rs-bt:disabled{opacity:.5}.cfx-rs-dlg{border:0;border-radius:18px;padding:18px;max-width:min(420px,calc(100vw - 32px));background:var(--cfx-fondo\
,var(--bg,#fff));color:var(--cfx-texto,inherit)}.cfx-rs-dlg::backdrop{background:rgba(0,0,0,.5)}.cfx-rs-dos{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}";function estilo(){if(!document.
getElementById("cfx-rs-css")){const s=document.createElement("style");s.id="cfx-rs-css",s.textContent=CSS,document.head.appendChild(s)}}function h(tag,at,...hijos){const e=document.createElement(tag);
return Object.entries(at||{}).forEach(([k,v])=>{v==null||v===!1||(k.startsWith("on")?e.addEventListener(k.slice(2),v):k==="class"?e.className=v:e.setAttribute(k,v===!0?"":v))}),hijos.flat().forEach(x=>{
x!=null&&x!==!1&&e.append(x.nodeType?x:String(x))}),e}const limpio=l=>{const u=String(l||"").trim();return/^https:\/\/[^\s<>"]+$/.test(u)?u:""},aviso=t=>window.CFX_AVISO?window.CFX_AVISO(t):window.CFX_DIALOGO?
window.CFX_DIALOGO.avisar(t):alert(t);function pedir(link,o){o=o||{};const u=limpio(link);if(!u)return!1;estilo();const d=h("dialog",{class:"cfx-rs-dlg","aria-label":"Reseña en Google"},h("h2",null,"\
⭐ ¡Gracias!"),h("p",null,o.texto||"¿Nos ayudas con una reseña en Google? Así más gente conoce "+(o.nombre||"el negocio")+". Es 1 minuto."),h("div",{class:"cfx-rs-dos"},h("button",{class:"cfx-rs\
-bt",type:"button",onclick:()=>d.close()},"Ahora no"),h("a",{class:"cfx-rs-bt pri",id:"cfxRsGoogle",target:"_blank",rel:"noopener",href:u,onclick:()=>setTimeout(()=>d.close(),400)},"⭐ Dejar reseña")));
return d.addEventListener("close",()=>d.remove()),document.body.appendChild(d),typeof d.showModal=="function"?d.showModal():d.setAttribute("open",""),!0}async function panel(zona,o){if(estilo(),o=o||{},
typeof o.rpc!="function")throw new Error("Falta rpc");const caja=h("div",{class:"cfx-rs"});zona.replaceChildren(caja);const pint=E=>{const inp=h("input",{id:"rsLink",inputmode:"url",maxlength:"300",placeholder:"\
https://g.page/r/…/review",value:E.link||"","aria-label":"Link de Google"}),bt=h("button",{class:"cfx-rs-bt pri",type:"button",id:"rsGuardar"},"Guardar");bt.addEventListener("click",async()=>{const v=inp.
value.trim();if(v&&!limpio(v))return aviso("El link de Google debe empezar con https://");bt.disabled=!0;try{const r=await o.rpc("cfx_resenas_guardar",{p_link:v});E.link=r&&r.link||"",aviso(E.link?"⭐ \
Link guardado":"Link borrado"),pint(E)}catch(e){window.CFX_ERRORES&&CFX_ERRORES.falla(e,"resenas"),aviso(e&&e.message||"No se pudo guardar"),bt.disabled=!1}}),caja.replaceChildren(h("h2",null,"⭐ Reseñ\
as en Google"),h("p",{class:"cfx-rs-sut"},"Si un cliente te pone 4 o 5 estrellas, le pedimos su reseña en Google con este link. Lo sacas en Google Maps → tu negocio → Pedir reseñas."),E.dueno?h(
"div",{class:"cfx-rs-c"},inp,bt,E.activo===!1?h("p",{class:"cfx-rs-sut"},"🧩 Queda guardado, pero el cliente lo ve cuando actives el módulo ⭐ Reseñas en Google."):null,E.activo===!1&&o.probar?h(
"button",{class:"cfx-rs-bt",type:"button",id:"rsProbar",onclick:()=>o.probar("resenas")},"🧩 Ver el módulo"):null,E.link?h("a",{class:"cfx-rs-bt",href:limpio(E.link),target:"_blank",rel:"noopener"},
"Probar el link ↗"):null):h("p",{class:"cfx-rs-c"},"Solo el dueño puede cambiar el link."))};caja.append(h("p",{class:"cfx-rs-sut"},"Cargando…"));try{pint(await o.rpc("cfx_resenas_estado",{})||{})}catch(e){
window.CFX_ERRORES&&CFX_ERRORES.falla(e,"resenas"),caja.replaceChildren(h("p",{class:"cfx-rs-sut"},"⚠️ "+(e&&e.message||"No se pudo cargar")))}}window.CFX_RESENAS={pedir,panel}})();
