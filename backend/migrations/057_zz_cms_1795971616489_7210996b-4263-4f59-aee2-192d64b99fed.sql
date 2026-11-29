-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('heal','Recuperar vida','Restaura 25 HP de um aliado vivo, sem ultrapassar o HP máximo.',30,'ally','[{"kind":"heal","amount":25}]','/media/abilities/heal.jpg')
          ON CONFLICT (id) DO UPDATE SET name='Recuperar vida',description='Restaura 25 HP de um aliado vivo, sem ultrapassar o HP máximo.',energy_cost=30,target='ally',effects='[{"kind":"heal","amount":25}]',icon_path='/media/abilities/heal.jpg';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','heal',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
