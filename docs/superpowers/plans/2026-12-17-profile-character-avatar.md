# Profile Character Avatar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir escolher e persistir a foto da conta entre os rostos já desbloqueados no Quadro de missões.

**Architecture:** Guardar o ID da unidade em `users` e hidratar o retrato no servidor. Estender `PATCH /api/profile` com edição independente da foto e reutilizar `GET /api/character-unlocks` para opções e autorização. Integrar uma grade ao diálogo existente sem alterar o fluxo de edição do nome.

**Tech Stack:** TypeScript, React 19, Fastify 5, PostgreSQL, Zod, Vitest e Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-17-profile-character-avatar-design.md`

## Global Constraints

- Exibir somente personagens retornados pelo Quadro de missões com `unlocked: true`; excluir personagens iniciais ausentes do quadro.
- Persistir a escolha por conta entre sessões e dispositivos.
- Manter o ícone genérico sem escolha ou se a unidade escolhida for excluída/desabilitada.
- Salvar imediatamente ao escolher e atualizar a UI somente depois da confirmação do servidor.
- Reutilizar a mídia existente, sem dependências novas.
- Preservar alterações preexistentes no workspace e não criar commits sem pedido explícito do usuário.

## Review Focus

- Solicitações forjadas com personagem bloqueado, inicial ou inexistente devem ser rejeitadas pelo servidor (Task 1).
- Uma conta não pode trocar a foto de outra por parâmetros de URL ou campos extras (Task 1).
- Editar o nome deve preservar a foto, e trocar a foto deve preservar nome e expiração da sessão (Tasks 1–2).
- Falhas de rede não podem apagar a foto atual nem impedir uma nova tentativa (Task 3).
- Conta sem desbloqueios, personagem desabilitado e sessão expirada devem ter retorno coerente (Tasks 1 e 3).

---

### Task 1: Persistência e autorização da foto

**Files:**
- Create: `backend/migrations/061_profile_character_avatar.sql` (confirmar o próximo número livre na execução).
- Modify: `shared/src/contracts.ts`, `backend/src/auth/repository.ts`, `backend/src/db/auth-repository.ts`, `backend/src/app.ts`.
- Test: `backend/src/app.test.ts`, `backend/src/db/auth-repository.db.test.ts`.

**Interfaces:**
- Produces: `User.avatar?: { id: string; name: string; portrait: string } | null`.
- Produces: `AuthRepository.updateProfile(userId: string, updates: { name?: string; avatarUnitId?: string }): Promise<User>`; manter `updateName` para os consumidores existentes e delegar a esse método.
- HTTP: `PATCH /api/profile` aceita `{ name?: string, avatarUnitId?: string }`, exige pelo menos um campo, rejeita campos desconhecidos e retorna `{ user: User }`.
- Consumes: `GameRepository.getCharacterUnlocks(userId)` para verificar `characters.some(c => c.id === avatarUnitId && c.unlocked)`.

- [ ] Adicionar testes HTTP que desbloqueiem `road-raider-1-base`, troquem a foto e confirmem o retrato em `/auth/me` e após login. Rejeitar personagem bloqueado, inicial, inexistente, payload vazio, URL de imagem, ausência de sessão e origem externa. Verificar isolamento entre duas contas, preservação do nome/foto em edições independentes e prazo original da sessão.
- [ ] Rodar `npm test -- backend/src/app.test.ts`; confirmar falha pelos novos contratos ainda ausentes.
- [ ] Criar coluna nullable `users.avatar_unit_id text REFERENCES units(id) ON DELETE SET NULL`, com índice parcial para valores não nulos. Usar consultas parametrizadas. Hidratar `avatar` via unidade habilitada nas leituras de sessão, credenciais e respostas de atualização. Incluir foto na resposta de login e valor nulo na conta nova. Preservar campos omitidos; validar todos os campos e elegibilidade antes de escrever. Se nome e foto forem enviados juntos, persistir ambos atomicamente em `updateProfile`.
- [ ] Atualizar o repositório em memória dos testes e demais implementações de `AuthRepository` identificadas pelo typecheck.
- [ ] Adicionar teste PostgreSQL: persistir foto por `updateProfile`, recriar o repositório, recuperar pelas credenciais e sessão; editar nome sem perder foto; desabilitar a unidade e confirmar `avatar: null`, reabilitando o conteúdo ao terminar. Confirmar que outra conta mantém `avatar: null`.
- [ ] Rodar `npm test -- backend/src/app.test.ts` e `npm run test:db -- backend/src/db/auth-repository.db.test.ts`; exigir aprovação de ambos. Usar somente o banco de teste já exigido pela suíte.

### Task 2: Cliente HTTP e estado da conta

**Files:**
- Modify: `frontend/src/api.ts`, `frontend/src/App.tsx`.
- Test: `frontend/src/api.test.tsx`.

**Interfaces:**
- Consumes: `User.avatar` e `PATCH /api/profile` da Task 1.
- Produces: `api.updateAvatar(unitId: string): Promise<User>` com payload `{ avatarUnitId: unitId }` e atualização do cache de sessão, respeitando a geração atual.
- Produces: callback do App `saveAvatar(unitId: string): Promise<void>` transmitido como `MainMenu.onSaveAvatar`; tratar 401 como a edição atual do nome.
- Mantém: `api.updateProfile(name: string): Promise<User>` e `MainMenu.onSaveName`.

- [ ] Adicionar teste do cliente que salve a foto, confira método/payload e confirme que `api.session()` reutiliza a conta atualizada. Confirmar que resposta antiga depois de `clearGameData()` não repovoa a sessão de outra conta.
- [ ] Rodar `npm test -- frontend/src/api.test.tsx`; confirmar falha antes da implementação.
- [ ] Implementar o método e callback acima, preservando foto nas respostas e no estado compartilhado; não duplicar o catálogo no estado do App.
- [ ] Rodar `npm test -- frontend/src/api.test.tsx`; exigir aprovação.

### Task 3: Seleção acessível no diálogo de perfil

**Files:**
- Modify: `frontend/src/features/menu/MainMenu.tsx`, `frontend/src/features/menu/menu.css`, `frontend/src/i18n/messages.ts`.
- Create: `frontend/src/features/menu/ProfileAvatarPicker.tsx`, `frontend/src/features/menu/ProfileAvatarPicker.test.tsx`.
- Test: `frontend/src/App.test.tsx` (preservar alterações preexistentes).

**Interfaces:**
- Consumes: `api.characterUnlocks()`, `User.avatar`, `onSaveAvatar(unitId): Promise<void>`.
- Produces: `ProfileAvatarPicker({ avatarId, disabled, onSave, onBusyChange, onSessionExpired })`; callbacks tipados respectivamente como `(unitId: string) => Promise<void>`, `(busy: boolean) => void` e `() => void`. Montar ao abrir o perfil para consultar novamente o cache invalidado por vitórias. Conectar expiração ao handler do App.
- `ProfilePicture` aceita `avatar?: User['avatar']`, exibindo imagem quando presente e mantendo o SVG atual em caso contrário.

- [ ] Adicionar testes da grade: somente unidades desbloqueadas; mensagem sem opções; carregamento; erro com botão de tentar novamente; seleção salva e indicada; cliques duplicados bloqueados durante envio; erro de envio mantém foto e permite repetir; 401 chama expiração. Usar nomes acessíveis que incluam nome do personagem e `aria-pressed` para seleção.
- [ ] Adicionar teste no App: abrir perfil, escolher rosto, conferir atualização no diálogo e cartão, desmontar/reabrir com sessão persistida e confirmar a foto. Testar edição do nome depois da escolha sem perder retrato.
- [ ] Rodar `npm test -- frontend/src/features/menu/ProfileAvatarPicker.test.tsx frontend/src/App.test.tsx`; confirmar falha dos novos casos antes da implementação.
- [ ] Implementar grade compacta com retratos, nomes traduzidos, indicação de selecionado, foco visível e região de status. Integrar carregamento/salvamento aos bloqueios do diálogo para evitar concorrência com edição do nome e logout. Adicionar traduções PT/EN às novas mensagens.
- [ ] Rodar `npm test -- frontend/src/features/menu/ProfileAvatarPicker.test.tsx frontend/src/App.test.tsx frontend/src/api.test.tsx backend/src/app.test.ts` e `npm run typecheck`; exigir aprovação.
- [ ] Validar no navegador: abrir perfil, estado vazio, grade e rolagem, seleção, teclado e persistência ao recarregar. Usar conta de teste e inspecionar foco e foto no menu.
- [ ] Rodar `npm run build` e `git diff --check`; revisar o diff dos arquivos alterados antes de comunicar conclusão.
