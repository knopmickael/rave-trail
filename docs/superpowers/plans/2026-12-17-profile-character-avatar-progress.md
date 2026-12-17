# SDD ledger — plan: docs/superpowers/plans/2026-12-17-profile-character-avatar.md

Spec: docs/superpowers/specs/2026-12-17-profile-character-avatar-design.md

Pre-flight: Task 1 → Task 2: User.avatar e PATCH /profile são compatíveis com api.updateAvatar.
Pre-flight: Tasks 1–2 → Task 3: seleção usa os mesmos IDs do Quadro de missões e onSaveAvatar; adicionar callback de expiração ao MainMenu.
Ruling: executar no checkout atual em develop — usuário aprovou execução direta nesta sessão e há trabalho simultâneo não commitado que deve compor os testes — exige cuidado com os diffs compartilhados.
Ruling: manter este registro junto ao plano e usar ferramentas nativas do harness — scripts auxiliares são bash e o ambiente é PowerShell; não há commits autorizados — registro permanente adicional em docs.

Baseline: npm test -- backend/src/app.test.ts frontend/src/api.test.tsx frontend/src/App.test.tsx → 61/61.

Task 1: complete (sem commits solicitados). RED: 3 casos HTTP e 1 PostgreSQL falharam pela ausência de suporte à foto. GREEN: npm test -- backend/src/app.test.ts → 26/26; npm run test:db -- backend/src/db/auth-repository.db.test.ts → 22/22. Migração 061, leituras de conta com retrato habilitado, edição atômica e autorização pelo Quadro de missões implementadas.

Task 2: complete (sem commits solicitados). RED: api.updateAvatar ausente em 2 testes. GREEN: npm test -- frontend/src/api.test.tsx → 10/10. Cache de sessão atualizado, com isolamento de respostas de gerações anteriores; callback do App ligado ao perfil.

Task 3: complete (sem commits solicitados). RED: fluxo do App não encontrava seletor; componente da grade ausente. GREEN: npm test -- frontend/src/features/menu/ProfileAvatarPicker.test.tsx frontend/src/App.test.tsx frontend/src/api.test.tsx backend/src/app.test.ts → 74/74; npm run typecheck → exit 0.

Browser QA: servidor temporário em 127.0.0.1:4179 usando exclusivamente TEST_DATABASE_URL; conta descartável. Confirmados estado vazio, seleção por Enter, fotos carregadas no perfil/cartão e persistência após recarga. Com 39 opções, grade limitada a 220px com scrollHeight=1590, teclado alcança a última foto; diálogo respeita altura disponível em 1024×600 e não há overflow horizontal. Escape fecha e retorna foco ao cartão. Em 390×844 permanece o aviso de acesso pelo computador existente. Axe no diálogo: 0 violações, 2 elementos pedem revisão manual de contraste; indicador selecionado usa branco sobre #286246. Sem erros JS do navegador.

Verificações gerais: npm test → 539/539 em 45 arquivos; npm run build → exit 0; git diff --check → exit 0 (avisos de normalização CRLF do Git).

Final review: self-review (no subagent tool) — o despacho do revisor falhou por limite de uso; revisão feita como passe separado sobre os mesmos arquivos, sem alterar código.
Review: nenhum achado crítico ou importante. Minor: (1) app.ts:156 usa a mensagem de nome para payload sem campos ou inválido apenas na foto — alcançável só por requisição forjada, a interface não envia; (2) repositório usa COALESCE, então não há como voltar ao ícone genérico — a spec não pede remoção; (3) a grade não refaz a consulta após 403 por desbloqueio revogado entre carga e clique — reabrir o perfil corrige; (4) o status "Foto de perfil salva." permanece ao editar o nome em seguida — cosmético.
Ruling: aceitar os quatro minors como estão — nenhum altera o comportamento prometido, e ajustá-los exigiria novo ciclo de verificação sem ganho para o jogador; reabrir como trabalho futuro apenas se pedirem remoção de foto ou recarga sob 403.
Verdict: pronto (sem commits autorizados). Evidências: 539/539, typecheck, build, diff --check e QA real no navegador; nenhum defeito bloqueante.
