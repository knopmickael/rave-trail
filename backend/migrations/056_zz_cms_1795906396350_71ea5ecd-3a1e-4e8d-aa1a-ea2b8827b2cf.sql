-- Gerada automaticamente pelo CMS local. Não editar após publicação.
-- A transação e o controle de aplicação são responsabilidade do migrador.

INSERT INTO abilities (id,name,description,energy_cost,target,effects,icon_path) VALUES ('dark-vortex','Vórtex negro','Golpeia todos os inimigos causando 15 de dano e impedindo que realizem qualquer ataque durante 1 turno. Demais habilidades ainda poderão ser utilizadas.',35,'all-enemies','[{"kind":"damage","amount":20},{"kind":"attack-block","teamTurns":1}]','/media/abilities/dark-vortex.png')
          ON CONFLICT (id) DO UPDATE SET name='Vórtex negro',description='Golpeia todos os inimigos causando 15 de dano e impedindo que realizem qualquer ataque durante 1 turno. Demais habilidades ainda poderão ser utilizadas.',energy_cost=35,target='all-enemies',effects='[{"kind":"damage","amount":20},{"kind":"attack-block","teamTurns":1}]',icon_path='/media/abilities/dark-vortex.png';

INSERT INTO cms_content_overrides (entity, id, deleted) VALUES ('abilities','dark-vortex',FALSE)
      ON CONFLICT (entity,id) DO UPDATE SET deleted = EXCLUDED.deleted, updated_at = clock_timestamp();
