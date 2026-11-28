import { execFileSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';
import { abilities } from '../shared/src/content/abilities.js';
import { units, STARTER_UNIT_IDS } from '../shared/src/content/units.js';
import { encounters } from '../shared/src/content/encounters.js';
import { createBattle, executeTurn, planEnemyTurn } from '../shared/src/core/battle.js';

const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--baseline')) throw new Error('Uso: npm run benchmark:ai -- [--baseline commit-ou-branch]');
const baseline = args[1] ?? 'f8dea37';
if (!/^[\w][\w./~^-]*$/.test(baseline)) throw new Error('Referência Git inválida.');
const root = fileURLToPath(new URL('../', import.meta.url));
const battleUrl = new URL('../shared/src/core/battle.ts', import.meta.url).href;
// Both planners use today's exact combat rules and catalog. Only decisions differ.
const source = execFileSync('git', ['show', `${baseline}:shared/src/core/battle-ai.ts`], { cwd: root, encoding: 'utf8' })
  .replace(/from\s+['"]\.\/battle\.js['"]/g, `from ${JSON.stringify(battleUrl)}`);
const { code } = await transform(source, { loader: 'ts', format: 'esm' });
const previous = (await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)).planEnemyTurn;
const definition = (id) => units.find((unit) => unit.id === id);
const times = [], results = [];
const hp = [[100, 100, 100], [35, 70, 100], [100, 70, 35], [70, 35, 100]];
const enemyHp = [[100, 100, 100], [100, 70, 35], [35, 70, 100], [70, 100, 35]];

for (const encounter of encounters.filter((e) => e.campaignId === 'path-1' && e.position <= 6)) {
  for (let scenario = 0; scenario < 4; scenario++) {
    const initial = executeTurn(createBattle(STARTER_UNIT_IDS.map(definition), encounter.enemyUnitIds.map(definition), Object.values(abilities)), []).state;
    initial.teams.player.energy = initial.teams.enemy.energy = [15, 30, 60, 100][scenario];
    initial.teams.player.units.forEach((unit, i) => { unit.hp = hp[scenario][i]; });
    initial.teams.enemy.units.forEach((unit, i) => { unit.hp = enemyHp[scenario][i]; });
    const result = { encounter: encounter.id, scenario };
    for (const [name, controller] of [['baseline', previous], ['updated', planEnemyTurn]]) {
      let state = structuredClone(initial), combos = 0;
      for (; combos < 30 && state.status === 'active'; combos++) {
        const start = performance.now();
        const actions = (state.activeSide === 'player' ? previous : controller)(state);
        if (name === 'updated' && state.activeSide === 'enemy') times.push(performance.now() - start);
        state = executeTurn(state, actions).state;
      }
      result[name] = { status: state.status, combos, enemyHp: state.teams.enemy.units.map((u) => u.hp), playerHp: state.teams.player.units.map((u) => u.hp) };
    }
    results.push(result);
    console.log(JSON.stringify(result));
  }
}
times.sort((a, b) => a - b);
const percentile = (p) => Math.round(times[Math.min(times.length - 1, Math.floor(times.length * p))] ?? 0);
console.log(JSON.stringify({
  baseline, scenarios: results.length,
  baselineWins: results.filter((r) => r.baseline.status === 'defeat').length,
  updatedWins: results.filter((r) => r.updated.status === 'defeat').length,
  baselineUnfinished: results.filter((r) => r.baseline.status === 'active').length,
  updatedUnfinished: results.filter((r) => r.updated.status === 'active').length,
  gainedWins: results.filter((r) => r.baseline.status !== 'defeat' && r.updated.status === 'defeat').length,
  lostWins: results.filter((r) => r.baseline.status === 'defeat' && r.updated.status !== 'defeat').length,
  decisions: times.length, medianMs: percentile(.5), p95Ms: percentile(.95), maxMs: percentile(1),
}));
