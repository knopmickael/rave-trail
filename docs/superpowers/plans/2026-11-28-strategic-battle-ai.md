# IA de combate estratégica

## Pedido
Revisar a escolha de habilidades/combos dos inimigos, buscando vitória como um
jogador competente. Implementar, validar e commitar/push para `develop`.

## Diagnóstico reproduzido
Bot com 100 HP e Investida contra um atacante idêntico e uma unidade sem ações
com 10 HP. A IA antiga mata o alvo inofensivo primeiro e perde após três respostas;
focar o atacante vence com os mesmos recursos. A enumeração do turno é completa,
mas a árvore usa somente três combos, uma shortlist curta e valor fixo por vivo.

## Abordagem
- Preservar as regras, equipes, atributos e energia: melhorar somente decisões.
- Avaliar potencial ofensivo e suporte de cada combatente, recursos e status.
- Conservar diversidade de alvos e ações ao selecionar candidatos à busca.
- Busca adversarial com aprofundamento iterativo e orçamento determinístico de
  posições, retendo a última análise completa. Finalizações imediatas continuam
  sendo procuradas na enumeração completa do turno atual.
- Sem acessar a fila futura do jogador ou serviços externos de IA.

## Verificação
1. Regressão pública em `planEnemyTurn`: focar a ameaça e vencer o cenário acima.
2. Cenários de longo prazo, combos com suporte/controle e habilidades atuais.
3. Preservar legalidade, determinismo e snapshots; comparação com planejador antigo
   em cenários fixos e medição de desempenho em equipes da campanha.
4. Testes gerais/banco, typecheck, build e revisão independente; commit/push.

## Implementação e evidências
- Avaliação pelo potencial ofensivo e suporte, com valor intrínseco independente
  da quantidade de inimigos já eliminados; cache local por papel/bônus.
- Busca até nove combos, candidatos diversos por alvos concretos, respostas mais
  amplas em finais pequenos e retenção da última iteração completamente analisada.
- Chaves de cache com prazos relativos; somente resultados alfa-beta exatos são
  reutilizados. Simulações duplicadas também consomem orçamento antes de executar
  o motor. Limites: 80 mil simulações e 80 mil nós, além da enumeração obrigatória
  do turno atual.
- Regressões de foco da ameaça e concentração perderam/falharam antes da alteração
  e passaram após a implementação. Relógios equivalentes, queimadura/reflexão e
  imutabilidade também cobertos.
- Revisão independente identificou desconto tardio de simulações duplicadas. O
  teste com quatro habilidades equivalentes registrou 246.231 prévias antes da
  correção e passou no limite explícito depois dela.
- Os 20 cenários do oráculo ofensivo agora são casos individuais, com orçamento
  por cenário, em vez de compartilhar um único timeout para 20 decisões profundas.
- Benchmark reproduzível: 24 posições, BOT antigo 17 vitórias, novo 19; três ganhos,
  uma regressão e dois confrontos inacabados para cada. Medidas locais de 195 decisões:
  mediana 1.019 ms, p95 1.287 ms e máximo 1.460 ms.
- Durante o trabalho entraram commits de autoria `dc05fa5` e `8699d76`; preservados
  integralmente. A implementação da IA não altera conteúdo ou atributos do catálogo.
- Validação final: 469 testes gerais, 152 testes de banco, typecheck e build de
  produção aprovados. O teste de determinismo executa duas buscas completas sobre
  snapshot congelado e recebeu timeout compatível com esse trabalho agregado;
  o limite real de simulações é verificado separadamente por contagem de chamadas.
