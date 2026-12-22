import { describe, expect, it } from 'vitest';
import { evaluateJq } from './jq-engine';
import { JQ_OUTPUT_MAX_CHARS } from './limits';

const DOC = JSON.stringify({
  users: [
    { id: 1, name: 'Ada', active: true },
    { id: 2, name: 'Grace', active: false },
  ],
});

describe('jq: evaluacion', () => {
  it('filtra y proyecta', async () => {
    const output = await evaluateJq(DOC, '.users[] | select(.active) | .name');
    expect(output).toMatchObject({ text: '"Ada"', error: null, isTruncated: false });
  });

  it('formatea la salida con sangria', async () => {
    const output = await evaluateJq(DOC, '{total: (.users | length)}');
    expect(output.text).toBe('{\n  "total": 2\n}');
  });

  it('acepta un programa que empieza por guion', async () => {
    expect((await evaluateJq('{"a":3}', '-(.a)')).text).toBe('-3');
    expect((await evaluateJq('1', '--version')).error).toContain('version/0 is not defined');
  });
});

describe('jq: errores', () => {
  it('devuelve el error de compilacion que escribe jq', async () => {
    const output = await evaluateJq(DOC, '.users[');
    expect(output.text).toBe('');
    expect(output.error).toContain('syntax error');
  });

  it('conserva los resultados anteriores a un error de ejecucion', async () => {
    const output = await evaluateJq('["1","x"]', '.[] | tonumber');
    expect(output.text).toBe('1');
    expect(output.error).toContain('cannot be parsed as a number');
  });

  it('no puede leer modulos ni archivos', async () => {
    expect((await evaluateJq('1', 'import "a" as a; .')).error).toContain('module not found');
  });
});

describe('jq: limites', () => {
  it('recorta la salida y lo indica', async () => {
    const output = await evaluateJq('1', `[range(400000)] | tojson`);
    expect(output.isTruncated).toBe(true);
    expect(output.text).toHaveLength(JQ_OUTPUT_MAX_CHARS);
  });

  it('trata __proto__ como una clave normal', async () => {
    const output = await evaluateJq('{"__proto__":{"polluted":1}}', '.__proto__.polluted');
    expect(output.text).toBe('1');
    expect(Object.prototype).not.toHaveProperty('polluted');
  });
});
