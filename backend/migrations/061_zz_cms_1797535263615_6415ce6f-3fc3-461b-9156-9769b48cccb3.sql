-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('internal-strength','Força interna','Aumenta em 10 o dano das habilidades usadas por um aliado ou por si mesmo nos próximos 2 turnos da equipe (não funciona no turno atual). Não acumula bônus.',10,'ally','[{"kind":"damage-boost","amount":15,"teamTurns":2}]','/media/abilities/internal-strength.png')
          ON CONFLICT (id) DO UPDATE SET name='Força interna',description='Aumenta em 10 o dano das habilidades usadas por um aliado ou por si mesmo nos próximos 2 turnos da equipe (não funciona no turno atual). Não acumula bônus.',energy_cost=10,target='ally',effects='[{"kind":"damage-boost","amount":15,"teamTurns":2}]',icon_path='/media/abilities/internal-strength.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','internal-strength',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
