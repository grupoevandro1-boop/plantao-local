// Avisos meteorológicos ativos do INMET para a cidade escolhida. Nada é inventado: sem aviso, lista vazia.
const slug = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const PESO = { "grande perigo": 3, "perigo": 2, "perigo potencial": 1 };

export function avisosDaCidade(json, cidade, uf) {
  // O INMET manda "Cidade - UF (código),Cidade - UF (código)": compara cada nome por inteiro.
  const alvo = slug(`${cidade} ${uf}`), vistos = new Set();
  const tem = a => String(a.municipios ?? "").split(",").some(m => slug(m.replace(/\(\d+\)/, "")) === alvo);
  return [["hoje", json?.hoje], ["futuro", json?.futuro]].flatMap(([quando, lista]) => (Array.isArray(lista) ? lista : []).filter(a => tem(a) && !a.encerrado).map(a => ({
    quando,
    id: String(a.id_aviso ?? a.id ?? ""),
    evento: String(a.descricao || a.evento || "Aviso meteorológico"),
    severidade: String(a.severidade || ""),
    inicio: String(a.inicio || a.data_inicio || ""),
    fim: String(a.fim || a.data_fim || ""),
  }))).filter(a => { const k = a.id || a.evento + a.inicio; if (vistos.has(k)) return false; vistos.add(k); return true; })
    .sort((a, b) => (PESO[slug(b.severidade)] || 0) - (PESO[slug(a.severidade)] || 0)).slice(0, 4);
}

export default async function handler(req, res) {
  const cidade = String(req.query.cidade || "").slice(0, 60), uf = String(req.query.uf || "").toUpperCase();
  if (!req.query.diag && (!cidade || !/^[A-Z]{2}$/.test(uf))) return res.status(400).json({ erro: "informe cidade e uf" });
  try {
    const r = await fetch("https://apiprevmet3.inmet.gov.br/avisos/ativos", { signal: AbortSignal.timeout(9000), headers: { "User-Agent": "NoticiasDiarias/1.0" } });
    if (!r.ok) throw new Error("status " + r.status);
    const j = await r.json();
    if (!Array.isArray(j?.hoje) && !Array.isArray(j?.futuro)) throw new Error("formato inesperado");
    res.setHeader("Cache-Control", "s-maxage=600");
    if (req.query.diag) { // conferência ao vivo dos nomes dos campos
      const a = j.hoje?.[0] || j.futuro?.[0] || {};
      return res.status(200).json({ hoje: j.hoje?.length || 0, futuro: j.futuro?.length || 0, campos: Object.keys(a), amostra: Object.fromEntries(Object.entries(a).map(([k, v]) => [k, JSON.stringify(v).slice(0, 120)])) });
    }
    res.status(200).json({ avisos: avisosDaCidade(j, cidade, uf) });
  } catch (e) {
    console.error("[alerta]", e?.message || e);
    res.status(502).json({ erro: "fonte indisponivel" });
  }
}
