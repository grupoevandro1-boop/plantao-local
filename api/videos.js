// Vídeos dos canais OFICIAIS de telejornais no YouTube, pelo feed público de cada canal (sem chave, sem custo).
// O app só toca o vídeo pelo player do próprio YouTube: nada é baixado nem republicado.
export const CANAIS = [
  { id: "UCvdwhh_fDyWccR42-rReZLw", nome: "CNN Brasil" },
  { id: "UCP391YRAjSOdM_bwievgaZA", nome: "Jovem Pan News" },
  { id: "UCuiLR4p6wQ3xLEm15pEn1Xw", nome: "Record News" },
  { id: "UC376n347Ob5Lwzq2WGzF1AA", nome: "SBT News" },
  { id: "UCSv9d0kQegylHWpP83jWSQg", nome: "TV Brasil" },
  { id: "UCoa-D_VfMkFrCYodrOC9-mA", nome: "Band Jornalismo" },
  { id: "UCaGmdJSSiR7fkh2A-c6emsA", nome: "g1" },
  { id: "UCLgti7NuK0RuW9wty-fxPjQ", nome: "TV Senado" },
  { id: "UCjaWLFTNqLkq3ZY2BJ4NYRg", nome: "CanalGov (governo federal)" },
];

const ent = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };
const dec = s => s.replace(/&(lt|gt|quot|apos|amp);/g, (m, n) => ent[n]).replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return m; } });

export function lerCanal(xml, canal) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, x]) => {
    const id = (x.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1];
    const titulo = dec((x.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "").trim();
    const t = +new Date((x.match(/<published>([^<]+)<\/published>/) || [])[1]);
    return { id, titulo, canal, t, curto: /<link[^>]+href="[^"]*\/shorts\//.test(x) };
  }).filter(v => v.id && v.titulo && !v.curto && Date.now() - v.t < 3 * 864e5)
    .sort((a, b) => b.t - a.t).slice(0, 4).map(({ curto, ...v }) => v);
}

export default async function handler(req, res) {
  const situacao = [];
  const listas = await Promise.all(CANAIS.map(async c => {
    try {
      const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + c.id, { signal: AbortSignal.timeout(6000) });
      if (!r.ok) throw new Error("status " + r.status);
      const l = lerCanal(await r.text(), c.nome);
      situacao.push({ canal: c.nome, recentes: l.length });
      return l;
    } catch (e) {
      console.error("[videos]", c.nome, e?.message || e);
      situacao.push({ canal: c.nome, erro: String(e?.message || e) });
      return [];
    }
  }));
  const videos = listas.flat().sort((a, b) => b.t - a.t); // até 4 por canal: nenhum fica de fora
  if (!videos.length) return res.status(502).json({ erro: "fonte indisponivel", situacao });
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
  res.status(200).json({ videos, ...(req.query.diag ? { situacao } : {}) });
}
