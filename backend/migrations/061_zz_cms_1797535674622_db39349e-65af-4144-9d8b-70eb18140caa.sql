-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('retaliation','Retaliação','Remove imediatamente todos os escudos dos inimigos vivos, incluindo Guarda, Proteção coletiva, Proteção divina e Invulnerabilidade. Também interrompe a cura vinculada ao escudo removido e impede novos escudos pelos próximos 2 turnos da equipe deles.',20,'all-enemies','[{"kind":"dispel-shields"},{"kind":"shield-block","teamTurns":2}]','/media/abilities/retaliation.png')
          ON CONFLICT (id) DO UPDATE SET name='Retaliação',description='Remove imediatamente todos os escudos dos inimigos vivos, incluindo Guarda, Proteção coletiva, Proteção divina e Invulnerabilidade. Também interrompe a cura vinculada ao escudo removido e impede novos escudos pelos próximos 2 turnos da equipe deles.',energy_cost=20,target='all-enemies',effects='[{"kind":"dispel-shields"},{"kind":"shield-block","teamTurns":2}]',icon_path='/media/abilities/retaliation.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','retaliation',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
