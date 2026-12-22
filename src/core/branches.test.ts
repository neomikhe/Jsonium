import { describe, expect, it } from 'vitest';
import { measureBranches } from './branches';

describe('measureBranches', () => {
  it('ordena las ramas por tamaño y reparte el total', () => {
    const { branches, hiddenCount } = measureBranches({ corta: 1, larga: 'x'.repeat(98) }, 5);

    expect(branches.map((branch) => branch.path)).toEqual(['$.larga', '$.corta']);
    expect(branches[0]).toMatchObject({ kind: 'string', chars: 100 });
    expect(branches[0]?.share).toBeCloseTo(100 / 101);
    expect(hiddenCount).toBe(0);
  });

  it('coincide con la longitud minificada si no hay caracteres escapados', () => {
    const value = { a: [1, 2, { b: null, c: true }], d: {}, e: [], f: 'texto' };
    const { branches } = measureBranches([value, 0], 5);
    const empties = 2;
    expect(branches[0]?.chars).toBe(JSON.stringify(value).length - empties);
  });

  it('desciende mientras haya un unico contenedor', () => {
    const { branches } = measureBranches({ data: { items: [{ id: 1 }, { id: 22 }] } }, 5);
    expect(branches.map((branch) => branch.path)).toEqual(['$.data.items[1]', '$.data.items[0]']);
  });

  it('agrupa por campo los arrays con muchos elementos', () => {
    const rows = Array.from({ length: 100 }, () => ({ id: 1, bio: 'x'.repeat(50) }));
    const { branches } = measureBranches({ rows: [...rows, 'suelto'] }, 8);
    expect(branches.map((branch) => branch.path)).toEqual([
      '$.rows[*].bio',
      '$.rows[*].id',
      '$.rows[*]',
    ]);
    expect(branches[0]).toMatchObject({ kind: 'string', isGroup: true, chars: 100 * 58 });
  });

  it('limita las ramas e indica cuantas quedan fuera', () => {
    const wide = Object.fromEntries(Array.from({ length: 50 }, (_, index) => [`k${index}`, 1]));
    const report = measureBranches(wide, 8);
    expect(report.branches).toHaveLength(8);
    expect(report.hiddenCount).toBe(42);
  });

  it('un escalar o un contenedor vacio no tiene ramas', () => {
    expect(measureBranches(42, 5)).toEqual({ branches: [], hiddenCount: 0 });
    expect(measureBranches({}, 5)).toEqual({ branches: [], hiddenCount: 0 });
  });

  it('soporta 100.000 niveles de anidamiento', () => {
    let deep: unknown = 1;
    for (let level = 0; level < 100000; level += 1) deep = [deep];
    expect(measureBranches([deep, 1], 2).branches[0]?.chars).toBeGreaterThan(100000);
  });
});
