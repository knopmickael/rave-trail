# Redefinição de habilidades — migration 055

Implementação dos requisitos de `todo-list.md`. Publique o motor, frontend e a
migration `055_burn_reflection_and_concentration.sql` juntos.
O rebalanceamento da migration **058** ajusta Repelir dano, Golpe simples II e Retaliação.
A migration **059** amplia Repelir dano para dois turnos inimigos; o motor passa a ignorar escudos do agressor no dano devolvido.
A migration **060** amplia essa duração para cinco turnos inimigos, transforma Concentração profunda em remoção de debuffs por 25 de energia e permite que Drenar alma ignore escudos e reduções de dano.

## Catálogo

| Habilidade | Energia | Comportamento |
|---|---:|---|
| Corte rápido | 35 | 25 de dano imediato e sangramento de 5 nos três próximos turnos da equipe alvo. |
| Uivo do lobo | 35 | 25 de dano e queimadura por três turnos da equipe alvo; não bloqueia mais suas ações. |
| Fúria devastadora | 60 | 45 de dano em cada inimigo vivo. |
| Repelir dano | 30 | Um aliado devolve 50% do dano direto recebido nos próximos cinco turnos inimigos; o dano devolvido ignora escudos do agressor. |
| Concentração profunda | 25 | Remove todos os debuffs de um aliado ou de si mesmo, incluindo sangramento, queimadura, congelamento, bloqueios e maldições. |
| Drenar alma | 35 | Causa 25 de dano ignorando escudos e reduções de dano; recupera o HP realmente retirado do alvo, até o HP máximo do usuário. |
| Rugido do dragão | 35 | 25 de dano e bloqueio de todas as habilidades no próximo turno da equipe alvo. |
| Explosão sísmica | 50 | 35 de dano em cada inimigo vivo. |
| Trono de gelo | 45 | Bloqueia ataques de todos os inimigos nos próximos dois turnos da equipe deles. |
| Golpe simples II | 20 | Causa 25 de dano a um inimigo. |
| Retaliação | 30 | Remove escudos e cura vinculada dos inimigos vivos; impede novos escudos por dois turnos da equipe afetada. |

As cinco novas habilidades ficam disponíveis no catálogo e nos seletores visuais
do CMS, sem alterar automaticamente os quatro slots dos personagens. Seus assets
estão em `frontend/public/media/abilities/`; o caminho público é `/media/abilities/`.
O arquivo correto de Trono de gelo é `frozen-throne.png`.

## Regras do motor

- **Queimadura:** bloqueia cura direta, cura por dreno e cura vinculada à Guarda,
  além de novas aplicações de Guarda e Invulnerabilidade. Não remove os escudos
  existentes nem impede energia, ressurreição, Benção divina ou reflexão. A cura
  vinculada continua contando sua duração, mas os ticks bloqueados não são repostos.
  Expira antes dos efeitos de início do quarto turno da equipe afetada.
- **Reflexão:** não absorve dano. Calcula `floor(dano efetivamente recebido * 50/100)`
  por golpe direto, inclusive dreno, descontando antes a defesa e o limite de HP do
  aliado. O dano devolvido ignora Guarda, Proteção coletiva/divina e Invulnerabilidade
  do agressor, mas respeita Benção divina; não recebe bônus de ataque nem gera outra reflexão. Sangramento não
  reflete. Pode acontecer mesmo em um golpe fatal no aliado. Se matar o agressor,
  interrompe os golpes restantes da habilidade, e o dreno não o ressuscita.
  Reaplicar substitui o percentual/prazo; Retaliação não remove esse efeito.
  Repelir dano dura os próximos cinco turnos inimigos, inclusive
  extras, e expira ao encerrar o quinto. Turnos do time protegido não consomem a duração.
- **Bloqueio de escudos:** Retaliação combina `dispel-shields` e `shield-block`.
  Bloqueia Guarda (incluindo Proteção coletiva/divina) e Invulnerabilidade por dois
  turnos da equipe alvo, inclusive extras. Expira antes do terceiro turno dessa
  equipe. Escudos coletivos pulam os alvos bloqueados; cura, bônus de ataque,
  Benção divina e reflexão continuam permitidos.
- **Concentração profunda:** usa `cleanse-debuffs` em um aliado vivo ou no usuário.
  Remove sangramento, queimadura, bloqueios de ataques/habilidades/escudos,
  concentração antiga e maldições, preservando escudos, cura vinculada, bônus de
  ataque, Benção divina e reflexão. Funciona em alvos queimados. Um aliado
  desbloqueado pode agir depois da limpeza no mesmo combo; quem está impedido de
  usar habilidades continua precisando de outro aliado para removê-lo. Não
  recupera energia nem aplica novos bloqueios. O efeito antigo `concentration`
  continua disponível para autoria e snapshots de batalhas anteriores.
- **Drenar alma:** `drain.ignoreShields=true` ignora Guarda, proteções coletivas e
  Invulnerabilidade sem remover esses efeitos. Continua respeitando Benção divina,
  reflexão e queimadura do usuário (que bloqueia a cura). Drenar existência e
  outros drenos sem essa opção continuam respeitando as defesas do alvo.
- **Congelamento:** usa o contrato existente `ability-block`, com o ícone da
  habilidade que o aplicou. **Trono de gelo** usa `attack-block`: bloqueia dano,
  dreno e sangramento, mas mantém disponíveis habilidades de suporte.
- Turnos extras contam nos relógios correspondentes. A reflexão usa o relógio da
  equipe adversária; queimadura, concentração e bloqueios usam o da equipe alvo.

## CMS e persistência

O formulário manual oferece `burn`, `damage-reflection`, `concentration` e `cleanse-debuffs`, com
validação de alvo, percentual inteiro de 1–100 e duração de 1–20 turnos. O combate
mostra seus ícones e desabilita as ações do personagem em concentração. Nomes,
descrições e mensagens de interface possuem traduções para inglês. Drenos oferecem
a opção booleana `ignoreShields`, editável no formulário manual.

A migration atualiza os campos solicitados das três habilidades existentes,
preservando nomes, imagens e efeitos adicionais de autoria. As cinco novas são
inseridas sem substituir registros já existentes com seus IDs. O seed preserva
autoria posterior pelo CMS. Snapshots de batalhas antigas continuam com seus
contratos antigos, inclusive Uivo com bloqueio de habilidades; equipes, progresso
e históricos não são reescritos.

Para atualizar o banco local, execute `npm run cms:local:db:setup` e reinicie o CMS
para carregar o novo contrato de validação. Para o jogo, reinicie o backend local
após a atualização. O deploy executa a migration pelo fluxo normal.

Os testes de repositório usam fixtures do catálogo base (migrations numeradas),
independentes das edições de autoria exportadas pelo CMS. O teste de integração
`new-abilities.db.test.ts` também verifica a cadeia completa real, incluindo essas
edições, enquanto os testes do CMS verificam a geração e o replay do SQL exportado.
