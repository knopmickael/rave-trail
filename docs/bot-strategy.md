# Estratégia do BOT — planejamento adversarial

## Fonte e alcance

`planEnemyTurn`, em `shared/src/core/battle-ai.ts` e exportado por `battle.ts`, é
puro e determinístico. Campanha e Batalha rápida usam o mesmo planejador sobre o
snapshot autoritativo, incluindo habilidades editadas pelo CMS. A IA dispõe das
mesmas ações, energia, alvos e regras do jogador.

## Enumeração e objetivo

- Enumera o combo atual inteiro: ordem dos personagens, habilidades, alvos,
  retenções intermediárias e encerramento em qualquer prefixo, inclusive passar.
- Simula com `previewActions`/`executeTurn`, incluindo cura, drenagem, Guarda,
  invulnerabilidade, queimadura, reflexão, concentração, bloqueios, sangramento,
  turnos extras e transformação. Um ressuscitado só pode agir no próximo turno.
- Quando pode encerrar imediatamente a partida, escolhe uma finalização com o
  menor número de ações, antes de buscar preparações futuras.
- Fora disso, busca vitória e sobrevivência ao contra-ataque. Cura, proteção,
  ressurreição, controle ou preparação podem valer mais do que dano imediato.

## Avaliação estratégica

O valor de cada combatente considera HP, potencial ofensivo e suporte de seu
conjunto de habilidades, custo de energia e efeitos ativos. Assim, a IA pode
concentrar dano numa ameaça importante em vez de gastar turnos eliminando um alvo
fraco e inofensivo. O potencial intrínseco não diminui só porque a equipe eliminou
um adversário: isso evita premiar artificialmente a manutenção de inimigos vivos.

A avaliação inclui energia restante, ações extras, bônus de dano, defesa, cura
vinculada ao escudo, proteção contra morte, reflexão, queimadura, concentração e
perda temporária de ações. Os resultados reais do motor prevalecem sobre esses
valores heurísticos.

## Busca e limites de cálculo

O aprofundamento iterativo considera até **nove combos**, alternando maximização
e minimização conforme o lado realmente ativo — turnos extras não entregam a vez
ao adversário. A busca usa poda alfa-beta e memoriza resultados exatos; limites
de uma janela podada não são reutilizados como se fossem resultados exatos.

Após enumerar um turno, conserva até 12 candidatos, combinando as melhores
avaliações com diversidade de efeitos e alvos concretos. Entre turnos normalmente
aprofunda quatro respostas; finais com até três combatentes vivos podem explorar
até 12. As folhas consideram a melhor avaliação da enumeração completa do turno.

O orçamento é de **80 mil simulações** e **80 mil nós de busca** por
decisão. A enumeração completa do turno atual é garantida, mesmo se consumir o
orçamento. O planejador mantém a última análise concluída quando um limite é
atingido, sem publicar uma iteração parcial. O orçamento é por operações, não por
tempo de relógio, preservando decisões reproduzíveis.

As chaves de cache representam as durações relativas dos efeitos e o estado
relevante do combate. Posições equivalentes podem ser reutilizadas mesmo quando
seus números absolutos de turno diferem. Cada decisão mantém seus próprios caches.

## Verificação e comparação

Os testes cobrem oportunidades imediatas contra uma referência independente,
ações legais, energia, cura, proteção, ressurreição, alvos importantes, planejamento
de concentração até o golpe decisivo, reflexão fatal, queimadura, relógios relativos,
imutabilidade e determinismo. A integração PostgreSQL verifica que o combo salvo
é executado após a pausa do BOT, inclusive com consultas concorrentes.

Para comparar com o planejador anterior:

```powershell
npm run benchmark:ai
# Ou outra referência Git compatível:
npm run benchmark:ai -- --baseline f8dea37
```

O benchmark usa 24 posições fixas dos seis primeiros confrontos da campanha 1,
quatro combinações de HP/energia e o mesmo controlador adversário. As duas versões
usam o catálogo e as regras atuais; só a escolha de ações muda. O limite é de 30
combos por partida e os resultados são emitidos como JSON.

Na comparação local desta implementação: **17 vitórias do BOT antigo e 19 do
atual**, três vitórias recuperadas e uma posição que regrediu, com dois
confrontos inacabados em cada versão. Foram medidas 195 decisões da versão nova:
mediana de aproximadamente 1.019 ms, p95 de 1.287 ms e máximo de 1.460 ms. Esses números
descrevem essa execução e essas posições; não são garantia de vitória ou limites
de latência para outros catálogos, estados ou máquinas.
