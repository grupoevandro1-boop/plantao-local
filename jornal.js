// Tela "Jornal": vídeos e transmissões ao vivo dos telejornais (player do YouTube).
// Fica fora de #view para que a atualização automática da página não interrompa o vídeo.
(() => {
  const CANAIS = [["UCvdwhh_fDyWccR42-rReZLw", "CNN Brasil"], ["UCP391YRAjSOdM_bwievgaZA", "Jovem Pan News"], ["UCuiLR4p6wQ3xLEm15pEn1Xw", "Record News"], ["UC376n347Ob5Lwzq2WGzF1AA", "SBT News"], ["UCSv9d0kQegylHWpP83jWSQg", "TV Brasil"], ["UCoa-D_VfMkFrCYodrOC9-mA", "Band Jornalismo"], ["UCaGmdJSSiR7fkh2A-c6emsA", "g1"], ["UCLgti7NuK0RuW9wty-fxPjQ", "TV Senado"], ["UCjaWLFTNqLkq3ZY2BJ4NYRg", "CanalGov (governo federal)"]];
  const E = (tag, props, ...filhos) => { const n = Object.assign(document.createElement(tag), props); n.append(...filhos); return n; };
  const estilo = E("style", { textContent: `
#j-tela{display:grid;gap:14px;min-width:0}#j-tela[hidden]{display:none}#j-tela h2,#j-tela h3{margin:0}
.j-palco{position:relative;aspect-ratio:16/9;background:#06122b;border-radius:18px;overflow:hidden;display:grid;place-items:center;color:#fff;text-align:center;padding:0}
.j-palco iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.j-palco p{margin:0;padding:16px}
.j-canais{display:flex;flex-wrap:wrap;gap:8px}.j-canais button{border:0;border-radius:999px;padding:10px 14px;font:700 .9rem/1 inherit;font-family:inherit;background:#06122b;color:#fff;cursor:pointer}
.j-canais button[aria-pressed=true]{background:#d11a30}
.j-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.j-video{display:grid;gap:6px;align-content:start;text-align:left;border:0;background:none;color:inherit;font:inherit;padding:0;cursor:pointer;min-width:0}
.j-video img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px;background:#06122b}
.j-video b{font-size:.95rem;line-height:1.3}.j-video small,.j-nota:empty{display:none}.j-nota{margin:0}.j-video b,.j-video small{display:block}.j-nota{opacity:.7;font-size:.8rem}` });
  document.head.append(estilo);

  let tela, palco, fora, lista, aviso, buscadoEm = 0, buscando = false;

  function tocar(src, titulo, link) {
    palco.replaceChildren(E("iframe", { src, title: titulo, allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowFullscreen: true, referrerPolicy: "strict-origin-when-cross-origin" }));
    fora.replaceChildren(E("a", { href: link, target: "_blank", rel: "noopener", textContent: "Não apareceu? Abrir no YouTube" }));
  }
  function parar() {
    palco.replaceChildren(E("p", { textContent: "Toque em um canal para ver ao vivo, ou escolha uma reportagem abaixo." }));
    fora.replaceChildren();
    tela.querySelectorAll(".j-canais button").forEach(b => b.setAttribute("aria-pressed", "false"));
  }

  function montar() {
    const canais = E("div", { className: "j-canais" }, ...CANAIS.map(([id, nome]) => {
      const b = E("button", { type: "button", textContent: nome, onclick() {
        canais.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
        tocar(`https://www.youtube-nocookie.com/embed/live_stream?channel=${id}&autoplay=1&playsinline=1`, "Ao vivo: " + nome, `https://www.youtube.com/channel/${id}/live`);
      } });
      b.setAttribute("aria-pressed", "false");
      return b;
    }));
    palco = E("div", { className: "j-palco" }); fora = E("div", { className: "j-nota" });
    aviso = E("p", { className: "j-nota" }); lista = E("div", { className: "j-lista" });
    tela = E("section", { id: "j-tela", hidden: true }, E("h2", { textContent: "Jornal em vídeo" }), palco, fora,
      E("h3", { textContent: "Ao vivo" }), canais, E("h3", { textContent: "Reportagens recentes" }), aviso, lista,
      E("p", { className: "j-nota", textContent: "Vídeos dos canais oficiais no YouTube. Reportagens nacionais, não da sua cidade." }));
    const view = document.getElementById("view");
    view.parentNode.insertBefore(tela, view);
    parar();
  }

  async function buscar() {
    if (buscando || Date.now() - buscadoEm < 5 * 60000) return;
    buscando = true;
    if (!lista.children.length) aviso.textContent = "Buscando reportagens…";
    try {
      const r = await fetch("api/videos", { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error("status " + r.status);
      const videos = (await r.json()).videos.filter(v => /^[\w-]{11}$/.test(v.id));
      lista.replaceChildren(...videos.map(v => E("button", { type: "button", className: "j-video", onclick() {
        tela.querySelectorAll(".j-canais button").forEach(b => b.setAttribute("aria-pressed", "false"));
        tocar(`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&playsinline=1&rel=0`, v.titulo, `https://www.youtube.com/watch?v=${v.id}`);
        palco.scrollIntoView({ behavior: "smooth", block: "center" });
      } }, E("img", { src: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`, alt: "", loading: "lazy" }), E("b", { textContent: v.titulo }),
        E("small", { textContent: v.canal + " · " + new Date(v.t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) }))));
      aviso.textContent = "";
      buscadoEm = Date.now();
    } catch (e) {
      aviso.textContent = "Não foi possível buscar as reportagens agora. Os canais ao vivo continuam disponíveis.";
      window.anotar?.("videos: " + e.message);
    } finally { buscando = false; }
  }

  // Chamado pelo app a cada desenho da tela.
  window.jornalVideos = aberto => {
    if (!tela) { if (!aberto) return; montar(); }
    if (!aberto) { if (!tela.hidden) { tela.hidden = true; parar(); } return; }
    tela.hidden = false;
    buscar();
  };
})();
