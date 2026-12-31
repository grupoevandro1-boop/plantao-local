// Jogos do dia (/api/mais?tipo=jogos). Arquivo isolado. Fonte: placar público da ESPN (não oficial).
const LIGAS = [["bra.1", "Brasileirão Série A"], ["bra.2", "Brasileirão Série B"], ["bra.copa_do_brazil", "Copa do Brasil"], ["conmebol.libertadores", "Libertadores"], ["conmebol.sudamericana", "Sul-Americana"], ["uefa.champions", "Liga dos Campeões"], ["eng.1", "Campeonato Inglês"], ["esp.1", "Campeonato Espanhol"], ["ita.1", "Campeonato Italiano"]];
const dia = t => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD

export function parseJogos(j, liga, hoje) {
  return (j.events || []).filter(e => dia(e.date) === hoje).map(e => {
    const c = e.competitions?.[0]?.competitors || [];
    const casa = c.find(x => x.homeAway === "home"), fora = c.find(x => x.homeAway === "away");
    const st = e.status?.type || {};
    if (!casa?.team?.displayName || !fora?.team?.displayName) return null;
    // Placar só quando o jogo está em andamento ou terminou de fato (adiado não ganha 0 x 0).
    const temPlacar = st.state === "in" || st.completed === true;
    return { liga, casa: casa.team.displayName, fora: fora.team.displayName, placar: temPlacar ? `${casa.score} x ${fora.score}` : null,
      inicio: +new Date(e.date), situacao: st.state === "in" ? "Ao vivo " + (e.status.displayClock || "") : st.completed ? "Encerrado" : st.state === "pre" ? "A começar" : "Adiado ou cancelado" };
  }).filter(Boolean);
}

export default async function handler(req, res) {
  if (req.query.tipo !== "jogos") return res.status(400).json({ erro: "tipo desconhecido" });
  const agora = Date.now(), hoje = dia(agora), d = t => dia(t).replace(/-/g, "");
  let respondidas = 0;
  const falharam = [];
  const motivos = [];
  const pedir = async (id, datas) => {
    const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${id}/scoreboard?dates=${datas}`, { headers: { "User-Agent": "Mozilla/5.0 (compatible; NoticiasDiarias/1.0)", Accept: "application/json" }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error("status " + r.status);
    return r.json();
  };
  const listas = await Promise.all(LIGAS.map(async ([id, nome]) => {
    try {
      let j;
      // Primeiro o intervalo de 3 dias; se a fonte recusar, tenta só o dia de hoje.
      try { j = await pedir(id, `${d(agora - 864e5)}-${d(agora + 864e5)}`); }
      catch (e) { motivos.push(id + " intervalo: " + e.message); j = await pedir(id, d(agora)); }
      const lista = parseJogos(j, nome, hoje);
      respondidas++;
      return lista;
    } catch (e) { console.error("[mais]", id, e?.message || e); motivos.push(id + ": " + (e?.message || e)); falharam.push(nome); return []; }
  }));
  // ?diag=1 mostra o motivo das falhas (sem dados pessoais) para conferência.
  if (req.query.diag) { res.setHeader("Cache-Control", "no-store"); return res.status(200).json({ respondidas, jogosHoje: listas.flat().length, motivos }); }
  // Lista vazia só significa "sem jogos" se as fontes responderam.
  if (!respondidas) { res.setHeader("Cache-Control", "no-store"); return res.status(502).json({ erro: "fonte indisponivel" }); }
  res.setHeader("Cache-Control", "s-maxage=60");
  res.status(200).json({ em: agora, itens: listas.flat().sort((a, b) => a.inicio - b.inicio), falharam });
}
