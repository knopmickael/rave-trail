-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('deep-concentration','Concentração profunda','Remove todos os debuffs de um aliado ou de si mesmo, incluindo sangramento, queimadura, congelamento, bloqueios e maldições.',25,'ally','[{"kind":"cleanse-debuffs"}]','/media/abilities/deep-concentration.png')
          ON CONFLICT (id) DO UPDATE SET name='Concentração profunda',description='Remove todos os debuffs de um aliado ou de si mesmo, incluindo sangramento, queimadura, congelamento, bloqueios e maldições.',energy_cost=25,target='ally',effects='[{"kind":"cleanse-debuffs"}]',icon_path='/media/abilities/deep-concentration.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','deep-concentration',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
