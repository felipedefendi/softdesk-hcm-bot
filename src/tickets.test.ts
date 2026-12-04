import { test } from "node:test";
import assert from "node:assert/strict";
import { deveEncaminhar, jaPassouPorAtendenteNoDetalhe, minutosResolucaoDoDetalhe } from "./tickets";

function detalheComSlas(slas: Array<{ nome: string; decorrido: string }>): Record<string, unknown> {
  return { sla: { sla: slas } };
}

test("deveEncaminhar: encaminhamento no limite encaminha, novo ou devolvido", () => {
  assert.equal(deveEncaminhar(15, 0, 15, false), true);
  assert.equal(deveEncaminhar(20, 0, 15, true), true);
});

test("deveEncaminhar: abaixo do limite e sem resolucao maior espera", () => {
  assert.equal(deveEncaminhar(5, 0, 15, true), false);
});

test("deveEncaminhar: devolvido com encaminhamento travado e resolucao maior encaminha", () => {
  // Encaminhamento parado em 3 min, resolucao ja em 50 -> entra no rodizio.
  assert.equal(deveEncaminhar(3, 50, 15, true), true);
});

test("deveEncaminhar: chamado novo espera os 15 min mesmo com resolucao maior", () => {
  // O #100304: aberto as 11:59, as 13:36 tinha Encaminhamento 1 e Resolucao 27
  // porque os relogios pausam diferente no almoco. Nao pode ser encaminhado.
  assert.equal(deveEncaminhar(1, 27, 15, false), false);
});

test("deveEncaminhar: resolucao igual ou menor que encaminhamento nao dispara a regra", () => {
  assert.equal(deveEncaminhar(3, 3, 15, true), false);
  assert.equal(deveEncaminhar(8, 2, 15, true), false);
});

test("jaPassouPorAtendente: so abertura e apontamentos do solicitante nao contam", () => {
  const novo = { atividades: [{ cd_atendente: 0, cd_usuario: 1494 }, { cd_atendente: "0", cd_usuario: 1494 }] };
  assert.equal(jaPassouPorAtendenteNoDetalhe(novo), false);
  assert.equal(jaPassouPorAtendenteNoDetalhe({}), false);
});

test("jaPassouPorAtendente: atividade de atendente (capturou, devolveu) conta", () => {
  const devolvido = { atividades: [{ cd_atendente: 0 }, { cd_atendente: 78 }] };
  assert.equal(jaPassouPorAtendenteNoDetalhe(devolvido), true);
});

test("minutosResolucaoDoDetalhe: le o SLA de Resolucao mesmo com acento", () => {
  const data = detalheComSlas([
    { nome: "Encaminhamento", decorrido: "00:03" },
    { nome: "Resolução", decorrido: "01:30" },
  ]);
  assert.equal(minutosResolucaoDoDetalhe(data), 90);
});

test("minutosResolucaoDoDetalhe: 0 quando o SLA nao existe (chamado novo)", () => {
  const data = detalheComSlas([{ nome: "Encaminhamento", decorrido: "00:05" }]);
  assert.equal(minutosResolucaoDoDetalhe(data), 0);
});

test("minutosResolucaoDoDetalhe: 0 quando o formato do decorrido e inesperado", () => {
  const data = detalheComSlas([{ nome: "Resolucao", decorrido: "--" }]);
  assert.equal(minutosResolucaoDoDetalhe(data), 0);
});
