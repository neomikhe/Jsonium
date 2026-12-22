import { describe, expect, it } from 'vitest';
import { escapeText, unescapeText } from './escape';

const DOCUMENT = '{\n  "ruta": "C:\\\\datos",\n  "emoji": "ñ 🙂"\n}';

describe('escape', () => {
  it('convierte el texto en una cadena JSON', () => {
    expect(escapeText('{"a":1}')).toBe('"{\\"a\\":1}"');
  });

  it('va y vuelve sin perder nada', () => {
    expect(unescapeText(escapeText(DOCUMENT))).toBe(DOCUMENT);
  });
});

describe('unescape', () => {
  it('acepta el contenido escapado sin las comillas exteriores', () => {
    expect(unescapeText('  {\\"a\\":\\"x\\"}  ')).toBe('{"a":"x"}');
  });

  it('deshace un solo nivel de escapado', () => {
    expect(unescapeText(escapeText(escapeText('{}')))).toBe(escapeText('{}'));
  });

  it('rechaza lo que no esta escapado', () => {
    expect(() => unescapeText('{"a":1}')).toThrow('unescape-invalid');
    expect(() => unescapeText('"sin cerrar')).toThrow('unescape-invalid');
  });
});
