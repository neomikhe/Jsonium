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

export interface GeneratedTypes {
  text: string;
  isTruncated: boolean;
}

export function generateTypes(schema: unknown, language: Language): GeneratedTypes {
  const { types, isTruncated } = collectTypes(schema);
  if (types.length === 0) return { text: '', isTruncated };
  const emitter = EMITTERS[language];
  const body = types.map(emitter.emitType).join('\n\n');
  const header = emitter.header(body);
  return { text: header === '' ? body : `${header}\n\n${body}`, isTruncated };
}
