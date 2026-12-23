/* Copia reducida: se edita en centromando/nucleo/cupones.js */
(function(){"use strict";if(window.CFX_CUPONES&&!window.CFX_CUPONES.cargador)return;const CSS=".cfx-cu{display:grid;gap:10px;min-width:0;max-width:640px;margin:0 auto}.cfx-cu h2{margin:0;font-size:17p\
x}.cfx-cu p{margin:2px 0}.cfx-cu-sut{color:var(--cfx-texto-2,#71717a);font-size:13px}.cfx-cu-c{border:1px solid var(--cfx-borde,#d4d4d8);border-radius:var(--cfx-radio,14px);padding:12px;display:grid;g\
ap:8px;min-width:0}.cfx-cu-f{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cfx-cu-f>:first-child{grid-column:1/-1}.cfx-cu input{width:100%;box-sizing:border-box;min-height:44px;border-radius:12p\
x;border:1px solid var(--cfx-borde,#d4d4d8);background:var(--cfx-campo,transparent);color:inherit;font:inherit;padding:8px 10px;min-width:0}.cfx-cu-bt{display:flex;align-items:center;justify-content:c\
enter;min-height:44px;min-width:44px;border-radius:12px;border:1px solid var(--cfx-borde,#d4d4d8);background:var(--cfx-campo,transparent);color:inherit;font:inherit;font-weight:600;cursor:pointer;padd\
ing:6px 12px;box-sizing:border-box}.cfx-cu-bt.pri{width:100%;border:0;background:var(--brand,var(--marca,#059669));color:#fff;font-weight:800}.cfx-cu-bt:disabled{opacity:.5}.cfx-cu-l{list-style:none;m\
argin:0;padding:0;display:grid;gap:6px}.cfx-cu-l li{display:flex;gap:8px;align-items:center;border:1px solid var(--cfx-borde,#d4d4d8);border-radius:12px;padding:8px 10px;min-width:0}.cfx-cu-l li>div{f\
lex:1;min-width:0;overflow-wrap:anywhere}.cfx-cu-l .venc{opacity:.6}";function estilo(){if(!document.getElementById("cfx-cu-css")){const s=document.createElement("style");s.id="cfx-cu-css",s.textContent=
CSS,document.head.appendChild(s)}}function h(tag,at,...hijos){const e=document.createElement(tag);return Object.entries(at||{}).forEach(([k,v])=>{v==null||v===!1||(k.startsWith("on")?e.addEventListener(
k.slice(2),v):k==="class"?e.className=v:e.setAttribute(k,v===!0?"":v))}),hijos.flat().forEach(x=>{x!=null&&x!==!1&&e.append(x.nodeType?x:String(x))}),e}const aviso=t=>window.CFX_AVISO?window.CFX_AVISO(
t):window.CFX_DIALOGO?window.CFX_DIALOGO.avisar(t):alert(t),fecha=d=>new Date(d+"T12:00").toLocaleDateString("es");async function panel(zona,o){if(estilo(),o=o||{},typeof o.rpc!="function")throw new Error(
"Falta rpc");const caja=h("div",{class:"cfx-cu"});zona.replaceChildren(caja);const cod=h("input",{id:"cuCodigo",maxlength:"20",autocapitalize:"characters",placeholder:"Código (ej: VERANO10)","aria-la\
bel":"Código"}),pct=h("input",{id:"cuPct",type:"number",inputmode:"numeric",min:"1",max:"90",placeholder:"% descuento","aria-label":"Porcentaje"}),hasta=h("input",{id:"cuHasta",type:"date","aria-labe\
l":"Válido hasta (opcional)"}),bt=h("button",{class:"cfx-cu-bt pri",type:"button",id:"cuGuardar"},"Guardar cupón"),lista=h("ul",{class:"cfx-cu-l",id:"cuLista"});async function cargar(){lista.replaceChildren(
h("li",null,h("div",{class:"cfx-cu-sut"},"Cargando…")));try{const l=await o.rpc("cfx_desc_lista",{})||[],hoy=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);lista.replaceChildren(
...l.length?l.map(c=>h("li",{class:c.hasta&&c.hasta<hoy?"venc":null,"data-cup":c.codigo},h("div",null,h("b",null,c.codigo)," · −"+c.porcentaje+"%",h("div",{class:"cfx-cu-sut"},(c.hasta?(c.hasta<hoy?
"Venció el ":"Hasta el ")+fecha(c.hasta):"Sin vencimiento")+" · usado "+(+c.usos||0)+" vez/veces")),h("button",{class:"cfx-cu-bt",type:"button","aria-label":"Borrar "+c.codigo,onclick:async ev=>{const b=ev.
currentTarget;if(await(window.CFX_DIALOGO?CFX_DIALOGO.confirmar("¿Borrar el cupón "+c.codigo+"?",{si:"Borrar",peligro:!0}):Promise.resolve(!1))){b.disabled=!0;try{await o.rpc("cfx_desc_borrar",{p_id:c.
id}),cargar()}catch(e){window.CFX_ERRORES&&CFX_ERRORES.falla(e,"cupones"),b.disabled=!1,aviso(e&&e.message||"No se pudo borrar")}}}},"✕"))):[h("li",null,h("div",{class:"cfx-cu-sut"},"Aún no creas cu\
pones"))])}catch(e){window.CFX_ERRORES&&CFX_ERRORES.falla(e,"cupones");const m=e&&e.message||"No se pudo cargar";lista.replaceChildren(h("li",null,h("div",{class:"cfx-cu-sut"},"⚠️ "+m))),/módulo|Pro/i.
test(m)&&o.probar&&lista.append(h("li",null,h("button",{class:"cfx-cu-bt pri",type:"button",id:"cuProbar",onclick:()=>o.probar("cupones")},"🧩 Ver el módulo")))}}bt.addEventListener("click",async()=>{
const c=cod.value.replace(/[^a-z0-9]/gi,""),p=parseInt(pct.value,10);if(c.length<3||c.length>20)return cod.focus(),aviso("🏷️ Escribe un código de 3 a 20 letras o números (ej: VERANO10)");if(!(p>=
1&&p<=90))return pct.focus(),aviso("🏷️ El descuento va de 1 a 90 %");bt.disabled=!0;try{await o.rpc("cfx_desc_guardar",{p_codigo:c,p_porcentaje:p,p_hasta:hasta.value||null}),cod.value="",pct.value=
"",hasta.value="",aviso("🏷️ Cupón guardado: compártelo con tus clientes"),cargar()}catch(e){window.CFX_ERRORES&&CFX_ERRORES.falla(e,"cupones"),aviso(e&&e.message||"No se pudo guardar")}bt.disabled=
!1}),caja.replaceChildren(h("h2",null,"🏷️ Cupones"),h("p",{class:"cfx-cu-sut"},"Crea un código de descuento y compártelo. El cliente lo escribe al comprar o reservar y se le rebaja el total."),
h("div",{class:"cfx-cu-c"},h("div",{class:"cfx-cu-f"},cod,pct,hasta),bt),lista),cargar()}window.CFX_CUPONES={panel}})();
