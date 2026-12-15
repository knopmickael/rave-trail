-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('quick-slash','Corte rápido','Causa 25 de dano a um inimigo imediatamente e provoca sangramento, causando 10 de dano à cada turno de sua equipe pelos próximos 3 turnos.',35,'enemy','[{"kind":"damage","amount":25},{"kind":"bleed","amount":10,"turns":3}]','/media/abilities/quick-slash.png')
          ON CONFLICT (id) DO UPDATE SET name='Corte rápido',description='Causa 25 de dano a um inimigo imediatamente e provoca sangramento, causando 10 de dano à cada turno de sua equipe pelos próximos 3 turnos.',energy_cost=35,target='enemy',effects='[{"kind":"damage","amount":25},{"kind":"bleed","amount":10,"turns":3}]',icon_path='/media/abilities/quick-slash.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','quick-slash',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
