// Calendário de agendamentos (disparos, feed, reels) — compartilhado pelos roteiros.
// Cada página define: const CALENDARIO = { "AAAA-MM-DD": [ {t:"Disparo", d:"Aniversário", q:1}, ... ] }
// As marcações usam o mesmo banco das entregas, com ids "cal-AAAAMMDD-tipo-n".
(function(){
  const css = `
  .calendario{margin:26px 0 8px}
  .calendario .cal-topo{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .calendario h2{font-family:var(--display,Anton,Impact,sans-serif);font-weight:400;text-transform:uppercase;font-size:30px;line-height:1}
  .calendario .cal-legenda{font-size:13px;opacity:.8}
  .cal-dias{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(150px,1fr);gap:10px;overflow-x:auto;padding:12px 2px 14px;scroll-snap-type:x proximity}
  .cal-dia{scroll-snap-align:start;background:#fff;border:3px solid #111;padding:10px;min-height:120px}
  .cal-dia.hoje{box-shadow:5px 5px 0 var(--rosa,#E6007E)}
  .cal-dia.ok{border-color:#16A34A;background:#F0FFF4}
  .cal-data{font-weight:800;font-size:13px;text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px}
  .cal-data b{font-size:20px;display:block;letter-spacing:0}
  .cal-item{border-top:1px solid #0002;padding-top:7px;margin-top:7px}
  .cal-item:first-of-type{border-top:0;margin-top:0;padding-top:0}
  .cal-tipo{display:inline-block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;padding:2px 6px;color:#fff;background:#111}
  .cal-tipo.t-disparo{background:#E6007E}.cal-tipo.t-feed{background:#1F3BFF}.cal-tipo.t-reels{background:#7C3AED}.cal-tipo.t-stories{background:#D97706}
  .cal-desc{font-size:13px;margin:4px 0 6px;line-height:1.3}
  .cal-btns{display:flex;flex-wrap:wrap;gap:5px}
  .cal-btns .entrega{min-width:0;padding:5px 8px;font-size:12px}
  .cal-vazio{font-size:13px;opacity:.55}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  const DIAS = ["dom","seg","ter","qua","qui","sex","sáb"];
  function hojeSP(){ return new Date().toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"}); }
  function somar(iso, n){ const [y,m,d]=iso.split("-").map(Number); const dt=new Date(Date.UTC(y,m-1,d+n)); return dt.toISOString().slice(0,10); }
  function slug(s){ return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "item"; }

  window.montarCalendario = function(){
    const sec = document.getElementById("cal-agenda");
    if(!sec || typeof CALENDARIO === "undefined") return;
    const box = sec.querySelector(".cal-dias"); box.innerHTML = "";
    const hoje = hojeSP();
    for(let i=0;i<14;i++){
      const iso = somar(hoje, i);
      const [y,m,d] = iso.split("-").map(Number);
      const dow = new Date(Date.UTC(y,m-1,d)).getUTCDay();
      const dia = document.createElement("div");
      dia.className = "cal-dia" + (i===0 ? " hoje" : "");
      dia.innerHTML = `<div class="cal-data">${i===0?"Hoje · ":""}${DIAS[dow]}<b>${String(d).padStart(2,"0")}/${String(m).padStart(2,"0")}</b></div>`;
      const itens = CALENDARIO[iso] || [];
      if(!itens.length){ dia.insertAdjacentHTML("beforeend", `<p class="cal-vazio">Nada marcado</p>`); }
      const usados = {};
      itens.forEach(it=>{
        const base = slug(it.t); usados[base] = (usados[base]||0) + 1;
        const chave = usados[base] > 1 ? base + usados[base] : base;
        const q = Math.max(1, Number(it.q)||1);
        const el = document.createElement("div"); el.className = "cal-item";
        el.innerHTML = `<span class="cal-tipo t-${slug(it.t)}">${q>1? q+" ":""}${it.t}</span>${it.d?`<p class="cal-desc">${it.d}</p>`:""}<div class="cal-btns"></div>`;
        const btns = el.querySelector(".cal-btns");
        for(let n=1;n<=q;n++){
          const id = `cal-${iso.replace(/-/g,"")}-${chave}-${n}`;
          const b = document.createElement("button");
          b.type = "button"; b.className = "entrega cal-btn"; b.dataset.id = id;
          b.dataset.rotulo = q>1 ? String(n) : "Agendar";
          b.textContent = b.dataset.rotulo;
          b.onclick = ()=>alternar(id, b);
          btns.appendChild(b);
        }
        dia.appendChild(el);
      });
      box.appendChild(dia);
    }
  };

  // chamada no fim de pintar(): ajusta textos e marca os dias completos
  window.pintarCalendario = function(){
    document.querySelectorAll(".cal-btn").forEach(b=>{
      const ok = b.getAttribute("aria-pressed")==="true";
      if(b.dataset.rotulo==="Agendar") b.textContent = ok ? "Agendado" : "Agendar";
      b.title = ok ? "Agendado" : "Marcar como agendado";
    });
    document.querySelectorAll(".cal-dia").forEach(d=>{
      const bs=[...d.querySelectorAll(".cal-btn")];
      d.classList.toggle("ok", bs.length>0 && bs.every(b=>b.getAttribute("aria-pressed")==="true"));
    });
  };
})();
