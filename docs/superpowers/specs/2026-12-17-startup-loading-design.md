# Carregamento de entrada do jogo

## Intenção e aprovação
Desenho aprovado na conversa: aguardar os recursos necessários antes de liberar o jogo, evitando imagens surgindo atrasadas e o céu parado durante o download em produção.

## Abordagens
- Manter o preload em segundo plano: entrada rápida, mas mantém o problema observado.
- Carregar tudo na entrada, com progresso e retry: espera inicial maior, porém navegação preparada. Abordagem aprovada.
- Carregar apenas a próxima tela: menor download inicial, mas novas esperas durante a navegação; não atende ao pedido.

## Desenho
- Reutilizar a tela inicial, com barra acessível e porcentagem por recursos concluídos, sem simulação de bytes.
- Aguardar imagens estáticas decodificadas, downloads completos de vídeo/áudio, sessão e módulos lazy de batalha e multiplayer.
- Após conhecer a conta, aguardar dados das telas acessíveis e imagens descobertas nas respostas antes do menu. Mapas bloqueados continuam sendo descobertos ao desbloquear.
- Compartilhar downloads em andamento e fontes Blob de mídia com os consumidores; limitar concorrência e reutilizar sucessos no retry.
- Em erro, manter entrada bloqueada e oferecer nova tentativa. Sessão expirada mantém o fluxo de login existente.
- Respeitar movimento reduzido, dispensando vídeos decorativos nessa preferência. Autoplay continua sujeito à interação e às regras do navegador.

## Restrições e escopo
React/TypeScript e estilos existentes, sem novas dependências. Português e inglês. Sem mudanças no backend ou autenticação. Não prometer fluidez absoluta da GPU/rede após a entrada; preparar os recursos conhecidos e acessíveis.

## Decisões do implementador
Cache de mídia em memória pela vida da página; progresso por arquivo e fases para sessão/dados/módulos. Timeout de downloads para oferecer retry em conexões interrompidas. Validar cache, decode, falha, retry, sessão, login e preferência de movimento.
