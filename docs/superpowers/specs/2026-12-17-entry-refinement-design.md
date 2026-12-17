# Entrada simplificada e ajuda interna

Desenho aprovado na conversa após feedback sobre dois carregamentos.

## Fluxo
Logo + Começar jogo → login/cadastro → um único carregamento visível → menu. Sessão restaurada pula o formulário. Recursos podem ser preparados em segundo plano na entrada; a barra e erros de assets aparecem somente depois da autenticação e de solicitar a entrada. Retentativas ficam nessa mesma etapa, sem devolver o jogador à tela de Começar jogo. Verificação de sessão mantém erro/retry próprio, sem barra de assets.

## Interface
- Remover o bloco de descrição e link da tela inicial. Manter logo, idiomas, botão e badge existentes.
- Adicionar Sobre / Como jogar ao menu. Abrir conteúdo interno reutilizado da página Sobre, com retorno ao menu sem recarregar a página, mantendo sessão, idioma, áudio e céu.
- Substituir o dropdown de idiomas em todos os pontos por dois botões de bandeiras SVG locais (Brasil e Estados Unidos). Destaque da escolha ativa, nome acessível Português/English, foco por teclado e preferência persistida. Detecção do navegador continua automática até escolha explícita; não adicionar um terceiro botão.
- O site screw.com.br e www.screw.com.br redirecionou para Domínio indisponível na consulta; usar SVGs locais conforme aprovado.

## Abordagens
Esperar tudo antes do login requer recursos protegidos ainda indisponíveis e causou duas esperas. Uma etapa visível pós-login, aproveitando preload silencioso, atende ao pedido. Reutilizar conteúdo React interno evita navegação externa e duplicação; preservar /sobre/ como entrada pública.

## Direção visual e restrições
Reutilizar o céu e o logo como foco da entrada, sem painel de apresentação. Paleta existente: céu #389be8, pergaminho #fff9ef, tinta #48210e, acento #f58220, ouro #e9c57a. Fonte Segoe UI existente. Bandeiras pequenas em alvos de pelo menos 44px; seleção com borda e indicador, sem depender apenas da cor. Ajuda alinhada à esquerda em artigo legível, largura máxima de 960px. Estilos de conteúdo escopados para não alterar os demais menus. Sem dependências ou mudanças de backend; português/inglês, movimento reduzido e página pública preservados.
