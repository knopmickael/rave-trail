-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('divine-boon','Benção divina','Protege um aliado vivo contra o próximo dano fatal: ele permanece com 1 HP. A benção é consumida ao impedir a morte e não acumula.',35,'ally','[{"kind":"prevent-defeat"}]','/media/abilities/divine-boon.png')
          ON CONFLICT (id) DO UPDATE SET name='Benção divina',description='Protege um aliado vivo contra o próximo dano fatal: ele permanece com 1 HP. A benção é consumida ao impedir a morte e não acumula.',energy_cost=35,target='ally',effects='[{"kind":"prevent-defeat"}]',icon_path='/media/abilities/divine-boon.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','divine-boon',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
