-- O runner fornece transação e lock. Atualiza também habilidades editadas no CMS,
-- preservando identidade, alvo e efeitos adicionais. Snapshots de batalhas são imutáveis.
WITH balance(id,kind,field,value,cost,description,fallback) AS (VALUES
  ('damage-reflection','damage-reflection','percent',50,30,
   'Protege um aliado no próximo turno inimigo: devolve ao agressor 50% do dano direto efetivamente recebido, sem reduzir o dano sofrido. Não reflete sangramento ou outros danos por turno.',
   '{"kind":"damage-reflection","percent":50,"teamTurns":1}'::jsonb),
  ('simple-strike-ii','damage','amount',25,NULL::integer,
   'Causa 25 de dano a um inimigo.', '{"kind":"damage","amount":25}'::jsonb)
), prepared AS (
  SELECT a.id,a.effects,b.field,b.value,b.cost,b.description,b.fallback,
    (SELECT min(position) FROM jsonb_array_elements(a.effects) WITH ORDINALITY AS e(effect,position)
      WHERE effect->>'kind'=b.kind) AS first_effect
  FROM abilities a JOIN balance b ON b.id=a.id
)
UPDATE abilities a SET energy_cost=COALESCE(p.cost,a.energy_cost), description=p.description,
  effects=CASE WHEN p.first_effect IS NULL THEN jsonb_build_array(p.fallback) ELSE '[]'::jsonb END
    || COALESCE((SELECT jsonb_agg(CASE WHEN position=p.first_effect
        THEN jsonb_set(effect,ARRAY[p.field],to_jsonb(p.value)) ELSE effect END ORDER BY position)
      FROM jsonb_array_elements(p.effects) WITH ORDINALITY AS entries(effect,position)), '[]'::jsonb)
FROM prepared p WHERE a.id=p.id;

UPDATE abilities SET
  description='Remove imediatamente todos os escudos dos inimigos vivos, incluindo Guarda, Proteção coletiva, Proteção divina e Invulnerabilidade. Também interrompe a cura vinculada ao escudo removido e impede novos escudos pelos próximos 2 turnos da equipe deles.',
  effects=CASE WHEN effects @> '[{"kind":"dispel-shields"}]'::jsonb THEN '[]'::jsonb
      ELSE '[{"kind":"dispel-shields"}]'::jsonb END
    || COALESCE((SELECT jsonb_agg(effect ORDER BY position)
      FROM jsonb_array_elements(effects) WITH ORDINALITY AS entries(effect,position)
      WHERE effect->>'kind'<>'shield-block'), '[]'::jsonb)
    || '[{"kind":"shield-block","teamTurns":2}]'::jsonb
WHERE id='retaliation';
