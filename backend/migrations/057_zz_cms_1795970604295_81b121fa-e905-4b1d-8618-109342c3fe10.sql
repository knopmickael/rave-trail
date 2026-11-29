-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('deep-concentration','Concentração profunda','O usuário fica sem poder usar habilidades nos próximos 2 turnos de sua equipe. Ao voltar a agir, se estiver vivo, completa a energia da equipe até 100.',35,'self','[{"kind":"concentration","teamTurns":2}]','/media/abilities/deep-concentration.png')
          ON CONFLICT (id) DO UPDATE SET name='Concentração profunda',description='O usuário fica sem poder usar habilidades nos próximos 2 turnos de sua equipe. Ao voltar a agir, se estiver vivo, completa a energia da equipe até 100.',energy_cost=35,target='self',effects='[{"kind":"concentration","teamTurns":2}]',icon_path='/media/abilities/deep-concentration.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','deep-concentration',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
