-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO narrative_characters (id,name) VALUES ('rival-female','Monnica de Grimória II') ON CONFLICT DO NOTHING;

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('narrative','rival-female',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();

INSERT INTO units (id,character_id,name,version,description,max_hp,portrait_path,illustration_path,unlock_condition,unlock_rule,enabled,roster_order)
      VALUES ('monnica-de-grimoria-ii','rival-female','Monnica de Grimória II','Versão II','Monnica retorna ao lado dos Grimorianos. Suas técnicas de cura individual e coletiva sustentam o trio na fronteira das trevas.',100,'/media/characters/monnica-ii-face.png','/media/characters/monnica-ii.png','{"kind":"battle-wins","description":"Vença 15 partidas no modo Batalha rápida. Derrote Monnica de Grimória II na Batalha rápida 10 vezes. Vença 5 partidas no modo Batalha rápida utilizando Monnica de Grimória."}','{"unitId":"monnica-de-grimoria-ii","description":"Vença 15 partidas no modo Batalha rápida. Derrote Monnica de Grimória II na Batalha rápida 10 vezes. Vença 5 partidas no modo Batalha rápida utilizando Monnica de Grimória.","requirements":[{"kind":"battle-wins","mode":"quick","target":15,"description":"Vença 15 partidas no modo Batalha rápida."},{"kind":"battle-wins","mode":"quick","target":10,"description":"Derrote Monnica de Grimória II na Batalha rápida 10 vezes.","opponentUnitIds":["monnica-de-grimoria-ii"]},{"kind":"battle-wins","mode":"quick","target":5,"description":"Vença 5 partidas no modo Batalha rápida utilizando Monnica de Grimória.","requiredPlayerUnitIds":["rival-female-base"]}],"availableAfterEncounterId":"path-1-encounter-6"}',TRUE,(SELECT COALESCE(MAX(roster_order),-1)+1 FROM units)) ON CONFLICT (id) DO UPDATE SET character_id='rival-female',name='Monnica de Grimória II',version='Versão II',description='Monnica retorna ao lado dos Grimorianos. Suas técnicas de cura individual e coletiva sustentam o trio na fronteira das trevas.',max_hp=100,portrait_path='/media/characters/monnica-ii-face.png',illustration_path='/media/characters/monnica-ii.png',unlock_condition='{"kind":"battle-wins","description":"Vença 15 partidas no modo Batalha rápida. Derrote Monnica de Grimória II na Batalha rápida 10 vezes. Vença 5 partidas no modo Batalha rápida utilizando Monnica de Grimória."}',unlock_rule='{"unitId":"monnica-de-grimoria-ii","description":"Vença 15 partidas no modo Batalha rápida. Derrote Monnica de Grimória II na Batalha rápida 10 vezes. Vença 5 partidas no modo Batalha rápida utilizando Monnica de Grimória.","requirements":[{"kind":"battle-wins","mode":"quick","target":15,"description":"Vença 15 partidas no modo Batalha rápida."},{"kind":"battle-wins","mode":"quick","target":10,"description":"Derrote Monnica de Grimória II na Batalha rápida 10 vezes.","opponentUnitIds":["monnica-de-grimoria-ii"]},{"kind":"battle-wins","mode":"quick","target":5,"description":"Vença 5 partidas no modo Batalha rápida utilizando Monnica de Grimória.","requiredPlayerUnitIds":["rival-female-base"]}],"availableAfterEncounterId":"path-1-encounter-6"}',enabled=TRUE;

DELETE FROM unit_abilities WHERE unit_id='monnica-de-grimoria-ii';

INSERT INTO unit_abilities VALUES ('monnica-de-grimoria-ii',0,'damage-reflection');

INSERT INTO unit_abilities VALUES ('monnica-de-grimoria-ii',1,'guard');

INSERT INTO unit_abilities VALUES ('monnica-de-grimoria-ii',2,'retain-energy-plus');

INSERT INTO unit_abilities VALUES ('monnica-de-grimoria-ii',3,'heal-plus');

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('characters','monnica-de-grimoria-ii',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
