-- O runner fornece transação e lock. Preserva custo, percentual e efeitos extras
-- do CMS, atualizando a duração de Repelir dano. O motor ignora escudos na reflexão.
UPDATE abilities SET
  description='Protege um aliado nos próximos 2 turnos da equipe inimiga: devolve ao agressor 50% do dano direto efetivamente recebido, ignorando Guarda, Proteção coletiva, Proteção divina e Invulnerabilidade do agressor, sem reduzir o dano sofrido. Não reflete sangramento ou outros danos por turno.',
  effects=CASE WHEN effects @> '[{"kind":"damage-reflection"}]'::jsonb THEN '[]'::jsonb
      ELSE '[{"kind":"damage-reflection","percent":50,"teamTurns":2}]'::jsonb END
    || COALESCE((SELECT jsonb_agg(CASE WHEN effect->>'kind'='damage-reflection'
        THEN jsonb_set(effect,'{teamTurns}','2'::jsonb) ELSE effect END ORDER BY position)
      FROM jsonb_array_elements(effects) WITH ORDINALITY AS entries(effect,position)), '[]'::jsonb)
WHERE id='damage-reflection';
