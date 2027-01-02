// Alerta do INMET, com resposta SIMULADA (formato a confirmar no site publicado).
import { test } from "node:test";
import assert from "node:assert/strict";
import alerta, { avisosDaCidade } from "../api/alerta.js";

const a = (id, severidade, municipios, extra = {}) => ({ id_aviso: id, descricao: "Tempestade", severidade, municipios, data_inicio: "2027-01-02T00:00:00.000Z", ...extra });
test("só a cidade pedida, mais grave primeiro, sem repetir nem encerrado", () => {
  const j = { hoje: [a(1, "Perigo Potencial", "Bacabal - MA (2101202),Codó - MA (2103307)"), a(2, "Grande Perigo", "Bacabal - MA (2101202)"), a(3, "Perigo", "Bacabal - MA (1)", { encerrado: true }), a(4, "Perigo", "São Bacabal - PI (1)")], futuro: [a(1, "Perigo Potencial", "Bacabal - MA (2101202)")] };
  assert.deepEqual(avisosDaCidade(j, "Bacabal", "MA").map(x => x.id), ["2", "1"]);
  assert.equal(avisosDaCidade(j, "São Luís", "MA").length, 0);
});
test("fonte fora do ar dá erro, nunca 'sem alerta'", async t => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 500 }));
  const r = {};
  await alerta({ query: { cidade: "Bacabal", uf: "MA" } }, { status(s) { r.s = s; return this; }, json(c) { r.c = c; }, setHeader() {} });
  assert.equal(r.s, 502); assert.ok(!r.c.avisos);
});

test("cidade com nome parecido não recebe o aviso de outra", () => {
  const j = { hoje: [a(9, "Perigo", "Nova Bacabal - MA (2100000),São Luís - MA (2111300)")] };
  assert.equal(avisosDaCidade(j, "Bacabal", "MA").length, 0);
  assert.equal(avisosDaCidade(j, "Luís", "MA").length, 0);
  assert.equal(avisosDaCidade(j, "são luís", "MA").length, 1);
});
