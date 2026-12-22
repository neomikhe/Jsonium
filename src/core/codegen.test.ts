import { describe, expect, it } from 'vitest';
import { LANGUAGES, generateTypes } from './codegen';
import type { Language } from './codegen';
import { pascalCase } from './codegen-names';
import { collectTypes } from './codegen-types';
import { inferSchema } from './infer-schema';

function typesFor(value: unknown, language: Language): string {
  return generateTypes(inferSchema(value).schema, language).text;
}

const SAMPLE = {
  users: [
    { id: 1, fullName: 'Ada', address: { city: 'Oporto' } },
    { id: 2, fullName: 'Linus', address: { city: 'Vigo' }, nickname: 'Linus' },
  ],
  total: 2,
};

describe('codegen: recoleccion de tipos', () => {
  it('nombra la raiz y singulariza los elementos de un array', () => {
    const names = collectTypes(inferSchema(SAMPLE).schema).types.map((type) => type.name);
    expect(names).toEqual(['Root', 'User', 'Address']);
  });

  it('evita colisiones de nombres', () => {
    const value = { a: { thing: { x: 1 } }, b: { thing: { y: 1 } } };
    const names = collectTypes(inferSchema(value).schema).types.map((type) => type.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('devuelve vacio si el esquema no es objeto', () => {
    expect(collectTypes('no soy un esquema').types).toEqual([]);
    expect(collectTypes(null).types).toEqual([]);
  });
});

describe('codegen: TypeScript', () => {
  it('genera interfaces con opcionales y arrays', () => {
    const output = typesFor(SAMPLE, 'typescript');

    expect(output).toContain('export interface Root {');
    expect(output).toContain('users: User[];');
    expect(output).toContain('total: number;');
    expect(output).toContain('nickname?: string;');
    expect(output).toContain('address: Address;');
  });

  it('entrecomilla las claves que no son identificadores', () => {
    expect(typesFor({ 'con espacio': 1 }, 'typescript')).toContain('"con espacio": number;');
  });
});

describe('codegen: Go', () => {
  it('genera structs con etiquetas json', () => {
    const output = typesFor(SAMPLE, 'go');

    expect(output).toContain('type Root struct {');
    expect(output).toContain('Users []User `json:"users"`');
    expect(output).toContain('Total float64 `json:"total"`');
  });

  it('marca los opcionales como puntero con omitempty', () => {
    const output = typesFor(SAMPLE, 'go');
    expect(output).toContain('Nickname *string `json:"nickname,omitempty"`');
  });
});

describe('codegen: Python', () => {
  it('genera dataclasses con snake_case y opcionales', () => {
    const output = typesFor(SAMPLE, 'python');

    expect(output).toContain('@dataclass');
    expect(output).toContain('class Root:');
    expect(output).toContain('users: list[User]');
    expect(output).toContain('full_name: str');
    expect(output).toContain('nickname: str | None = None');
  });
});

describe('codegen: Rust', () => {
  it('genera structs con serde y Option', () => {
    const output = typesFor(SAMPLE, 'rust');

    expect(output).toContain('pub struct Root {');
    expect(output).toContain('pub users: Vec<User>,');
    expect(output).toContain('pub total: f64,');
    expect(output).toContain('pub nickname: Option<String>,');
  });
});

describe('codegen: Java', () => {
  it('genera records y anota solo los nombres que cambian', () => {
    const output = typesFor({ users: [{ full_name: 'Ada', id: 1 }] }, 'java');

    expect(output).toContain('import java.util.List;');
    expect(output).toContain('record User(');
    expect(output).toContain('    @JsonProperty("full_name") String fullName,');
    expect(output).toContain('    Double id\n) {}');
  });
});

describe('codegen: C#', () => {
  it('genera propiedades con su nombre original y marca las obligatorias', () => {
    const output = typesFor(SAMPLE, 'csharp');

    expect(output).toContain('[JsonPropertyName("fullName")]');
    expect(output).toContain('public required string FullName { get; init; }');
    expect(output).toContain('public string? Nickname { get; init; }');
  });

  it('una propiedad no puede llamarse como su clase', () => {
    expect(typesFor({ item: { item: 1 } }, 'csharp')).toContain('double Item_ { get; init; }');
  });
});

describe('codegen: Kotlin', () => {
  it('genera data classes serializables con valores por defecto', () => {
    const output = typesFor(SAMPLE, 'kotlin');

    expect(output).toContain('@Serializable\ndata class Root(');
    expect(output).toContain('val nickname: String? = null,');
    expect(typesFor({ a$b: 1 }, 'kotlin')).toContain('@SerialName("a\\$b") val aB: Double,');
  });
});

describe('codegen: Swift', () => {
  it('solo declara CodingKeys si algun nombre cambia', () => {
    expect(typesFor({ id: 1 }, 'swift')).not.toContain('CodingKeys');

    const output = typesFor({ full_name: 'Ada', id: 1 }, 'swift');
    expect(output).toContain('case fullName = "full_name"');
    expect(output).toContain('        case id\n');
  });

  it('incluye JSONValue cuando hay valores de tipo desconocido', () => {
    expect(typesFor({ v: null }, 'swift')).toContain('enum JSONValue: Codable');
    expect(typesFor({ v: 1 }, 'swift')).not.toContain('JSONValue');
  });
});

describe('codegen: nombres', () => {
  it('conserva el nombre original cuando el campo cambia', () => {
    expect(typesFor(SAMPLE, 'rust')).toContain('#[serde(rename = "fullName")]\n    pub full_name');
    expect(typesFor(SAMPLE, 'python')).toContain('full_name: str  # "fullName"');
  });

  it('esquiva las palabras reservadas', () => {
    const value = { type: 'x', class: 'y' };
    expect(typesFor(value, 'rust')).toContain('#[serde(rename = "type")]\n    pub type_: String');
    expect(typesFor(value, 'python')).toContain('class_: str  # "class"');
    expect(typesFor(value, 'java')).toContain('@JsonProperty("class") String class_');
  });

  it('los nombres que empiezan por un digito siguen siendo identificadores', () => {
    const value = { '2fa': { '1st': 1 } };
    expect(typesFor(value, 'go')).toContain('X2fa Type2fa `json:"2fa"`');
    expect(typesFor(value, 'rust')).toContain('pub _1st: f64,');
  });

  it('dos claves que se normalizan igual no chocan', () => {
    const output = typesFor({ 'a-b': 1, a_b: 2 }, 'rust');
    expect(output).toContain('pub a_b: f64,');
    expect(output).toContain('pub a_b_: f64,');
  });

  it('un tipo no oculta a los del lenguaje', () => {
    expect(typesFor({ string: { x: 1 } }, 'java')).toContain('record String2(');
  });

  it('trata las siglas como una sola palabra', () => {
    const output = typesFor({ URLPath: 1, ID: 1, userID: 1 }, 'java');
    expect(output).toContain('Double urlPath');
    expect(output).toContain('Double id,');
    expect(typesFor({ URLPath: 1 }, 'rust')).toContain('pub url_path');
  });

  it('conserva acentos y otros alfabetos', () => {
    expect(typesFor({ año: 1 }, 'python')).toContain('año: float');
    expect(typesFor({ 名前: 1 }, 'go')).toContain('X名前 float64 `json:"名前"`');
  });
});

describe('codegen: claves hostiles', () => {
  const HOSTILE = 'x"`\\\n}; drop';

  it.each(LANGUAGES)('una clave no puede salirse de su literal en %s', (language) => {
    const output = typesFor({ [HOSTILE]: 1 }, language);
    expect(output).not.toContain('\n}; drop');
    expect(output).toContain('\\"');
  });

  it('Java no recibe escapes unicode de control, que romperian la cadena', () => {
    const output = typesFor({ 'a\nb': 1 }, 'java');
    expect(output).toContain('@JsonProperty("a\\012b") Double aB');
  });

  it('la clave - no descarta el campo en Go', () => {
    expect(typesFor({ '-': 1 }, 'go')).toContain('Field float64 `json:"-,"`');
  });
});

describe('codegen: valores nulos', () => {
  const NULLABLE = [
    { nota: 'x', lista: [1, null] },
    { nota: null, lista: [] },
  ];

  it('un tipo mezclado con null es anulable, no desconocido', () => {
    expect(typesFor(NULLABLE, 'typescript')).toContain('nota: string | null;');
    expect(typesFor(NULLABLE, 'typescript')).toContain('lista: (number | null)[];');
    expect(typesFor(NULLABLE, 'rust')).toContain('pub nota: Option<String>,');
    expect(typesFor(NULLABLE, 'go')).toContain('Nota *string `json:"nota"`');
    expect(typesFor(NULLABLE, 'kotlin')).toContain('val nota: String?,');
  });

  it('en Python los campos con valor por defecto van al final', () => {
    const output = typesFor([{ a: 1, b: 1 }, { b: 2 }], 'python');
    expect(output.indexOf('b: float')).toBeLessThan(output.indexOf('a: float | None = None'));
  });
});

describe('codegen: casos limite', () => {
  it.each(LANGUAGES)('genera algo para %s', (language) => {
    expect(typesFor(SAMPLE, language)).toContain('Address');
  });

  it('todo tipo referenciado esta declarado aunque se alcance el limite', () => {
    const wide = Object.fromEntries(
      Array.from({ length: 400 }, (_, index) => [`k${index}`, { nested: index }]),
    );
    const output = typesFor(wide, 'typescript');
    const used = [...output.matchAll(/: (K\d+);/g)].map((found) => found[1]);
    expect(used.every((name) => output.includes(`interface ${name} {`))).toBe(true);
  });

  it('un documento escalar no genera tipos', () => {
    expect(typesFor(42, 'typescript')).toBe('');
  });

  it('trata los tipos mixtos como desconocidos', () => {
    const output = typesFor({ v: 1 }, 'typescript');
    expect(output).toContain('v: number;');

    const mixed = typesFor([{ v: 1 }, { v: 'x' }], 'typescript');
    expect(mixed).toContain('unknown');
  });

  it('acota el numero de tipos generados', () => {
    const wide: Record<string, unknown> = {};
    for (let index = 0; index < 400; index += 1) wide[`k${index}`] = { nested: index };
    expect(collectTypes(inferSchema(wide).schema).types.length).toBeLessThanOrEqual(200);
  });

  it('trata __proto__ como una propiedad normal', () => {
    const parsed: unknown = JSON.parse('{"__proto__": 1}');
    expect(typesFor(parsed, 'typescript')).toContain('__proto__: number;');
    expect(Object.prototype).not.toHaveProperty('polluted');
  });
});

describe('codegen: caracteres que alteran la lectura', () => {
  it.each(LANGUAGES)('escapa los controles bidireccionales en %s', (language) => {
    expect(typesFor({ 'nivel\u202eadmin': 1 }, language)).not.toContain('\u202e');
  });
});

describe('codegen: nombres que chocan con el lenguaje', () => {
  it.each(['system', 'true', 'decoder', 'jsonPropertyName'])('renombra el tipo %s', (key) => {
    const name = pascalCase(key);
    const output = typesFor({ [key]: { v: 1 } }, 'csharp');
    expect(output).toContain(`record ${name}2`);
    expect(output).not.toMatch(new RegExp(`record ${name}$`, 'm'));
  });

  it('no declara en C# propiedades que ya tiene un record', () => {
    const output = typesFor({ clone: 1, equals: 2, toString: 3 }, 'csharp');
    for (const name of ['Clone_', 'Equals_', 'ToString_']) expect(output).toContain(` ${name} {`);
  });

  it('avisa en Go de las claves que una etiqueta no puede expresar', () => {
    const output = typesFor({ 'a,b': 1, 'c"d': 2, normal: 3 }, 'go');
    expect(output).toContain('AB float64 `json:"-"` // encoding/json: "a,b"');
    expect(output).toContain('CD float64 `json:"-"` // encoding/json: "c\\"d"');
    expect(output).toContain('Normal float64 `json:"normal"`');
  });

  it('indica cuando se alcanza el limite de tipos', () => {
    const wide = Object.fromEntries(
      Array.from({ length: 400 }, (_, index) => [`k${index}`, { nested: index }]),
    );
    expect(generateTypes(inferSchema(wide).schema, 'go').isTruncated).toBe(true);
    expect(generateTypes(inferSchema(SAMPLE).schema, 'go').isTruncated).toBe(false);
  });
});
