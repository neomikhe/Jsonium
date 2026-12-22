import { describe, expect, it } from 'vitest';
import { validateSchema } from './validate-schema';

const LIMIT = 50;

function errorsOf(value: unknown, schema: unknown): string[] {
  return validateSchema(value, schema, LIMIT).errors.map((e) => `${e.keyword} ${e.path}`);
}

function isValid(value: unknown, schema: unknown): boolean {
  return validateSchema(value, schema, LIMIT).isValid;
}

describe('validate: type', () => {
  it('acepta el tipo correcto', () => {
    expect(isValid('x', { type: 'string' })).toBe(true);
    expect(isValid(1, { type: 'number' })).toBe(true);
    expect(isValid(null, { type: 'null' })).toBe(true);
    expect(isValid([], { type: 'array' })).toBe(true);
  });

  it('rechaza el tipo incorrecto con su ruta', () => {
    expect(errorsOf({ a: 1 }, { type: 'object', properties: { a: { type: 'string' } } })).toEqual([
      'type $.a',
    ]);
  });

  it('acepta una union de tipos', () => {
    expect(isValid(null, { type: ['string', 'null'] })).toBe(true);
    expect(isValid(1, { type: ['string', 'null'] })).toBe(false);
  });

  it('distingue integer de number', () => {
    expect(isValid(2, { type: 'integer' })).toBe(true);
    expect(isValid(2.5, { type: 'integer' })).toBe(false);
  });
});

describe('validate: objetos', () => {
  it('detecta claves requeridas ausentes', () => {
    expect(errorsOf({ a: 1 }, { required: ['a', 'b', 'c'] })).toEqual(['required $', 'required $']);
  });

  it('acepta null como valor de una clave requerida', () => {
    expect(isValid({ a: null }, { required: ['a'] })).toBe(true);
  });

  it('rechaza claves extra con additionalProperties false', () => {
    const schema = { properties: { a: {} }, additionalProperties: false };
    expect(errorsOf({ a: 1, b: 2 }, schema)).toEqual(['additionalProperties $']);
  });

  it('valida las claves extra contra el esquema de additionalProperties', () => {
    const schema = { properties: {}, additionalProperties: { type: 'string' } };
    expect(errorsOf({ x: 1 }, schema)).toEqual(['type $.x']);
  });

  it('desciende por objetos anidados', () => {
    const schema = {
      properties: { a: { properties: { b: { type: 'string' } } } },
    };
    expect(errorsOf({ a: { b: 1 } }, schema)).toEqual(['type $.a.b']);
  });
});

describe('validate: arrays', () => {
  it('valida cada elemento contra items', () => {
    expect(errorsOf([1, 'x', 3], { items: { type: 'number' } })).toEqual(['type $[1]']);
  });

  it('respeta minItems y maxItems', () => {
    expect(errorsOf([1], { minItems: 2 })).toEqual(['minItems $']);
    expect(errorsOf([1, 2, 3], { maxItems: 2 })).toEqual(['maxItems $']);
  });

  it('detecta elementos repetidos con uniqueItems', () => {
    expect(errorsOf([1, 2, 1], { uniqueItems: true })).toEqual(['uniqueItems $']);
    expect(isValid([{ a: 1 }, { a: 2 }], { uniqueItems: true })).toBe(true);
    expect(isValid([{ a: 1 }, { a: 1 }], { uniqueItems: true })).toBe(false);
  });
});

describe('validate: numeros', () => {
  it('respeta minimum y maximum inclusivos', () => {
    expect(isValid(5, { minimum: 5 })).toBe(true);
    expect(isValid(5, { maximum: 5 })).toBe(true);
    expect(errorsOf(4, { minimum: 5 })).toEqual(['minimum $']);
    expect(errorsOf(6, { maximum: 5 })).toEqual(['maximum $']);
  });

  it('respeta los limites exclusivos', () => {
    expect(isValid(5, { exclusiveMinimum: 5 })).toBe(false);
    expect(isValid(6, { exclusiveMinimum: 5 })).toBe(true);
    expect(isValid(5, { exclusiveMaximum: 5 })).toBe(false);
  });

  it('respeta multipleOf', () => {
    expect(isValid(9, { multipleOf: 3 })).toBe(true);
    expect(errorsOf(10, { multipleOf: 3 })).toEqual(['multipleOf $']);
  });
});

describe('validate: cadenas', () => {
  it('respeta minLength y maxLength', () => {
    expect(errorsOf('ab', { minLength: 3 })).toEqual(['minLength $']);
    expect(errorsOf('abcd', { maxLength: 3 })).toEqual(['maxLength $']);
  });

  it('comprueba pattern', () => {
    expect(isValid('abc123', { pattern: '^[a-z]+[0-9]+$' })).toBe(true);
    expect(errorsOf('ABC', { pattern: '^[a-z]+$' })).toEqual(['pattern $']);
  });

  it('avisa si el patron del esquema no es valido', () => {
    expect(errorsOf('x', { pattern: '[' })).toEqual(['pattern $']);
  });
});

describe('validate: enum, const y combinadores', () => {
  it('comprueba enum por valor estructural', () => {
    expect(isValid('b', { enum: ['a', 'b'] })).toBe(true);
    expect(errorsOf('c', { enum: ['a', 'b'] })).toEqual(['enum $']);
    expect(isValid({ a: 1 }, { enum: [{ a: 1 }] })).toBe(true);
  });

  it('comprueba const', () => {
    expect(isValid(null, { const: null })).toBe(true);
    expect(errorsOf(1, { const: 2 })).toEqual(['const $']);
  });

  it('anyOf pasa si alguna rama cumple', () => {
    const schema = { anyOf: [{ type: 'string' }, { type: 'number' }] };
    expect(isValid('x', schema)).toBe(true);
    expect(errorsOf(true, schema)).toEqual(['anyOf $']);
  });

  it('allOf exige todas las ramas', () => {
    const schema = { allOf: [{ type: 'number' }, { minimum: 5 }] };
    expect(isValid(6, schema)).toBe(true);
    expect(errorsOf(4, schema)).toEqual(['allOf $']);
  });

  it('las ramas se evaluan aisladas: sus errores no afloran fuera', () => {
    const result = validateSchema(4, { allOf: [{ minimum: 5 }] }, LIMIT);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.keyword).toBe('allOf');
    expect(result.errors[0]?.detail).toBe('0/1');
  });

  it('oneOf exige exactamente una rama', () => {
    const schema = { oneOf: [{ type: 'number' }, { minimum: 0 }] };
    expect(errorsOf(5, schema)).toEqual(['oneOf $']);
    expect(isValid('x', { oneOf: [{ type: 'string' }, { type: 'number' }] })).toBe(true);
  });
});

describe('validate: robustez', () => {
  it('rechaza un esquema que no es objeto', () => {
    expect(errorsOf({}, 'no soy un esquema')).toEqual(['schema $']);
  });

  it('un esquema vacio acepta cualquier cosa', () => {
    expect(isValid({ a: [1, { b: null }] }, {})).toBe(true);
  });

  it('corta en el limite y lo senala', () => {
    const schema = { items: { type: 'string' } };
    const result = validateSchema(
      Array.from({ length: 100 }, (_, i) => i),
      schema,
      5,
    );

    expect(result.errors).toHaveLength(5);
    expect(result.isTruncated).toBe(true);
  });

  it('valida anidamiento profundo sin desbordar la pila', () => {
    const depth = 20_000;
    let value: unknown = 1;
    for (let level = 0; level < depth; level += 1) value = { next: value };

    expect(() => validateSchema(value, { type: 'object' }, LIMIT)).not.toThrow();
  });

  it('trata __proto__ como una clave normal', () => {
    const parsed: unknown = JSON.parse('{"__proto__": 1}');
    const schema: unknown = JSON.parse('{"properties": {"__proto__": {"type": "string"}}}');

    expect(errorsOf(parsed, schema)).toEqual(['type $.__proto__']);
    expect(Object.prototype).not.toHaveProperty('polluted');
  });

  it('el resultado dice si es valido', () => {
    expect(validateSchema({ a: 1 }, { required: ['a'] }, LIMIT).isValid).toBe(true);
    expect(validateSchema({}, { required: ['a'] }, LIMIT).isValid).toBe(false);
  });
});

describe('validate: referencias', () => {
  const TREE = {
    definitions: {
      node: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          children: { items: { $ref: '#/definitions/node' } },
        },
      },
    },
    $ref: '#/definitions/node',
  };

  it('resuelve referencias locales y esquemas recursivos', () => {
    const tree = { name: 'a', children: [{ name: 'b', children: [{ name: 3 }] }, {}] };
    expect(errorsOf(tree, TREE)).toEqual([
      'type $.children[0].children[0].name',
      'required $.children[1]',
    ]);
  });

  it('decodifica los punteros JSON', () => {
    const schema = {
      $defs: { 'a/b c~d': { type: 'number' } },
      properties: { x: { $ref: '#/$defs/a~1b%20c~0d' } },
    };
    expect(errorsOf({ x: 'no' }, schema)).toEqual(['type $.x']);
  });

  it('aplica tambien las reglas que acompañan a la referencia', () => {
    const schema = { $defs: { n: { type: 'number' } }, $ref: '#/$defs/n', minimum: 5 };
    expect(errorsOf(3, schema)).toEqual(['minimum $']);
  });

  it('avisa de las referencias remotas, rotas o circulares en lugar de darlas por buenas', () => {
    for (const ref of ['https://example.invalid/x.json', '#/no/existe', '#/constructor']) {
      expect(errorsOf(1, { $ref: ref })).toEqual(['$ref $']);
    }
    expect(errorsOf(1, { $ref: '#' })).toEqual(['$ref $']);
  });

  it('un esquema que se llama a si mismo sin avanzar falla en vez de colgarse', () => {
    expect(() => validateSchema(1, { allOf: [{ $ref: '#' }] }, LIMIT)).toThrow('schema-recursion');
  });

  it('una rama recursiva avanza con el documento', () => {
    const schema = {
      anyOf: [{ type: 'number' }, { type: 'array', items: { $ref: '#' } }],
    };
    expect(isValid([1, [2, [3, 3]]], schema)).toBe(true);
    expect(errorsOf([1, [2, ['x']]], schema)).toEqual(['anyOf $']);
  });
});

describe('validate: reglas sobre claves, tuplas y condiciones', () => {
  it('not rechaza lo que cumple el esquema', () => {
    expect(errorsOf(1, { not: { type: 'number' } })).toEqual(['not $']);
    expect(isValid('x', { not: { type: 'number' } })).toBe(true);
  });

  it('if elige entre then y else', () => {
    const schema = {
      if: { properties: { pais: { const: 'ES' } } },
      then: { required: ['nif'] },
      else: { required: ['vat'] },
    };
    expect(errorsOf({ pais: 'ES' }, schema)).toEqual(['then $']);
    expect(errorsOf({ pais: 'PT' }, schema)).toEqual(['else $']);
    expect(isValid({ pais: 'PT', vat: 'x' }, schema)).toBe(true);
  });

  it('patternProperties valida las claves y cuentan como declaradas', () => {
    const schema = {
      patternProperties: { '^x-': { type: 'string' } },
      additionalProperties: false,
    };
    expect(errorsOf({ 'x-a': 1, otra: 1 }, schema)).toEqual([
      'additionalProperties $',
      'type $["x-a"]',
    ]);
  });

  it('valida tuplas por posicion', () => {
    const tuple = [{ type: 'string' }, { type: 'number' }];
    expect(errorsOf([1, 1], { prefixItems: tuple })).toEqual(['type $[0]']);
    expect(errorsOf(['a', 1, 1], { items: tuple, additionalItems: { type: 'string' } })).toEqual([
      'type $[2]',
    ]);
  });

  it('respeta minProperties y maxProperties', () => {
    expect(errorsOf({}, { minProperties: 1 })).toEqual(['minProperties $']);
    expect(errorsOf({ a: 1, b: 2 }, { maxProperties: 1 })).toEqual(['maxProperties $']);
  });
});

describe('validate: precision', () => {
  it('multipleOf tolera el redondeo de los decimales', () => {
    expect(isValid(19.99, { multipleOf: 0.01 })).toBe(true);
    expect(isValid(19.995, { multipleOf: 0.01 })).toBe(false);
  });

  it('enum y const ignoran el orden de las claves', () => {
    expect(isValid({ a: 1, b: 2 }, { enum: [{ b: 2, a: 1 }] })).toBe(true);
    expect(isValid({ a: 1, b: 2 }, { const: { b: 2, a: 1 } })).toBe(true);
  });

  it('la longitud cuenta caracteres, no unidades UTF-16', () => {
    expect(isValid('🙂🙂', { maxLength: 2 })).toBe(true);
  });

  it('acepta patrones que solo son validos sin el modo unicode', () => {
    expect(isValid('a-b', { pattern: '^[\\w-.]+$' })).toBe(true);
  });

  it('enumera las reglas del esquema que no comprueba', () => {
    const schema = { properties: { mail: { format: 'email' } }, propertyNames: {} };
    expect(validateSchema({ mail: 'x' }, schema, LIMIT).unchecked).toEqual([
      'format',
      'propertyNames',
    ]);
  });
});

describe('validate: subesquemas booleanos', () => {
  it.each([
    [{ properties: { a: false } }, { a: 1 }, '$.a'],
    [{ prefixItems: [{ type: 'number' }], items: false }, [1, 2], '$[1]'],
    [{ items: [{ type: 'number' }], additionalItems: false }, [1, 2], '$[1]'],
    [{ items: false }, [1], '$[0]'],
    [{ patternProperties: { '^x': false } }, { x1: 1 }, '$.x1'],
  ])('false prohibe el valor: %j', (schema, value, path) => {
    expect(validateSchema(value, schema, 10).errors).toEqual([
      { path, keyword: 'forbidden', detail: '' },
    ]);
  });

  it('true admite cualquier valor', () => {
    const schema = { properties: { a: true }, items: true };
    expect(validateSchema({ a: 1 }, schema, 10).isValid).toBe(true);
    expect(validateSchema([1, 'x'], schema, 10).isValid).toBe(true);
  });
});

describe('validate: multipleOf con cocientes grandes', () => {
  it.each([
    [5000000005, 10, false],
    [1000000000.5, 1, false],
    [5000000.005, 0.01, false],
    [5000000000, 10, true],
    [0.3, 0.1, true],
    [19.99, 0.01, true],
    [1234567.89, 0.01, true],
  ])('%d frente a %d', (value, multipleOf, expected) => {
    expect(validateSchema(value, { multipleOf }, 1).isValid).toBe(expected);
  });
});

describe('validate: coste acotado', () => {
  const operation = (name: string) => ({
    type: 'object',
    properties: { left: { $ref: '#' }, right: { $ref: '#' }, op: { const: name } },
    required: ['left', 'right', 'op'],
  });
  const grammar = { oneOf: [{ type: 'number' }, ...['add', 'sub', 'mul'].map(operation)] };

  it('una gramatica recursiva no crece exponencialmente', () => {
    let expression: unknown = 1;
    for (let depth = 0; depth < 60; depth += 1)
      expression = { left: expression, right: 1, op: 'mul' };
    const startedAt = performance.now();
    expect(validateSchema(expression, grammar, 10).isValid).toBe(true);
    expect(performance.now() - startedAt).toBeLessThan(2000);
  });

  it('una cadena de referencias dobles tampoco', () => {
    const $defs: Record<string, unknown> = { a40: { type: 'number' } };
    for (let level = 0; level < 40; level += 1) {
      const next = { $ref: `#/$defs/a${level + 1}` };
      $defs[`a${level}`] = { allOf: [next, next] };
    }
    expect(validateSchema(1, { $ref: '#/$defs/a0', $defs }, 10).isValid).toBe(true);
  });

  it('un enum amplio se comprueba sin comparar estructuras', () => {
    const options = Array.from({ length: 250 }, (_, index) => `opcion-${index}`);
    const rows = Array.from({ length: 20_000 }, () => 'opcion-249');
    const startedAt = performance.now();
    expect(validateSchema(rows, { items: { enum: options } }, 10).isValid).toBe(true);
    expect(performance.now() - startedAt).toBeLessThan(1500);
  });
});

describe('validate: uniqueItems', () => {
  it('el orden de las claves no distingue dos objetos', () => {
    const value = [
      { a: 1, b: 2 },
      { b: 2, a: 1 },
    ];
    expect(validateSchema(value, { uniqueItems: true }, 10).isValid).toBe(false);
  });
});
