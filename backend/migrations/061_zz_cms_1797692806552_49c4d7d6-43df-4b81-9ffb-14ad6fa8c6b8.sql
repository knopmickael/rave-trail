-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('damage-reflection','Repelir dano','Protege um aliado nos próximos 5 turnos da equipe inimiga: devolve ao agressor 50% do dano direto efetivamente recebido, ignorando Guarda, Proteção coletiva, Proteção divina e Invulnerabilidade do agressor, sem reduzir o dano sofrido. Não reflete sangramento ou outros danos por turno.',30,'ally','[{"kind":"damage-reflection","percent":50,"teamTurns":5}]','/media/abilities/damage-reflection.png')
          ON CONFLICT (id) DO UPDATE SET name='Repelir dano',description='Protege um aliado nos próximos 5 turnos da equipe inimiga: devolve ao agressor 50% do dano direto efetivamente recebido, ignorando Guarda, Proteção coletiva, Proteção divina e Invulnerabilidade do agressor, sem reduzir o dano sofrido. Não reflete sangramento ou outros danos por turno.',energy_cost=30,target='ally',effects='[{"kind":"damage-reflection","percent":50,"teamTurns":5}]',icon_path='/media/abilities/damage-reflection.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','damage-reflection',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
