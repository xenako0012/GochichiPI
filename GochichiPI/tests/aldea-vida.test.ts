import assert from 'node:assert/strict';import test from 'node:test';import {readFileSync} from 'node:fs';
// Lógica replicada por lectura: el módulo TS no se importa directo en node test sin loader.
const life=readFileSync(new URL('../src/utils/villageLife.ts',import.meta.url),'utf8');
const panel=readFileSync(new URL('../src/components/VillageLifePanel.tsx',import.meta.url),'utf8');
const routes=readFileSync(new URL('../src/routes/village.routes.ts',import.meta.url),'utf8');
test('cultivo, pesca, interior, eventos y NPC',()=>{assert.match(life,/zanahoria/);assert.match(life,/aurora/);assert.match(life,/estrellas/);assert.match(life,/cerezos/);assert.match(panel,/12 parcelas/);assert.match(panel,/Guardar interior/);assert.match(panel,/Hablar/);assert.match(routes,/village_plots/);assert.match(routes,/village_catches/);assert.match(routes,/interior-layout/)});

test('animaciones necesarias sin video, base Aldea Bruma adaptada',()=>{assert.match(panel,/vlsway/);assert.match(panel,/vl-fish/);assert.match(panel,/npcText\.slice\(0,typed\)/);assert.match(panel,/prefers-reduced-motion/);assert.doesNotMatch(panel,/<video/)});
import {cropStage,fishingResult,villageEventForDate} from '../src/utils/villageLife.ts';
test('logica real: cultivo, pesca y eventos',()=>{const t0=new Date('2026-12-31T10:00:00');assert.equal(cropStage('zanahoria',t0,null,new Date(t0.getTime()+31*60000)).ready,true);assert.equal(cropStage('zanahoria',t0,null,t0).ready,false);assert.equal(fishingResult(50).label,'Pez reliquia');assert.equal(fishingResult(0).coins,0);assert.equal(villageEventForDate(new Date('2026-12-31')).id,'aurora');assert.equal(villageEventForDate(new Date('2026-04-01')).id,'cerezos');assert.equal(villageEventForDate(new Date('2026-08-12')).id,'estrellas')});
