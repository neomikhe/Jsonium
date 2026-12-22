import { loadJq } from 'jq-wasm/inline';
import type { Jq } from 'jq-wasm/inline';
import { JQ_OUTPUT_MAX_CHARS } from './limits';

// Sin el separador, un programa que empieza por guion se leería como opción de jq
const END_OF_OPTIONS = ['--'];

export interface JqOutput {
  text: string;
  error: string | null;
  isTruncated: boolean;
  runMs: number;
}

let engine: Promise<Jq> | null = null;

export async function evaluateJq(text: string, program: string): Promise<JqOutput> {
  engine ??= loadJq();
  const jq = await engine;
  const startedAt = performance.now();
  const { stdout, stderr, exitCode } = jq.raw(text, program, END_OF_OPTIONS);
  return {
    text: stdout.slice(0, JQ_OUTPUT_MAX_CHARS),
    error: exitCode === 0 || stderr === '' ? null : stderr,
    isTruncated: stdout.length > JQ_OUTPUT_MAX_CHARS,
    runMs: performance.now() - startedAt,
  };
}
