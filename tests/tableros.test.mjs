// Pruebas de los tableros adicionales: tablas de dependencias, configuración y selector.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import { leerTablasDependencias } from '../scripts/lib/tablas.mjs';
import { construirModelo, normalizarConfig, validarConfig, serializarTableros } from '../scripts/lib/modelo.mjs';
import { comprobarSoloLectura } from '../scripts/lib/solo-lectura.mjs';

const TABLA = `# Sprint

| # | Issue | Quién | Depende de | Nota |
|:-:|---|---|---|---|
| 1 | #10 diseño | Ana | — | Cita al #99 |
| 2 | #11 datos · #12 vista | Beto | #5 ✅ (el #6 ya existe) | |
| 3 | #13 informes | Ana | 2 | |
| 4 | #14 panel | Ana | #10, #11 y #5 ✅ | |
| 5 | #15 entrega | Ana | todo lo anterior | |

| # | Mejora | Depende de |
|---|---|---|
| 1 | #20 otra | #21 |
`;

test('tabla de dependencias: listas, filas, comentarios y «todo lo anterior»', () => {
  const { dependencias, noReconocidas } = leerTablasDependencias(TABLA.replace(/\n/g, '\r\n'));
  assert.deepEqual(Object.fromEntries(dependencias), {
    10: [], 11: [5], 12: [5], 13: [11, 12], 14: [10, 11, 5], 15: [10, 11, 12, 13, 14],
  });
  assert.deepEqual(noReconocidas, []);
});

test('tabla de dependencias: lo que no se entiende se devuelve para avisar', () => {
  const r = leerTablasDependencias('| Issue | Depende de |\n|---|---|\n| #1 | el informe, #2 |\n| #3 | 9 |\n');
  assert.deepEqual(Object.fromEntries(r.dependencias), { 1: [2], 3: [] });
  assert.deepEqual(r.noReconocidas, ['el informe', '9']);
  assert.equal(leerTablasDependencias('sin tablas').dependencias.size, 0);
});

test('unidad de estimación y campos propios del tablero pasan a la fuente', () => {
  const config = normalizarConfig({ dueno: 'd', proyecto: 1, id: 'otro', campos: { Status: 'estado', Hito: 'hito' }, unidadEstimacion: 'horas' });
  const m = construirModelo({
    itemList: { items: [{ id: 'x', status: 'Todo', hito: 'M1', content: { type: 'Issue', number: 1, title: 't', url: 'u', repository: 'd/r', body: '' } }] },
    fieldList: { fields: [{ name: 'Status', options: [{ name: 'Todo' }] }, { name: 'Hito', options: [{ name: 'M1' }] }] },
    config, hoy: '2026-01-01', generado: '2026-01-01T00:00:00Z',
  });
  assert.equal(m.fuente.unidadEstimacion, 'horas');
  assert.deepEqual(m.fuente.camposExtra, [{ clave: 'hito', nombre: 'Hito' }]);
  assert.equal(m.tarjetas[0].hito, 'M1');
});

test('validarConfig rechaza un id que no sirve como nombre de archivo y otras unidades', () => {
  for (const id of ['../x', 'A', 'a b', 'a/b', '-a', 5]) assert.equal(validarConfig(normalizarConfig({ id })).length, 1, String(id));
  for (const id of ['', 'mi-tablero-2']) assert.deepEqual(validarConfig(normalizarConfig({ id })), []);
  assert.equal(validarConfig(normalizarConfig({ unidadEstimacion: 'semanas' })).length, 1);
});

test('gh repo view: solo lectura', () => {
  comprobarSoloLectura(['repo', 'view', 'd/r', '--json', 'isPrivate']);
  for (const args of [['repo', 'edit', 'd/r'], ['repo', 'view', 'd/r', '--web'], ['repo', 'delete', 'd/r']]) assert.throws(() => comprobarSoloLectura(args));
});

/** Ejecuta web/cargar.js con un DOM mínimo y devuelve los scripts que carga. */
function cargar({ tableros, search = '', guardado = null }) {
  const nodo = () => ({ hidden: true, hijos: [], appendChild(h) { this.hijos.push(h); }, addEventListener() {} });
  const selector = nodo();
  const body = nodo();
  const window = {};
  if (tableros) vm.runInNewContext(serializarTableros(tableros), { window });
  vm.runInNewContext(readFileSync(new URL('../web/cargar.js', import.meta.url), 'utf8'), {
    window, URLSearchParams, location: { search }, localStorage: { getItem: () => guardado },
    document: { getElementById: () => selector, createElement: nodo, body },
  });
  return { scripts: body.hijos.map((s) => s.src), selector: !selector.hidden };
}

test('cargar.js: tablero de la URL, el recordado o el primero; nunca una ruta ajena', () => {
  const tableros = [{ id: '', titulo: 'A' }, { id: 'b', titulo: 'B' }];
  assert.deepEqual(cargar({}), { scripts: ['data.js', 'script.js'], selector: false });
  assert.deepEqual(cargar({ tableros: [tableros[0]] }), { scripts: ['data.js', 'script.js'], selector: false });
  assert.deepEqual(cargar({ tableros }), { scripts: ['data.js', 'script.js'], selector: true });
  assert.deepEqual(cargar({ tableros, guardado: 'b' }).scripts, ['tableros/b.js', 'script.js']);
  assert.deepEqual(cargar({ tableros, search: '?tablero=', guardado: 'b' }).scripts, ['data.js', 'script.js']);
  assert.deepEqual(cargar({ tableros, search: '?tablero=../../x' }).scripts, ['data.js', 'script.js']);
  assert.deepEqual(cargar({ tableros: [{ id: '../x', titulo: 'X' }] }).scripts, ['data.js', 'script.js']);
});
