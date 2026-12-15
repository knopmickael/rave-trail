-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('seismic-explosion','Explosão sísmica','Causa 30 de dano a cada inimigo vivo.',40,'all-enemies','[{"kind":"damage","amount":30}]','/media/abilities/seismic-explosion.png')
          ON CONFLICT (id) DO UPDATE SET name='Explosão sísmica',description='Causa 30 de dano a cada inimigo vivo.',energy_cost=40,target='all-enemies',effects='[{"kind":"damage","amount":30}]',icon_path='/media/abilities/seismic-explosion.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','seismic-explosion',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
