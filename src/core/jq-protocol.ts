import type { JqOutput } from './jq-engine';

export interface JqRequest {
  id: number;
  text: string;
  program: string;
}

export type JqResponse = { id: number; ok: true; output: JqOutput } | { id: number; ok: false };

export function isJqRequest(value: unknown): value is JqRequest {
  if (typeof value !== 'object' || value === null) return false;
  const { id, text, program } = value as Record<keyof JqRequest, unknown>;
  return typeof id === 'number' && typeof text === 'string' && typeof program === 'string';
}
