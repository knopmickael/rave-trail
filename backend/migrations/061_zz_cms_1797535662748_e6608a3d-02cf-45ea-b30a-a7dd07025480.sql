-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('divine-protection','Proteção divina','Protege todos os aliados vivos: reduz 10 de dano por golpe e cura 10 HP ao encerrar cada um dos próximos 3 turnos da equipe inimiga. A última cura acontece antes da expiração do escudo. Não acumula redução nem cura.',25,'all-allies','[{"kind":"guard","reduction":10,"teamTurns":3,"healPerTurn":10}]','/media/abilities/divine-protection.png')
          ON CONFLICT (id) DO UPDATE SET name='Proteção divina',description='Protege todos os aliados vivos: reduz 10 de dano por golpe e cura 10 HP ao encerrar cada um dos próximos 3 turnos da equipe inimiga. A última cura acontece antes da expiração do escudo. Não acumula redução nem cura.',energy_cost=25,target='all-allies',effects='[{"kind":"guard","reduction":10,"teamTurns":3,"healPerTurn":10}]',icon_path='/media/abilities/divine-protection.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','divine-protection',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
