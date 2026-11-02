import assert from 'node:assert/strict';
import { buildRegions, simplifySmallRegions } from '../js/features/regions.js';
import { buildPalette, assignPalette } from '../js/features/palette.js';
import { hitTest, drawGame } from '../js/features/gameRenderer.js';

const colors = new Uint16Array([0, 1, 0, 0, 1, 0]);
const regions = buildRegions(colors, 3, 2);
assert.equal(regions.fields.length, 3);
assert.notEqual(regions.fieldIds[0], regions.fieldIds[2], 'Disconnected identical colors must be separate fields');
assert.equal(regions.fieldIds[0], regions.fieldIds[3]);
assert.equal(buildRegions(new Uint16Array([0, 1, 1, 0]), 2, 2).fields.length, 4, 'Diagonal cells do not join');
assert.deepEqual([...simplifySmallRegions(new Uint16Array([0, 0, 1, 0, 0, 0]), 3, 2)], [0, 0, 0, 0, 0, 0]);
for (const field of regions.fields) assert.ok(field.cells.includes(field.labelCell));

const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255, 255, 0, 0, 255]);
const palette = buildPalette(data, 12);
assert.equal(palette.length, 2);
const assigned = assignPalette(data, palette);
assert.equal(assigned[0], assigned[2]);
assert.notEqual(assigned[0], assigned[1]);
assert.deepEqual(buildPalette(new Uint8ClampedArray([0, 0, 0, 0]), 12), [[255, 255, 255]]);

const template = { width: 3, height: 2, palette: [[255, 0, 0], [0, 0, 255]], ...regions };
const view = { zoom: 1, x: 0, y: 0 };
assert.equal(hitTest(template, { x: 100, y: 300 }, view).id, 0);
assert.equal(hitTest(template, { x: 900, y: 300 }, view).id, 2);
assert.equal(hitTest(template, { x: 100, y: 20 }, view), null);
assert.equal(hitTest(template, { x: 100, y: 300 }, { zoom: 2, x: 412, y: 212 }).id, 0);
const operations = [];
const ctx = new Proxy({}, { get: (_, name) => (...args) => operations.push([name, ...args]) });
drawGame(ctx, template, new Set([0]), 0, false, view);
assert.ok(operations.findIndex(([name]) => name === 'stroke') > operations.map(([name]) => name).lastIndexOf('fillRect'), 'Contours must remain above colored fields');
assert.equal(operations.filter(([name]) => name === 'fillText').length, 2, 'Only unfilled fields have numbers');
console.log('Spielkern: Palette, getrennte Felder, Treffererkennung und Zeichenreihenfolge OK');
