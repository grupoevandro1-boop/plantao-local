import { test } from "node:test";
import assert from "node:assert/strict";
import mais, { parseJogos } from "../api/mais.js";
const jogo = (date, state, completed) => ({ date, status: { type: { state, completed } }, competitions: [{ competitors: [{ homeAway: "home", score: "2", team: { displayName: "A" } }, { homeAway: "away", score: "1", team: { displayName: "B" } }] }] });
const rodar = async query => { const r = { status: 200 }; await mais({ query }, { status(s) { r.status = s; return this; }, json(c) { r.corpo = c; return this; }, setHeader() {} }); return r; };
test("jogos: só os de hoje (hora de Brasília) e placar só se começou", () => {
  const l = parseJogos({ events: [jogo("2027-01-01T01:00:00Z", "post", true), jogo("2026-12-31T18:00:00Z", "pre", false), jogo("2026-12-31T19:00:00Z", "post", false), jogo("2027-01-02T18:00:00Z", "pre", false)] }, "L", "2026-12-31");
  assert.deepEqual(l.map(j => j.placar), ["2 x 1", null, null]);
});
test("jogos: fonte fora do ar não vira 'sem jogos'", async t => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 500 })); t.mock.method(console, "error", () => {});
  assert.equal((await rodar({ tipo: "jogos" })).status, 502);
  assert.equal((await rodar({ tipo: "x" })).status, 400);
});
test("jogos: pede só um dia e o diagnóstico mostra o motivo das falhas", async t => {
  const pedidos = [];
  t.mock.method(globalThis, "fetch", async u => { pedidos.push(u); return u.includes("bra.1") ? { ok: false, status: 400 } : { ok: true, json: async () => ({ events: [] }) }; });
  t.mock.method(console, "error", () => {});
  const d = await rodar({ tipo: "jogos", diag: "1" });
  assert.equal(d.corpo.respondidas, 8);
  assert.match(d.corpo.motivos[0], /status 400/);
  assert.ok(pedidos.every(u => /dates=\d{8}$/.test(u)));
});
