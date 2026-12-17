-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO narrative_characters (id,name) VALUES ('guardian-healer-male','Paladino de Pontes') ON CONFLICT DO NOTHING;

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('narrative','guardian-healer-male',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();

INSERT INTO units (id,character_id,name,version,description,max_hp,portrait_path,illustration_path,unlock_condition,unlock_rule,enabled,roster_order)
      VALUES ('guardian-healer-male-base','guardian-healer-male','Paladino de Pontes','Guardião da passagem','Integrante da equipe do guardião. Alterna defesa e recuperação de vida para sustentar os aliados na batalha pela passagem.',100,'/media/characters/curandeiro-de-pontes-face.png','/media/characters/curandeiro-de-pontes-body.png','{"kind":"battle-wins","description":"Vença 5 partidas no modo Batalha rápida. Derrote Curandeiro de Pontes na Batalha rápida 3 vezes. Derrote Curandeiro de Pontes na Batalha rápida 1 vez utilizando Saqueadores da estrada."}','{"unitId":"guardian-healer-male-base","description":"Vença 5 partidas no modo Batalha rápida. Derrote Curandeiro de Pontes na Batalha rápida 3 vezes. Derrote Curandeiro de Pontes na Batalha rápida 1 vez utilizando Saqueadores da estrada.","requirements":[{"kind":"battle-wins","mode":"quick","target":5,"description":"Vença 5 partidas no modo Batalha rápida."},{"kind":"battle-wins","mode":"quick","target":3,"description":"Derrote Curandeiro de Pontes na Batalha rápida 3 vezes.","opponentUnitIds":["guardian-healer-male-base"]},{"kind":"battle-wins","mode":"quick","target":1,"description":"Derrote Curandeiro de Pontes na Batalha rápida 1 vez utilizando Saqueadores da estrada.","opponentUnitIds":["guardian-healer-male-base"],"requiredPlayerUnitIds":["road-raider-1-base","road-raider-2-base","road-raider-3-base","saqueador-da-estrada-iii","saqueador-da-estrada-iv","saqueadora-da-estrada-ii"]}],"availableAfterEncounterId":"path-1-encounter-3"}',TRUE,(SELECT COALESCE(MAX(roster_order),-1)+1 FROM units)) ON CONFLICT (id) DO UPDATE SET character_id='guardian-healer-male',name='Paladino de Pontes',version='Guardião da passagem',description='Integrante da equipe do guardião. Alterna defesa e recuperação de vida para sustentar os aliados na batalha pela passagem.',max_hp=100,portrait_path='/media/characters/curandeiro-de-pontes-face.png',illustration_path='/media/characters/curandeiro-de-pontes-body.png',unlock_condition='{"kind":"battle-wins","description":"Vença 5 partidas no modo Batalha rápida. Derrote Curandeiro de Pontes na Batalha rápida 3 vezes. Derrote Curandeiro de Pontes na Batalha rápida 1 vez utilizando Saqueadores da estrada."}',unlock_rule='{"unitId":"guardian-healer-male-base","description":"Vença 5 partidas no modo Batalha rápida. Derrote Curandeiro de Pontes na Batalha rápida 3 vezes. Derrote Curandeiro de Pontes na Batalha rápida 1 vez utilizando Saqueadores da estrada.","requirements":[{"kind":"battle-wins","mode":"quick","target":5,"description":"Vença 5 partidas no modo Batalha rápida."},{"kind":"battle-wins","mode":"quick","target":3,"description":"Derrote Curandeiro de Pontes na Batalha rápida 3 vezes.","opponentUnitIds":["guardian-healer-male-base"]},{"kind":"battle-wins","mode":"quick","target":1,"description":"Derrote Curandeiro de Pontes na Batalha rápida 1 vez utilizando Saqueadores da estrada.","opponentUnitIds":["guardian-healer-male-base"],"requiredPlayerUnitIds":["road-raider-1-base","road-raider-2-base","road-raider-3-base","saqueador-da-estrada-iii","saqueador-da-estrada-iv","saqueadora-da-estrada-ii"]}],"availableAfterEncounterId":"path-1-encounter-3"}',enabled=TRUE;

DELETE FROM unit_abilities WHERE unit_id='guardian-healer-male-base';

INSERT INTO unit_abilities VALUES ('guardian-healer-male-base',0,'simple-strike');

INSERT INTO unit_abilities VALUES ('guardian-healer-male-base',1,'female-special');

INSERT INTO unit_abilities VALUES ('guardian-healer-male-base',2,'retain-energy');

INSERT INTO unit_abilities VALUES ('guardian-healer-male-base',3,'deep-concentration');

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('characters','guardian-healer-male-base',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
