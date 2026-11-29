-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('frozen-throne','Trono de gelo','Impede que os inimigos utilizem habilidades ofensivas pelos próximos 2 turnos de sua equipe.',40,'all-enemies','[{"kind":"attack-block","teamTurns":2}]','/media/abilities/frozen-throne.png')
          ON CONFLICT (id) DO UPDATE SET name='Trono de gelo',description='Impede que os inimigos utilizem habilidades ofensivas pelos próximos 2 turnos de sua equipe.',energy_cost=40,target='all-enemies',effects='[{"kind":"attack-block","teamTurns":2}]',icon_path='/media/abilities/frozen-throne.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','frozen-throne',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
