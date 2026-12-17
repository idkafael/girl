// Calendário de agendamentos — compartilhado pelos roteiros.
// Cada página define o que está PREVISTO:
//   const CALENDARIO = { "AAAA-MM-DD": [ {t:"Disparo", d:"Aniversário", q:1}, {t:"Feed", q:1} ] }
// O que já foi AGENDADO fica no banco das entregas, com ids "cal-AAAAMMDD-tipo-n"
// (cada id marcado = 1 item agendado). Modelo e agência podem somar ou tirar agendados.
(function(){
  const css = `
  .calendario{margin:26px 0 10px;background:#fff;border:3px solid #000;box-shadow:6px 6px 0 #E6007E}
  .cal-cabeca{background:#000;color:#fff;padding:14px 16px}
  .cal-cabeca h2{font-family:var(--display,Anton,Impact,sans-serif);font-weight:400;text-transform:uppercase;font-size:32px;line-height:1}
  .cal-cabeca h2 span{color:#E6007E}
  .cal-cabeca p{font-size:13px;margin-top:6px;opacity:.85}
  .cal-semanas{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-bottom:3px solid #000}
  .cal-semanas button{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;padding:10px 4px;font:800 12px/1.2 var(--texto,Montserrat,system-ui,sans-serif);border-right:2px solid #000;background:#fff;color:#000}
  .cal-semanas button:last-child{border-right:0}
  .cal-semanas button small{display:block;font-weight:500;font-size:11px;opacity:.75}
  .cal-semanas button[aria-selected="true"]{background:#1F3BFF;color:#fff}
  .cal-lista{display:grid}
  .cal-dia{border-bottom:2px solid #000;padding:12px 14px}
  .cal-dia:last-child{border-bottom:0}
  .cal-dia.passado{opacity:.5}
  .cal-dia.hoje{background:#FFF0F8;box-shadow:inset 6px 0 0 #E6007E}
  .cal-linha{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .cal-data{font-weight:800;font-size:15px}
  .cal-data small{font-weight:800;font-size:11px;background:#E6007E;color:#fff;padding:2px 6px;margin-left:6px;text-transform:uppercase;letter-spacing:.05em;vertical-align:2px}
  .cal-editar{all:unset;cursor:pointer;font:800 13px var(--texto,Montserrat,sans-serif);padding:7px 12px;border:2px solid #000;background:#fff;white-space:nowrap}
  .cal-editar:hover,.cal-editar[aria-expanded="true"]{background:#000;color:#fff}
  .cal-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
  .cal-chip{font-size:13px;font-weight:700;padding:4px 9px;border:2px solid #000;background:#fff}
  .cal-chip.pend{border-color:#E6007E;color:#E6007E;border-style:dashed}
  .cal-chip.ok{background:#1F3BFF;border-color:#1F3BFF;color:#fff}
  .cal-chip.ok::before{content:"✓ "}
  .cal-vazio{font-size:13px;opacity:.55;margin-top:6px}
  .cal-desc{font-size:13px;margin-top:6px}
  .cal-desc b{color:#E6007E}
  .cal-editor{margin-top:10px;border:2px solid #000;padding:10px;display:grid;gap:8px;background:#fff}
  .cal-editor p{font-size:13px;font-weight:700}
  .cal-passo{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .cal-passo span{font-weight:800;font-size:15px}
  .cal-passo span small{font-weight:500;font-size:12px;opacity:.7;display:block}
  .cal-ctrl{display:flex;align-items:center;border:2px solid #000}
  .cal-ctrl button{all:unset;cursor:pointer;width:38px;height:36px;text-align:center;font:800 20px/36px var(--texto,sans-serif);background:#fff;color:#000}
  .cal-ctrl button.mais{background:#E6007E;color:#fff}
  .cal-ctrl button:disabled{opacity:.35;cursor:default}
  .cal-ctrl output{min-width:34px;text-align:center;font-weight:800;font-size:17px;border-left:2px solid #000;border-right:2px solid #000;line-height:36px}
  .cal-ajuda{padding:10px 14px;font-size:13px;border-top:3px solid #000;background:#F3E9D2}
  .cal-ajuda b{color:#E6007E}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  const TIPOS = [["disparo","Disparo","Disparos"],["feed","Post no feed","Posts no feed"],["reels","Reels","Reels"],["stories","Stories","Stories"]];
  const NOME = Object.fromEntries(TIPOS.map(t=>[t[0],t]));
  const SEM = ["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"];
  let semana = 0, aberto = null, ocupado = false;

  function hojeSP(){ return new Date().toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"}); }
  function somar(iso, n){ const [y,m,d]=iso.split("-").map(Number); return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10); }
  function dm(iso){ const [,m,d]=iso.split("-"); return d+"/"+m; }
  function slug(s){ return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""); }
  function escH(s){ return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c])); }
  function marcas(){ return Object.assign({}, (typeof JA!=="undefined"?JA:{}), (typeof entregas!=="undefined"?entregas:{})); }
  function agendados(iso, tipo){
    const pre = `cal-${iso.replace(/-/g,"")}-${tipo}-`, m = marcas();
    return Object.keys(m).filter(k=>k.startsWith(pre) && /^\d+$/.test(k.slice(pre.length))).map(k=>Number(k.slice(pre.length)));
  }
  function previsto(iso){
    const out = {}, descs = [];
    (CALENDARIO[iso]||[]).forEach(it=>{ const t=slug(it.t); out[t]=(out[t]||0)+Math.max(1,Number(it.q)||1); if(it.d) descs.push([t,it.d]); });
    return [out, descs];
  }
  function inicio(){
    const h = hojeSP(); const [y,m,d]=h.split("-").map(Number);
    const dow = (new Date(Date.UTC(y,m-1,d)).getUTCDay()+6)%7;
    return somar(h, -dow);
  }

  async function mudar(iso, tipo, delta){
    if(ocupado || (typeof bancoOk!=="undefined" && !bancoOk)) return;
    const nums = agendados(iso, tipo), m = typeof entregas!=="undefined" ? entregas : {};
    const base = `cal-${iso.replace(/-/g,"")}-${tipo}-`;
    let id, feito;
    if(delta>0){ let n=1; while(nums.includes(n)) n++; id=base+n; feito=true; }
    else {
      const meus = nums.filter(n=>m[base+n]).sort((a,b)=>b-a);
      if(!meus.length) return;
      id=base+meus[0]; feito=false;
    }
    ocupado = true; desenhar();
    try{
      const r = await fetch("/api/entregas",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({roteiro:ROTEIRO,id,feito})});
      const j = await r.json(); if(j.ok) entregas = j.itens || {};
    }catch(e){}
    ocupado = false; pintar();
  }
  window.calMudar = mudar;

  function desenhar(){
    const sec = document.getElementById("cal-agenda"); if(!sec || !sec.querySelector(".cal-lista")) return;
    const hoje = hojeSP(), ini = inicio();
    sec.querySelectorAll(".cal-semanas button").forEach((b,i)=>b.setAttribute("aria-selected", String(i===semana)));
    let html = "";
    for(let k=0;k<7;k++){
      const iso = somar(ini, semana*7+k);
      const [y,m,d] = iso.split("-").map(Number);
      const nomeDia = SEM[new Date(Date.UTC(y,m-1,d)).getUTCDay()];
      const [prev, descs] = previsto(iso);
      let chips = "";
      TIPOS.forEach(([t,um,varios])=>{
        const p = prev[t]||0, a = agendados(iso,t).length;
        if(!p && !a) return;
        const nome = (Math.max(p,a)>1 ? varios : um);
        if(p && a<p) chips += `<span class="cal-chip pend">${nome}: ${a} de ${p} agendado${p>1?"s":""}</span>`;
        else chips += `<span class="cal-chip ok">${a>1?a+" ":""}${nome} agendado${a>1?"s":""}</span>`;
      });
      const desc = descs.map(([t,x])=>`<p class="cal-desc"><b>${escH(NOME[t]?NOME[t][1]:t)}:</b> ${escH(x)}</p>`).join("");
      let editor = "";
      if(aberto===iso){
        editor = `<div class="cal-editor"><p>Quantos já estão agendados pra ${nomeDia.toLowerCase()}, ${dm(iso)}?</p>` + TIPOS.map(([t,um,varios])=>{
          const p = prev[t]||0, nums = agendados(iso,t), a = nums.length;
          const ent = typeof entregas!=="undefined" ? entregas : {};
          const tira = nums.some(n=>ent[`cal-${iso.replace(/-/g,"")}-${t}-${n}`]);
          return `<div class="cal-passo"><span>${varios}${p?`<small>Previsto: ${p}</small>`:""}</span><div class="cal-ctrl"><button type="button" ${tira&&!ocupado?"":"disabled"} onclick="calMudar('${iso}','${t}',-1)" aria-label="Tirar 1">−</button><output>${a}</output><button type="button" class="mais" ${ocupado?"disabled":""} onclick="calMudar('${iso}','${t}',1)" aria-label="Somar 1">+</button></div></div>`;
        }).join("") + `</div>`;
      }
      html += `<div class="cal-dia${iso===hoje?" hoje":""}${iso<hoje?" passado":""}">
        <div class="cal-linha"><span class="cal-data">${nomeDia}, ${dm(iso)}${iso===hoje?"<small>Hoje</small>":""}</span>
        <button type="button" class="cal-editar" aria-expanded="${aberto===iso}" onclick="calAbrir('${iso}')">${aberto===iso?"Fechar":"Marcar agendado"}</button></div>
        ${chips?`<div class="cal-chips">${chips}</div>`:`<p class="cal-vazio">Nada previsto</p>`}${desc}${editor}</div>`;
    }
    sec.querySelector(".cal-lista").innerHTML = html;
  }
  window.calAbrir = function(iso){ aberto = aberto===iso ? null : iso; desenhar(); };
  window.calSemana = function(s){ semana = s; aberto = null; desenhar(); };

  window.montarCalendario = function(){
    const sec = document.getElementById("cal-agenda");
    if(!sec || typeof CALENDARIO === "undefined") return;
    const ini = inicio();
    let abas = "";
    for(let s=0;s<4;s++){
      abas += `<button type="button" role="tab" onclick="calSemana(${s})">${s===0?"Esta semana":s===1?"Próxima":"Semana "+(s+1)}<small>${dm(somar(ini,s*7))} a ${dm(somar(ini,s*7+6))}</small></button>`;
    }
    sec.innerHTML = `<div class="cal-cabeca"><h2>Calendário de <span>agendamentos</span></h2><p>O que está previsto pra cada dia e o que já foi agendado.</p></div>
      <div class="cal-semanas" role="tablist">${abas}</div><div class="cal-lista"></div>
      <div class="cal-ajuda"><b>Rosa tracejado</b> = previsto, falta agendar · <b style="color:#1F3BFF">Azul com ✓</b> = já agendado. Agendou alguma coisa? Toque em <b>Marcar agendado</b> no dia e use o <b>+</b>.</div>`;
    desenhar();
  };
  window.pintarCalendario = function(){ desenhar(); };
})();
