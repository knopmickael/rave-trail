-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO narrative_characters (id,name) VALUES ('guerreiros-habilidosos-c','Passago de Espinea') ON CONFLICT DO NOTHING;

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('narrative','guerreiros-habilidosos-c',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();

INSERT INTO units (id,character_id,name,version,description,max_hp,portrait_path,illustration_path,unlock_condition,unlock_rule,enabled,roster_order)
      VALUES ('guerreiros-habilidosos-c','guerreiros-habilidosos-c','Passago de Espinea','Após a passagem','Integrante do trio de guerreiros habilidosos encontrado após o confronto com Drak de Pontes.',100,'/media/characters/passago-de-espinea-face.png','/media/characters/passago-de-espinea-body.png','{"kind":"battle-wins","description":"Vença 10 partidas no modo Batalha rápida. Derrote Passago de Espinea na Batalha rápida 5 vezes. Derrote Passago de Espinea na Batalha rápida 3 vezes utilizando personagens de Pontes."}','{"unitId":"guerreiros-habilidosos-c","description":"Vença 10 partidas no modo Batalha rápida. Derrote Passago de Espinea na Batalha rápida 5 vezes. Derrote Passago de Espinea na Batalha rápida 3 vezes utilizando personagens de Pontes.","requirements":[{"kind":"battle-wins","mode":"quick","target":10,"description":"Vença 10 partidas no modo Batalha rápida."},{"kind":"battle-wins","mode":"quick","target":5,"description":"Derrote Passago de Espinea na Batalha rápida 5 vezes.","opponentUnitIds":["guerreiros-habilidosos-c"]},{"kind":"battle-wins","mode":"quick","target":3,"description":"Derrote Passago de Espinea na Batalha rápida 3 vezes utilizando personagens de Pontes.","opponentUnitIds":["guerreiros-habilidosos-c"],"requiredPlayerUnitIds":["guardian-healer-male-base","guardian-healer-female-base","passage-guardian-base"]}],"availableAfterEncounterId":"path-1-encounter-5"}',TRUE,(SELECT COALESCE(MAX(roster_order),-1)+1 FROM units)) ON CONFLICT (id) DO UPDATE SET character_id='guerreiros-habilidosos-c',name='Passago de Espinea',version='Após a passagem',description='Integrante do trio de guerreiros habilidosos encontrado após o confronto com Drak de Pontes.',max_hp=100,portrait_path='/media/characters/passago-de-espinea-face.png',illustration_path='/media/characters/passago-de-espinea-body.png',unlock_condition='{"kind":"battle-wins","description":"Vença 10 partidas no modo Batalha rápida. Derrote Passago de Espinea na Batalha rápida 5 vezes. Derrote Passago de Espinea na Batalha rápida 3 vezes utilizando personagens de Pontes."}',unlock_rule='{"unitId":"guerreiros-habilidosos-c","description":"Vença 10 partidas no modo Batalha rápida. Derrote Passago de Espinea na Batalha rápida 5 vezes. Derrote Passago de Espinea na Batalha rápida 3 vezes utilizando personagens de Pontes.","requirements":[{"kind":"battle-wins","mode":"quick","target":10,"description":"Vença 10 partidas no modo Batalha rápida."},{"kind":"battle-wins","mode":"quick","target":5,"description":"Derrote Passago de Espinea na Batalha rápida 5 vezes.","opponentUnitIds":["guerreiros-habilidosos-c"]},{"kind":"battle-wins","mode":"quick","target":3,"description":"Derrote Passago de Espinea na Batalha rápida 3 vezes utilizando personagens de Pontes.","opponentUnitIds":["guerreiros-habilidosos-c"],"requiredPlayerUnitIds":["guardian-healer-male-base","guardian-healer-female-base","passage-guardian-base"]}],"availableAfterEncounterId":"path-1-encounter-5"}',enabled=TRUE;

DELETE FROM unit_abilities WHERE unit_id='guerreiros-habilidosos-c';

INSERT INTO unit_abilities VALUES ('guerreiros-habilidosos-c',0,'simple-strike-ii');

INSERT INTO unit_abilities VALUES ('guerreiros-habilidosos-c',1,'fast-move');

INSERT INTO unit_abilities VALUES ('guerreiros-habilidosos-c',2,'retain-energy');

INSERT INTO unit_abilities VALUES ('guerreiros-habilidosos-c',3,'wolfs-howl');

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('characters','guerreiros-habilidosos-c',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
