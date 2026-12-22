import { describe, expect, it } from 'vitest';
import { diff } from './diff';
import { buildDiffRows } from './diff-rows';

const LEFT = { user: { name: 'Ada', tags: ['a', 'b'] }, viejo: 1 };
const RIGHT = { user: { name: 'Eva', tags: ['a'], 'clave rara': true } };

function rowsOf(left: unknown, right: unknown, arrayKey: string | null = null) {
  return buildDiffRows(diff(left, right, { arrayKey, limit: 100 }).changes);
}

describe('buildDiffRows', () => {
  it('abre cada contenedor una sola vez y sangra los cambios', () => {
    const outline = rowsOf(LEFT, RIGHT).map((row) => [row.depth, row.kind, row.label]);
    expect(outline).toEqual([
      [0, 'context', '$'],
      [1, 'context', 'user'],
      [2, 'changed', 'name'],
      [2, 'context', 'tags'],
      [3, 'removed', '[1]'],
      [2, 'added', 'clave rara'],
      [1, 'removed', 'viejo'],
    ]);
  });

  it('conserva la ruta completa y los valores de cada lado', () => {
    const rows = rowsOf(LEFT, RIGHT);
    expect(rows[2]).toMatchObject({ path: '$.user.name', before: '"Ada"', after: '"Eva"' });
    expect(rows[3]).toMatchObject({ path: '$.user.tags', before: null, after: null });
    expect(rows[5]).toMatchObject({ path: '$.user["clave rara"]', before: null, after: 'true' });
  });

  it('etiqueta los elementos emparejados por clave', () => {
    const rows = rowsOf([{ id: 7, v: 1 }], [{ id: 7, v: 2 }], 'id');
    expect(rows.map((row) => row.label)).toEqual(['$', '[id=7]', 'v']);
  });

  it('un cambio en la raiz ocupa una sola fila', () => {
    expect(rowsOf(1, 2)).toEqual([
      { kind: 'changed', path: '$', label: '$', depth: 0, before: '1', after: '2' },
    ]);
  });

  it('una ruta que no se puede descomponer se muestra entera', () => {
    const rows = rowsOf([{ id: 'a]b', v: 1 }], [], 'id');
    expect(rows.map((row) => row.label)).toEqual(['$', '[id=a]b]']);
  });

  it('sin cambios no hay filas', () => {
    expect(rowsOf(LEFT, LEFT)).toEqual([]);
  });
});
