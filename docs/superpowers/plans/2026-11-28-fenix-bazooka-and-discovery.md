# Fenix, Bazooka, descoberta e relógios defensivos

Spec: `todo-list.md` e esclarecimento do usuário sobre personagens sem confronto.

## Decisões
- Maldição da Fenix: alvo inimigo, 50 energia, prazo até o fim do quinto turno
  futuro da equipe amaldiçoada. Matar o invocador cancela, mesmo se ele ressuscitar.
  A execução ignora Guarda, Invulnerabilidade, reflexão e Benção divina.
- Cada invocador pode manter maldição própria; reaplicar a mesma habilidade pelo
  mesmo invocador renova seu prazo. Efeitos ficam no snapshot e são imutáveis.
- Bazooka: 25 por inimigo vivo, menos 10 de energia por alvo que perdeu HP; conta
  também um golpe fatal. Invulnerabilidade ou redução total não drena energia.
- Guarda, Invulnerabilidade e reflexão novas expiram ao fim do N-ésimo turno
  adversário, incluindo extras. A cura vinculada à Guarda pulsa nesse fechamento,
  antes da expiração. Estados antigos sem o novo marcador mantêm seu relógio.
- Queimadura remove Guarda/Invulnerabilidade existentes e bloqueia curas e novos
  buffs individuais (inclusive Força interna, Benção e reflexão). Ressurreição e
  recuperação de energia da equipe não são buffs num aliado vivo.
- Alvos queimados ficam indisponíveis na interface e são rejeitados pelo motor;
  habilidades coletivas atendem somente os aliados elegíveis.
- Descoberta é individual, pelo histórico de vitórias de campanha (inclui resumos
  compactados). Contas legadas sem histórico usam as formações dos confrontos já
  concluídos. Iniciais e conquistados permanecem visíveis; Kalis/Ridan conhecidos
  desde o início. Zéfiro/Exal final/Berzerk após campanha 1. Ártemis desabilitada.
- Novo DTO de progresso `revealedUnitIds`, calculado no servidor, filtra Lista e
  Quadro. A disponibilidade das metas continua separada da descoberta visual.
- Migration 057 adiciona as habilidades, atualiza descrições padrão e desabilita
  Ártemis sem revogar aquisições ou reescrever snapshots. Assets `/media/abilities/`.
- Preservar todas as migrations/edições/assets já presentes no workspace. Sem
  commit/push automático, pois este pedido só solicita implementação.

## Etapas e testes
1. Motor: curse/cancelamento/ressurreição, Bazooka/defesas/energia, escudos/extras,
   Uivo/retirada de escudos/alvos inválidos e imutabilidade.
2. Servidor: descoberta por conta, compactação, legado, exceções e Ártemis.
3. Cliente/CMS: alvo queimado desabilitado, status/prazos e listas sem spoilers.
4. Migration, tradução, compatibilidade de snapshots e integração da IA.
5. Typecheck, testes focados, suítes, build e validação visual; revisar o diff.

## Registro de execução
- Motor, contrato, CMS e interface implementados; suíte principal 488/488 e build
  passaram antes da revisão final. Descoberta trata arrays JSON nulos de históricos
  compactados sem falhar.
- Revisão independente: uma falha importante na separação descoberta/habilitação.
  Reproduzida em teste de banco antes da correção: descoberta anterior ao gate não
  deve antecipar aquisição nem contar vitórias anteriores à habilitação.
- Ruling: manter a descoberta visual independente do gate configurado no CMS;
  missões exigem descoberta e gate, com o maior dos marcos descoberta/gate/reset
  para começar a contagem — preserva autoria do CMS; um personagem encontrado
  antecipadamente pode aparecer com missão ainda travada até a batalha configurada.
- Migration 057 não cria marca de autoria para Ártemis: o seed já respeita seu
  estado disabled, e essa marca sintética impediria bootstrap do catálogo em
  instalação vazia. Marcas existentes do CMS continuam preservadas.
- Correção da revisão: teste de banco reproduzido RED (habilitação antecipada e
  contagem indevida), depois GREEN. Disponibilidade exige descoberta e gate;
  contagem respeita o maior marco. Suíte completa após a correção:
  `npm test -- --maxWorkers=2`: 488/488; `npm run test:db`: 156/156;
  `npm run typecheck` e `npm run build`: exit 0; `git diff --check`: exit 0.
- Navegador: cadastro de conta QA nova, Lista com somente 5 conhecidos e Quadro
  com Kalis/Ridan; catálogo HTTP autenticado confirmou as duas novas habilidades,
  custos 50/40 e efeitos, sem Ártemis. `npm run db:migrate` aplicado localmente.
- A interrupção de ataques em área quando reflexão mata o agressor foi mantida
  conforme regra existente do motor; a avaliação ótima de estratégias da IA e
  a qualidade artística dos assets fornecidos não receberam novas garantias.
