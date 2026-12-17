-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('female-special','Proteção coletiva','Aplica Guarda a todos os aliados vivos: reduz 10 de dano por golpe durante os próximos 2 turnos da equipe inimiga. Não acumula redução.',15,'all-allies','[{"kind":"guard","reduction":10,"teamTurns":2}]','/media/abilities/female-special.jpg')
          ON CONFLICT (id) DO UPDATE SET name='Proteção coletiva',description='Aplica Guarda a todos os aliados vivos: reduz 10 de dano por golpe durante os próximos 2 turnos da equipe inimiga. Não acumula redução.',energy_cost=15,target='all-allies',effects='[{"kind":"guard","reduction":10,"teamTurns":2}]',icon_path='/media/abilities/female-special.jpg';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','female-special',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
