import { describe, expect, it } from 'vitest';
import { fromFormat } from './convert-run';

function aliasBomb(levels: number): string {
  const lines = ['a0: &a0 [x, x, x, x, x, x, x, x, x, x]'];
  for (let level = 1; level < levels; level += 1) {
    const previous = `*a${level - 1}`;
    lines.push(`a${level}: &a${level} [${Array.from({ length: 10 }, () => previous).join(', ')}]`);
  }
  return lines.join('\n');
}

describe('importar YAML', () => {
  it('resuelve los alias razonables', () => {
    const text = 'base: &base { a: 1 }\ncopias: [*base, *base]';
    expect(fromFormat(text, 'yaml')).toEqual({ base: { a: 1 }, copias: [{ a: 1 }, { a: 1 }] });
  });

  it('rechaza los alias que se multiplican sin expandirlos', () => {
    const startedAt = performance.now();
    expect(() => fromFormat(aliasBomb(12), 'yaml')).toThrow('yaml-expansion');
    expect(performance.now() - startedAt).toBeLessThan(1000);
  });

  it('distingue una referencia circular', () => {
    expect(() => fromFormat('a: &a [1, *a]', 'yaml')).toThrow('circular-reference');
  });
});
