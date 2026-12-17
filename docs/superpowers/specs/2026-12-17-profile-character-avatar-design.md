# Foto de perfil com personagens desbloqueados

## Intenção e aprovação

Permitir que o jogador personalize a foto da conta usando os rostos de personagens já desbloqueados no Quadro de missões. Proposta aprovada pelo usuário em 17/12/2026.

## Comportamento

- O painel **Meu perfil** apresenta uma grade dos personagens retornados pelo Quadro de missões com `unlocked: true`.
- Personagens iniciais, ausentes do Quadro de missões, não entram na seleção.
- Escolher um rosto salva imediatamente a foto na conta. O painel e o cartão do menu exibem a nova foto depois da confirmação do servidor.
- A escolha persiste entre sessões e dispositivos. Sem escolha, permanece o ícone genérico.
- O servidor valida a escolha usando os desbloqueios da conta autenticada; não aceita URLs de imagens fornecidas pelo cliente.
- Carregamento, ausência de opções e falha na consulta ou no salvamento têm retorno visível e possibilidade de tentar novamente.

## Abordagens

1. **Grade no perfil existente com persistência na conta — aprovada.** Reutiliza o painel e as imagens do catálogo, mantendo a personalização junto do nome.
2. Tela separada de personalização: adicionaria navegação sem necessidade para esta mudança pequena.
3. Escolha salva somente no navegador: não atenderia à persistência na conta entre acessos e dispositivos.

## Decisões de implementação

Manter React, Fastify e PostgreSQL existentes, sem dependências novas. Persistir a identificação da unidade na conta e resolver nome/retrato no servidor, reutilizando a mídia atual do catálogo. Estender a edição de perfil e conservar a edição independente do nome. Não alterar prazo das sessões ao trocar a foto.

Se o personagem selecionado for excluído ou desabilitado pelo CMS, apresentar o ícone genérico. Usar botões acessíveis com nome do personagem, indicação da seleção e foco visível. A grade deve respeitar o espaço disponível no diálogo e permitir rolagem.

## Limites

Sem upload, editor de imagem, novos rostos ou mudança das regras de desbloqueio. O critério de elegibilidade é aparecer desbloqueado no Quadro de missões, inclusive quando esse quadro também representa personagens premium. O executor decide os detalhes de CSS seguindo o menu existente.
