-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('fast-move','Invulnerabilidade','Permite que o usuário fique invulnerável pelo próximo turno do time inimigo.',30,'self','[{"kind":"invulnerable","teamTurns":1}]','/media/abilities/fast-move.png')
          ON CONFLICT (id) DO UPDATE SET name='Invulnerabilidade',description='Permite que o usuário fique invulnerável pelo próximo turno do time inimigo.',energy_cost=30,target='self',effects='[{"kind":"invulnerable","teamTurns":1}]',icon_path='/media/abilities/fast-move.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','fast-move',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
