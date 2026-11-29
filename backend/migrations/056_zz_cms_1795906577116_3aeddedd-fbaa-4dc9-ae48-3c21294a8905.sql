-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('resurrection','Trazer dos mortos','Ressuscita um aliado derrotado com o HP máximo.',60,'defeated-ally','[{"kind":"revive","hpRatio":1}]','/media/abilities/resurrection.jpg')
          ON CONFLICT (id) DO UPDATE SET name='Trazer dos mortos',description='Ressuscita um aliado derrotado com o HP máximo.',energy_cost=60,target='defeated-ally',effects='[{"kind":"revive","hpRatio":1}]',icon_path='/media/abilities/resurrection.jpg';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','resurrection',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
