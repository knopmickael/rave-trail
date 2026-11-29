-- Novas habilidades. A aplicação fornece os efeitos, relógios e descoberta por conta.
INSERT INTO abilities(id,name,description,energy_cost,target,effects,icon_path) VALUES
('fenix-curse','Maldição da Fenix',
 'Amaldiçoa um inimigo: se o invocador não for eliminado até o fim dos próximos 5 turnos da equipe amaldiçoada, o alvo é eliminado instantaneamente, ignorando HP, escudos e proteções. Eliminar o invocador cancela a maldição.',
 50,'enemy','[{"kind":"death-curse","teamTurns":5}]'::jsonb,'/media/abilities/fenix-curse.png'),
('bazooka-impact','Impacto Bazooka',
 'Causa 25 de dano a cada inimigo vivo e remove 10 de energia da equipe adversária por alvo que perder HP com o ataque, incluindo golpes fatais.',
 40,'all-enemies','[{"kind":"damage","amount":25,"energyDrain":10}]'::jsonb,'/media/abilities/bazooka-impact.png')
ON CONFLICT(id) DO NOTHING;

-- Atualizar somente descrições padrão; custo, efeitos e autoria personalizada ficam preservados.
WITH descriptions(id,previous,next) AS (VALUES
 ('guard','Protege o próprio jogador reduzindo 10 de dano de cada golpe por dois turnos da própria equipe. Não acumula redução.',
  'Protege o próprio usuário: reduz 10 de dano por golpe durante os próximos 2 turnos da equipe inimiga. Não acumula redução.'),
 ('female-special','Aplica Guarda a todos os aliados vivos: reduz 10 de dano por golpe durante dois turnos da equipe. Não acumula redução.',
  'Aplica Guarda a todos os aliados vivos: reduz 10 de dano por golpe durante os próximos 2 turnos da equipe inimiga. Não acumula redução.'),
 ('divine-protection','Protege todos os aliados vivos: reduz 10 de dano por golpe durante 3 turnos da equipe e cura 10 HP no início de cada um dos próximos 3 turnos da equipe (30 HP por aliado). Não acumula redução nem cura.',
  'Protege todos os aliados vivos: reduz 10 de dano por golpe e cura 10 HP ao encerrar cada um dos próximos 3 turnos da equipe inimiga. A última cura acontece antes da expiração do escudo. Não acumula redução nem cura.'),
 ('wolfs-howl','Causa 25 de dano a um inimigo imediatamente e provoca queimadura, impedindo que ele receba curas e escudos pelos próximos 3 turnos de sua equipe.',
  'Causa 25 de dano a um inimigo, remove Guarda e Invulnerabilidade e provoca queimadura, impedindo curas e novos fortalecimentos pelos próximos 3 turnos da equipe dele.')
)
UPDATE abilities a SET description=d.next FROM descriptions d WHERE a.id=d.id AND a.description=d.previous;

-- Ártemis permanece fora do catálogo jogável e dos confrontos, sem revogar aquisições.
UPDATE units SET enabled=false WHERE id='maga-artemis';
WITH removed AS (DELETE FROM encounter_enemies WHERE unit_id='maga-artemis' RETURNING encounter_id)
INSERT INTO cms_content_overrides(entity,id,deleted)
  SELECT DISTINCT 'encounters',encounter_id,false FROM removed
  ON CONFLICT(entity,id) DO UPDATE SET deleted=false,updated_at=clock_timestamp();
WITH removed AS (UPDATE player_team_slots SET unit_id=NULL WHERE unit_id='maga-artemis' RETURNING user_id)
UPDATE player_progress SET revision=revision+1,updated_at=now() WHERE user_id IN(SELECT user_id FROM removed);
