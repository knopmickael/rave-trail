import { expect, it } from 'vitest';
import { units } from '@game/content/units';
import { createInitialProgress } from '@game/contracts';
import { visibleRosterUnits } from './roster-visibility';

it('não mostra inimigos desconhecidos nem libera um capítulo inteiro pelo marcador de campanha', () => {
  const initial = createInitialProgress();
  const visible = visibleRosterUnits(units, initial).map((u) => u.id);
  expect(visible).toEqual(expect.arrayContaining(['protagonist-main-base', 'protagonist-secondary-base', 'protagonist-female-base', 'capitao-da-guarda-kalis-base', 'capitao-da-guarda-ridan-base']));
  expect(visible).toHaveLength(5);
  expect(visibleRosterUnits(units, { ...initial, revealedUnitIds: [] }).some((u) => u.id === 'general-abel')).toBe(false);
});

it('mostra apenas os descobertos e os conquistados, mantendo Ártemis desabilitada', () => {
  const progress = { ...createInitialProgress(), revealedUnitIds: ['road-raider-1-base'],
    unlockedUnitIds: ['protagonist-main-base', 'general-abel', 'maga-artemis'] };
  const visible = visibleRosterUnits(units, progress).map((u) => u.id);
  expect(visible).toContain('road-raider-1-base'); expect(visible).toContain('general-abel');
  expect(visible).not.toContain('rival-a-base'); expect(visible).not.toContain('maga-artemis');
});
