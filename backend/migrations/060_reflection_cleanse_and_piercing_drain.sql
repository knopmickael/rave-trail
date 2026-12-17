-- O runner fornece transação e lock. Preserva nomes, imagens e autoria não
-- relacionada ao balanceamento; Concentração profunda recebe uma função nova.
UPDATE abilities SET
  description='Protege um aliado nos próximos 5 turnos da equipe inimiga: devolve ao agressor 50% do dano direto efetivamente recebido, ignorando Guarda, Proteção coletiva, Proteção divina e Invulnerabilidade do agressor, sem reduzir o dano sofrido. Não reflete sangramento ou outros danos por turno.',
  effects=CASE WHEN effects @> '[{"kind":"damage-reflection"}]'::jsonb THEN '[]'::jsonb
      ELSE '[{"kind":"damage-reflection","percent":50,"teamTurns":5}]'::jsonb END
    || COALESCE((SELECT jsonb_agg(CASE WHEN effect->>'kind'='damage-reflection'
        THEN jsonb_set(effect,'{teamTurns}','5'::jsonb) ELSE effect END ORDER BY position)
      FROM jsonb_array_elements(effects) WITH ORDINALITY AS entries(effect,position)), '[]'::jsonb)
WHERE id='damage-reflection';

UPDATE abilities SET
  description='Remove todos os debuffs de um aliado ou de si mesmo, incluindo sangramento, queimadura, congelamento, bloqueios e maldições.',
  energy_cost=25,
  target='ally',
  effects='[{"kind":"cleanse-debuffs"}]'::jsonb
WHERE id='deep-concentration';

UPDATE abilities SET
  description='Causa 25 de dano a um inimigo, ignorando escudos e reduções de dano, e recupera do usuário a mesma quantidade de HP aplicada como dano, sem ultrapassar o HP máximo.',
  effects=CASE WHEN effects @> '[{"kind":"drain"}]'::jsonb THEN '[]'::jsonb
      ELSE '[{"kind":"drain","amount":25,"ignoreShields":true}]'::jsonb END
    || COALESCE((SELECT jsonb_agg(CASE WHEN effect->>'kind'='drain'
        THEN jsonb_set(effect,'{ignoreShields}','true'::jsonb) ELSE effect END ORDER BY position)
      FROM jsonb_array_elements(effects) WITH ORDINALITY AS entries(effect,position)), '[]'::jsonb)
WHERE id='soul-drain';
