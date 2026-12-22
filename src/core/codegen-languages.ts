import { camelCase, pascalCase, quoted, snakeCase, uniqueName } from './codegen-names';
import type { NamedType, TypeField, TypeRef } from './codegen-types';

interface Notation {
  primitives: Readonly<Record<string, string>>;
  unknown: string;
  list: (item: string) => string;
  optional: (base: string) => string;
}

interface RenderedField {
  key: string;
  name: string;
  type: string;
  isRequired: boolean;
}

interface Naming {
  toName: (key: string) => string;
  reserved: string;
}

export interface Emitter {
  emitType: (type: NamedType) => string;
  header: (body: string) => string;
}

const plainEscape = (hex: string) => `\\u${hex}`;
const bracedEscape = (hex: string) => `\\u{${hex}}`;
const questionMark = (base: string) => `${base}?`;

function typeText(ref: TypeRef, notation: Notation): string {
  if (ref.kind === 'array') return notation.list(typeText(ref.of, notation));
  if (ref.kind === 'nullable') return notation.optional(typeText(ref.of, notation));
  if (ref.kind === 'named') return ref.name;
  if (ref.kind === 'unknown') return notation.unknown;
  return notation.primitives[ref.name] ?? notation.unknown;
}

function fieldType({ ref, isRequired }: TypeField, notation: Notation): string {
  const text = typeText(ref, notation);
  return isRequired || ref.kind === 'nullable' ? text : notation.optional(text);
}

function renderFields(type: NamedType, notation: Notation, naming: Naming): RenderedField[] {
  const taken = new Set(naming.reserved.split(' '));
  return type.fields.map((field) => {
    const preferred = naming.toName(field.key);
    const name = uniqueName(taken.has(preferred) ? `${preferred}_` : preferred, taken);
    return {
      key: field.key,
      name,
      type: fieldType(field, notation),
      isRequired: field.isRequired,
    };
  });
}

function importsFor(body: string, imports: Readonly<Record<string, string>>): string {
  return Object.keys(imports)
    .filter((marker) => body.includes(marker))
    .map((marker) => imports[marker])
    .join('\n');
}

const TYPESCRIPT: Notation = {
  primitives: { string: 'string', number: 'number', integer: 'number', boolean: 'boolean' },
  unknown: 'unknown',
  list: (item) => (item.includes(' ') ? `(${item})[]` : `${item}[]`),
  optional: (base) => `${base} | null`,
};

const typescript: Emitter = {
  emitType: (type) => {
    const lines = type.fields.map(({ key, ref, isRequired }) => {
      const name = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : quoted(key, plainEscape);
      return `  ${name}${isRequired ? '' : '?'}: ${typeText(ref, TYPESCRIPT)};`;
    });
    return `export interface ${type.name} {\n${lines.join('\n')}\n}`;
  },
  header: () => '',
};

const GO: Notation = {
  primitives: { string: 'string', number: 'float64', integer: 'int64', boolean: 'bool' },
  unknown: 'any',
  list: (item) => `[]${item}`,
  optional: (base) => (base === 'any' || base.startsWith('[]') ? base : `*${base}`),
};

const GO_TAG_NAME = /^[\p{L}\p{Nd}!#$%&()*+\-./:;<=>?@[\]^_{|}~ ]+$/u;

const go: Emitter = {
  emitType: (type) => {
    const lines = renderFields(type, GO, { toName: goName, reserved: '' }).map(
      (field) => `\t${field.name} ${field.type} ${goTag(field)}`,
    );
    return `type ${type.name} struct {\n${lines.join('\n')}\n}`;
  },
  header: () => 'package model',
};

function goName(key: string): string {
  const name = pascalCase(key);
  return /^\p{Lu}/u.test(name) ? name : `X${name.replace(/^_/, '')}`;
}

// encoding/json descarta el campo con la etiqueta "-" y no admite nombres con comas o comillas
function goTag({ key, isRequired }: RenderedField): string {
  if (!GO_TAG_NAME.test(key)) return `\`json:"-"\` // encoding/json: ${quoted(key, plainEscape)}`;
  const options = isRequired ? '' : ',omitempty';
  const name = key === '-' && isRequired ? '-,' : `${key}${options}`;
  return `\`json:"${name}"\``;
}

const PYTHON: Notation = {
  primitives: { string: 'str', number: 'float', integer: 'int', boolean: 'bool' },
  unknown: 'object',
  list: (item) => `list[${item}]`,
  optional: (base) => `${base} | None`,
};

const PYTHON_RESERVED =
  'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield';

const python: Emitter = {
  emitType: (type) => {
    const fields = renderFields(type, PYTHON, { toName: snakeCase, reserved: PYTHON_RESERVED });
    const lines = [
      ...fields.filter((field) => field.isRequired),
      ...fields.filter((field) => !field.isRequired),
    ].map(pythonField);
    return `@dataclass\nclass ${type.name}:\n${lines.join('\n')}`;
  },
  header: () => 'from __future__ import annotations\n\nfrom dataclasses import dataclass\n',
};

function pythonField({ key, name, type, isRequired }: RenderedField): string {
  const comment = name === key ? '' : `  # ${quoted(key, plainEscape)}`;
  return `    ${name}: ${type}${isRequired ? '' : ' = None'}${comment}`;
}

const RUST: Notation = {
  primitives: { string: 'String', number: 'f64', integer: 'i64', boolean: 'bool' },
  unknown: 'serde_json::Value',
  list: (item) => `Vec<${item}>`,
  optional: (base) => `Option<${base}>`,
};

const RUST_RESERVED =
  'abstract as async await become box break const continue crate do dyn else enum extern false final fn for gen if impl in let loop macro match mod move mut override priv pub ref return self static struct super trait true try type typeof unsafe unsized use virtual where while yield';

const rust: Emitter = {
  emitType: (type) => {
    const fields = renderFields(type, RUST, { toName: snakeCase, reserved: RUST_RESERVED });
    const lines = fields.map(({ key, name, type: text }) => {
      const rename = name === key ? '' : `    #[serde(rename = ${quoted(key, bracedEscape)})]\n`;
      return `${rename}    pub ${name}: ${text},`;
    });
    return `#[derive(Debug, Serialize, Deserialize)]\npub struct ${type.name} {\n${lines.join('\n')}\n}`;
  },
  header: () => 'use serde::{Deserialize, Serialize};',
};

const JAVA: Notation = {
  primitives: { string: 'String', number: 'Double', integer: 'Long', boolean: 'Boolean' },
  unknown: 'Object',
  list: (item) => `List<${item}>`,
  optional: (base) => base,
};

const HEX_RADIX = 16;
const OCTAL_RADIX = 8;
const OCTAL_DIGITS = 3;
const LAST_OCTAL_CODE = 0xff;

const JAVA_RESERVED =
  'abstract assert boolean break byte case catch char class clone const continue default do double else enum extends false final finalize finally float for getClass goto hashCode if implements import instanceof int interface long native new notify notifyAll null package private protected public return short static strictfp super switch synchronized this throw throws toString transient true try void volatile wait while';

const java: Emitter = {
  emitType: (type) => {
    const fields = renderFields(type, JAVA, { toName: camelCase, reserved: JAVA_RESERVED });
    const lines = fields.map(({ key, name, type: text }) => {
      const annotation = name === key ? '' : `@JsonProperty(${quoted(key, javaEscape)}) `;
      return `    ${annotation}${text} ${name}`;
    });
    return `record ${type.name}(\n${lines.join(',\n')}\n) {}`;
  },
  header: (body) =>
    importsFor(body, {
      '@JsonProperty(': 'import com.fasterxml.jackson.annotation.JsonProperty;',
      'List<': 'import java.util.List;',
    }),
};

// Java traduce \u000a a un salto real antes de leer la cadena: los controles van en octal
function javaEscape(hex: string): string {
  const code = Number.parseInt(hex, HEX_RADIX);
  if (code > LAST_OCTAL_CODE) return plainEscape(hex);
  return `\\${code.toString(OCTAL_RADIX).padStart(OCTAL_DIGITS, '0')}`;
}

const CSHARP: Notation = {
  primitives: { string: 'string', number: 'double', integer: 'long', boolean: 'bool' },
  unknown: 'JsonElement',
  list: (item) => `List<${item}>`,
  optional: questionMark,
};

const CSHARP_RECORD_MEMBERS =
  'Clone Deconstruct EqualityContract Equals Finalize GetHashCode GetType MemberwiseClone PrintMembers ReferenceEquals ToString';

const csharp: Emitter = {
  emitType: (type) => {
    const naming = { toName: pascalCase, reserved: `${type.name} ${CSHARP_RECORD_MEMBERS}` };
    const properties = renderFields(type, CSHARP, naming).map(
      ({ key, name, type: text, isRequired }) => {
        const modifier = isRequired ? 'required ' : '';
        const attribute = `    [JsonPropertyName(${quoted(key, plainEscape)})]`;
        return `${attribute}\n    public ${modifier}${text} ${name} { get; init; }`;
      },
    );
    return `public sealed record ${type.name}\n{\n${properties.join('\n\n')}\n}`;
  },
  header: (body) =>
    `#nullable enable\n${importsFor(body, {
      'List<': 'using System.Collections.Generic;',
      JsonElement: 'using System.Text.Json;',
      '[JsonPropertyName(': 'using System.Text.Json.Serialization;',
    })}`,
};

const KOTLIN: Notation = {
  primitives: { string: 'String', number: 'Double', integer: 'Long', boolean: 'Boolean' },
  unknown: 'JsonElement',
  list: (item) => `List<${item}>`,
  optional: questionMark,
};

const KOTLIN_RESERVED =
  'as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while';

const kotlin: Emitter = {
  emitType: (type) => {
    const fields = renderFields(type, KOTLIN, { toName: camelCase, reserved: KOTLIN_RESERVED });
    const lines = fields.map(({ key, name, type: text, isRequired }) => {
      const literal = quoted(key, plainEscape).replaceAll('$', '\\$');
      const annotation = name === key ? '' : `@SerialName(${literal}) `;
      return `    ${annotation}val ${name}: ${text}${isRequired ? '' : ' = null'},`;
    });
    return `@Serializable\ndata class ${type.name}(\n${lines.join('\n')}\n)`;
  },
  header: (body) =>
    importsFor(body, {
      '@SerialName(': 'import kotlinx.serialization.SerialName',
      '@Serializable': 'import kotlinx.serialization.Serializable',
      JsonElement: 'import kotlinx.serialization.json.JsonElement',
    }),
};

const SWIFT: Notation = {
  primitives: { string: 'String', number: 'Double', integer: 'Int', boolean: 'Bool' },
  unknown: 'JSONValue',
  list: (item) => `[${item}]`,
  optional: questionMark,
};

const SWIFT_RESERVED =
  'as associatedtype await break case catch class continue default defer deinit do else enum extension fallthrough false fileprivate for func guard if import in init inout internal is let nil open operator private precedencegroup protocol public repeat rethrows return self static struct subscript super switch throw throws true try typealias var where while';

const SWIFT_JSON_VALUE = `

enum JSONValue: Codable {
    case null
    case bool(Bool)
    case number(Double)
    case string(String)
    case array([JSONValue])
    case object([String: JSONValue])

    init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if container.decodeNil() { self = .null }
        else if let value = try? container.decode(Bool.self) { self = .bool(value) }
        else if let value = try? container.decode(Double.self) { self = .number(value) }
        else if let value = try? container.decode(String.self) { self = .string(value) }
        else if let value = try? container.decode([JSONValue].self) { self = .array(value) }
        else { self = .object(try container.decode([String: JSONValue].self)) }
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        switch self {
        case .null: try container.encodeNil()
        case .bool(let value): try container.encode(value)
        case .number(let value): try container.encode(value)
        case .string(let value): try container.encode(value)
        case .array(let value): try container.encode(value)
        case .object(let value): try container.encode(value)
        }
    }
}`;

const swift: Emitter = {
  emitType: (type) => {
    const fields = renderFields(type, SWIFT, { toName: camelCase, reserved: SWIFT_RESERVED });
    const lines = fields.map(({ name, type: text }) => `    let ${name}: ${text}`);
    return `struct ${type.name}: Codable {\n${lines.join('\n')}${swiftKeys(fields)}\n}`;
  },
  header: (body) => `import Foundation${body.includes('JSONValue') ? SWIFT_JSON_VALUE : ''}`,
};

function swiftKeys(fields: readonly RenderedField[]): string {
  if (fields.every(({ key, name }) => key === name)) return '';
  const cases = fields.map(({ key, name }) => {
    const raw = key === name ? '' : ` = ${quoted(key, bracedEscape)}`;
    return `        case ${name}${raw}`;
  });
  return `\n\n    enum CodingKeys: String, CodingKey {\n${cases.join('\n')}\n    }`;
}

export const EMITTERS = { typescript, go, python, rust, java, csharp, kotlin, swift };
