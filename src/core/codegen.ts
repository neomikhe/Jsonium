import { EMITTERS } from './codegen-languages';
import { collectTypes } from './codegen-types';

export const LANGUAGES = [
  'typescript',
  'go',
  'python',
  'rust',
  'java',
  'csharp',
  'kotlin',
  'swift',
] as const;

export type Language = (typeof LANGUAGES)[number];

export function generateTypes(schema: unknown, language: Language): string {
  const types = collectTypes(schema);
  if (types.length === 0) return '';
  const emitter = EMITTERS[language];
  const body = types.map(emitter.emitType).join('\n\n');
  const header = emitter.header(body);
  return header === '' ? body : `${header}\n\n${body}`;
}
