// Calendário de agendamentos (disparos, feed, reels) — compartilhado pelos roteiros.
// Cada página define: const CALENDARIO = { "AAAA-MM-DD": [ {t:"Disparo", d:"Aniversário", q:1}, ... ] }
// As marcações usam o mesmo banco das entregas, com ids "cal-AAAAMMDD-tipo-n".
(function(){
  const css = `
  .calendario{margin:26px 0 8px;background:#fff;border:3px solid #111;padding:14px;box-shadow:6px 6px 0 var(--rosa,#E6007E)}
  .calendario .cal-topo{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px}
  .calendario h2{font-family:var(--display,Anton,Impact,sans-serif);font-weight:400;text-transform:uppercase;font-size:30px;line-height:1}
  .calendario .cal-legenda{font-size:13px;opacity:.8}
  .cal-grade{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}
  .cal-sem{font-size:11px;font-weight:800;text-transform:uppercase;text-align:center;opacity:.7;padding-bottom:2px}
  .cal-dia{border:2px solid #111;min-height:64px;padding:3px;background:#fff;display:flex;flex-direction:column;gap:3px}
  .cal-dia.passado{opacity:.45}
  .cal-dia.hoje{border-color:var(--rosa,#E6007E);box-shadow:inset 0 0 0 2px var(--rosa,#E6007E)}
  .cal-dia.ok{background:#F0FFF4;border-color:#16A34A}
  .cal-num{font-size:12px;font-weight:800;line-height:1}
  .cal-icones{display:flex;flex-wrap:wrap;gap:2px}
  .cal-btns,.cal-icones{min-width:0}
  .calendario .cal-btn{all:unset;box-sizing:border-box;cursor:pointer;width:20px;height:20px;border-radius:4px;font:800 11px/20px var(--texto,Montserrat,system-ui,sans-serif);text-align:center;color:#fff;position:relative}
  .calendario .cal-btn::before{content:none}
  .calendario .cal-btn[aria-pressed="true"]::after{content:"✓";position:absolute;right:-4px;top:-5px;width:12px;height:12px;border-radius:50%;background:#16A34A;color:#fff;font-size:8px;line-height:12px;border:1px solid #fff}
  .calendario .cal-btn:disabled{opacity:.6;cursor:default}
  .calendario .t-disparo{background:#E6007E}.calendario .t-feed{background:#1F3BFF}.calendario .t-reels{background:#7C3AED}.calendario .t-stories{background:#D97706}.calendario .t-outro{background:#111}
  .cal-faq{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:12px;font-size:13px;align-items:center}
  .cal-faq span{display:inline-flex;align-items:center;gap:5px}
  .cal-faq i{display:inline-block;width:18px;height:18px;border-radius:4px;color:#fff;font:800 11px/18px var(--texto,sans-serif);font-style:normal;text-align:center}
  .cal-faq .ok-i{background:#16A34A;border-radius:50%}
  .cal-notas{margin-top:10px;font-size:13px;display:grid;gap:3px}
  .cal-notas b{font-weight:800}
  @media (max-width:380px){.calendario .cal-btn{width:17px;height:17px;line-height:17px;font-size:10px}.cal-dia{min-height:56px}}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  const TIPOS = { disparo:["D","Disparo"], feed:["F","Post no feed"], reels:["R","Reels"], stories:["S","Stories"] };
  const SEM = ["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"];
  function hojeSP(){ return new Date().toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"}); }
  function somar(iso, n){ const [y,m,d]=iso.split("-").map(Number); const dt=new Date(Date.UTC(y,m-1,d+n)); return dt.toISOString().slice(0,10); }
  function slug(s){ return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "item"; }
  function escH(s){ return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c])); }

  window.montarCalendario = function(){
    const sec = document.getElementById("cal-agenda");
    if(!sec || typeof CALENDARIO === "undefined") return;
    const hoje = hojeSP();
    const [y,m,d] = hoje.split("-").map(Number);
    const dow = (new Date(Date.UTC(y,m-1,d)).getUTCDay()+6)%7; // segunda = 0
    const inicio = somar(hoje, -dow);
    let html = `<div class="cal-grade">${SEM.map(x=>`<div class="cal-sem">${x}</div>`).join("")}</div><div class="cal-grade cal-corpo"></div>`;
    sec.querySelector(".cal-dias").innerHTML = html;
    const grade = sec.querySelector(".cal-corpo");
    const notas = [];
    for(let i=0;i<28;i++){
      const iso = somar(inicio, i);
      const [, mm, dd] = iso.split("-").map(Number);
      const dia = document.createElement("div");
      dia.className = "cal-dia" + (iso===hoje ? " hoje" : "") + (iso<hoje ? " passado" : "");
      dia.innerHTML = `<span class="cal-num">${dd===1||i===0 ? dd+"/"+String(mm).padStart(2,"0") : dd}</span><div class="cal-icones"></div>`;
      const icones = dia.querySelector(".cal-icones");
      const usados = {};
      (CALENDARIO[iso] || []).forEach(it=>{
        const tipo = slug(it.t); const info = TIPOS[tipo] || [String(it.t).charAt(0).toUpperCase(), it.t];
        usados[tipo] = (usados[tipo]||0) + 1;
        const chave = usados[tipo] > 1 ? tipo + usados[tipo] : tipo;
        const q = Math.max(1, Number(it.q)||1);
        for(let n=1;n<=q;n++){
          const id = `cal-${iso.replace(/-/g,"")}-${chave}-${n}`;
          const b = document.createElement("button");
          b.type = "button"; b.className = "entrega cal-btn t-" + (TIPOS[tipo] ? tipo : "outro"); b.dataset.id = id;
          b.textContent = info[0];
          b.dataset.desc = `${String(dd).padStart(2,"0")}/${String(mm).padStart(2,"0")} · ${info[1]}${q>1?" "+n:""}${it.d?" · "+it.d:""}`;
          b.setAttribute("aria-label", b.dataset.desc);
          b.onclick = ()=>alternar(id, b);
          icones.appendChild(b);
        }
        if(it.d && iso >= hoje) notas.push(`<div><b>${String(dd).padStart(2,"0")}/${String(mm).padStart(2,"0")} · ${escH(info[1])}:</b> ${escH(it.d)}</div>`);
      });
      grade.appendChild(dia);
    }
    const faq = Object.values(TIPOS).map(([l,n],k)=>`<span><i class="t-${Object.keys(TIPOS)[k]}">${l}</i>${n}</span>`).join("") + `<span><i class="ok-i">✓</i>Já agendado</span>`;
    sec.querySelector(".cal-faq").innerHTML = faq + `<span style="opacity:.75">Toque no ícone pra marcar como agendado.</span>`;
    sec.querySelector(".cal-notas").innerHTML = notas.join("");
  };

  window.pintarCalendario = function(){
    document.querySelectorAll(".cal-btn").forEach(b=>{
      const ok = b.getAttribute("aria-pressed")==="true";
      b.title = (b.dataset.desc||"") + (ok ? " · agendado" : " · toque pra marcar como agendado");
    });
    document.querySelectorAll(".cal-dia").forEach(d=>{
      const bs=[...d.querySelectorAll(".cal-btn")];
      d.classList.toggle("ok", bs.length>0 && bs.every(b=>b.getAttribute("aria-pressed")==="true"));
    });
  };
})();
