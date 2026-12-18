# Rotinas agendadas do Claude — ORL Licitações

Antes de qualquer rotina, leia o `CLAUDE.md`. A planilha é acessada pelo conector Google Sheets. O ID dela é informado no texto da tarefa agendada e não fica neste repositório.

## Diária (noite, 21h)
1. Leia as abas `Diario`, `Licitacoes`, `Checklist`, `Documentos`, `Balancos` e `Historico`.
2. **Pedidos pendentes** (linhas `tipo = Pedido` sem resposta do Claude com `ref_id` igual): responda cada um, acrescentando uma linha `autor = Claude`, `tipo = Resposta`.
   - Use os dados da planilha como fonte da verdade sobre a ORL. Quando o pedido for sobre uma licitação, use `ia_resumo`, `ia_parecer`, `exig_tecnica` e o checklist dela.
   - Minutas (esclarecimento, impugnação, recurso): texto pronto, com [campos entre colchetes] para o que faltar, citando a Lei 14.133/2021 e o item do edital.
   - Seja direto: o que fazer, até quando e por quê.
3. **Alertas** (no máximo 1 linha `tipo = Alerta` por noite, e só se houver algo novo):
   - sessão, impugnação ou visita técnica nos próximos 3 dias;
   - documento exigido num checklist ativo que vence antes da data da sessão;
   - licitação nova lida pela IA com recomendação "Não participar" ou "Participar com ressalvas" e nenhum pedido ainda.
4. Mudanças de código pedidas no Diário: siga o `CLAUDE.md` (plano antes das grandes, testes, versão, commit, push) e responda no Diário o que mudou e como testar.
5. Não altere nem apague nada na planilha. Só acrescente linhas no `Diario`.

## Semanal (domingo, 20h)
Acrescente uma linha `tipo = Relatório semanal` com:
- **Prazos dos próximos 14 dias** (sessões, impugnações, visitas).
- **Carteira:** licitações ativas por status, valor estimado somado e prioridade sugerida (por quê).
- **Documentos:** vencidos e vencendo em 30 dias, com onde emitir.
- **Econômico-financeiro:** índices e PL atuais, teto de valor de edital pelo PL (10% e 5%) e o que impede editais maiores.
- **Resultados:** vitórias/derrotas recentes, desconto médio dos vencedores × propostas da ORL e lições.
- **3 ações da semana**, objetivas.
