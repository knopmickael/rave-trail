-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO narrative_characters (id,name) VALUES ('passage-guardian','Drak de Pontes') ON CONFLICT DO NOTHING;

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('narrative','passage-guardian',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();

INSERT INTO units (id,character_id,name,version,description,max_hp,portrait_path,illustration_path,unlock_condition,unlock_rule,enabled,roster_order)
      VALUES ('passage-guardian-base','passage-guardian','Drak de Pontes','Guardião','Um combatente experiente que controla a passagem. Combina golpes fortes e uma técnica capaz de conceder turnos adicionais à própria equipe.',100,'/media/characters/drak-de-pontes-face.png','/media/characters/drak-de-pontes-body.png','{"kind":"battle-wins","description":"Vença 10 partidas no modo Batalha rápida. Derrote Drak de Pontes na Batalha rápida 5 vezes. Derrote Drak de Pontes na Batalha rápida 3 vezes utilizando Saqueadores da estrada."}','{"unitId":"passage-guardian-base","description":"Vença 10 partidas no modo Batalha rápida. Derrote Drak de Pontes na Batalha rápida 5 vezes. Derrote Drak de Pontes na Batalha rápida 3 vezes utilizando Saqueadores da estrada.","requirements":[{"kind":"battle-wins","mode":"quick","target":10,"description":"Vença 10 partidas no modo Batalha rápida."},{"kind":"battle-wins","mode":"quick","target":5,"description":"Derrote Drak de Pontes na Batalha rápida 5 vezes.","opponentUnitIds":["passage-guardian-base"]},{"kind":"battle-wins","mode":"quick","target":3,"description":"Derrote Drak de Pontes na Batalha rápida 3 vezes utilizando Saqueadores da estrada.","opponentUnitIds":["passage-guardian-base"],"requiredPlayerUnitIds":["road-raider-1-base","road-raider-2-base","road-raider-3-base","saqueador-da-estrada-iii","saqueador-da-estrada-iv","saqueadora-da-estrada-ii"]}],"availableAfterEncounterId":"path-1-encounter-3"}',TRUE,(SELECT COALESCE(MAX(roster_order),-1)+1 FROM units)) ON CONFLICT (id) DO UPDATE SET character_id='passage-guardian',name='Drak de Pontes',version='Guardião',description='Um combatente experiente que controla a passagem. Combina golpes fortes e uma técnica capaz de conceder turnos adicionais à própria equipe.',max_hp=100,portrait_path='/media/characters/drak-de-pontes-face.png',illustration_path='/media/characters/drak-de-pontes-body.png',unlock_condition='{"kind":"battle-wins","description":"Vença 10 partidas no modo Batalha rápida. Derrote Drak de Pontes na Batalha rápida 5 vezes. Derrote Drak de Pontes na Batalha rápida 3 vezes utilizando Saqueadores da estrada."}',unlock_rule='{"unitId":"passage-guardian-base","description":"Vença 10 partidas no modo Batalha rápida. Derrote Drak de Pontes na Batalha rápida 5 vezes. Derrote Drak de Pontes na Batalha rápida 3 vezes utilizando Saqueadores da estrada.","requirements":[{"kind":"battle-wins","mode":"quick","target":10,"description":"Vença 10 partidas no modo Batalha rápida."},{"kind":"battle-wins","mode":"quick","target":5,"description":"Derrote Drak de Pontes na Batalha rápida 5 vezes.","opponentUnitIds":["passage-guardian-base"]},{"kind":"battle-wins","mode":"quick","target":3,"description":"Derrote Drak de Pontes na Batalha rápida 3 vezes utilizando Saqueadores da estrada.","opponentUnitIds":["passage-guardian-base"],"requiredPlayerUnitIds":["road-raider-1-base","road-raider-2-base","road-raider-3-base","saqueador-da-estrada-iii","saqueador-da-estrada-iv","saqueadora-da-estrada-ii"]}],"availableAfterEncounterId":"path-1-encounter-3"}',enabled=TRUE;

DELETE FROM unit_abilities WHERE unit_id='passage-guardian-base';

INSERT INTO unit_abilities VALUES ('passage-guardian-base',0,'simple-strike-ii');

INSERT INTO unit_abilities VALUES ('passage-guardian-base',1,'guard');

INSERT INTO unit_abilities VALUES ('passage-guardian-base',2,'retain-energy-plus');

INSERT INTO unit_abilities VALUES ('passage-guardian-base',3,'extra-turn');

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('characters','passage-guardian-base',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
