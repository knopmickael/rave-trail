-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('interal-strength-ii','Força interna II','Aumenta em 20 o dano das habilidades usadas por um aliado ou por si mesmo nos próximos 3 turnos da equipe (não funciona no turno atual). Não acumula bônus.',35,'ally','[{"kind":"damage-boost","amount":25,"teamTurns":3}]','/media/abilities/internal-strength-ii.png')
          ON CONFLICT (id) DO UPDATE SET name='Força interna II',description='Aumenta em 20 o dano das habilidades usadas por um aliado ou por si mesmo nos próximos 3 turnos da equipe (não funciona no turno atual). Não acumula bônus.',energy_cost=35,target='ally',effects='[{"kind":"damage-boost","amount":25,"teamTurns":3}]',icon_path='/media/abilities/internal-strength-ii.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','interal-strength-ii',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
