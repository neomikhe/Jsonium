import { DocumentFailure } from './failure';

export function escapeText(text: string): string {
  return JSON.stringify(text);
}

export function unescapeText(text: string): string {
  const literal = text.trim();
  const content = decodeString(literal) ?? decodeString(`"${literal}"`);
  if (content === null) throw new DocumentFailure('unescape-invalid');
  return content;
}

function decodeString(literal: string): string | null {
  try {
    const value: unknown = JSON.parse(literal);
    return typeof value === 'string' ? value : null;
  } catch {
    return null;
  }
}
