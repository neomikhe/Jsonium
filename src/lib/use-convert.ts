import { useCallback, useEffect, useState } from 'react';
import { LANGUAGES } from '../core/codegen';
import type { Language } from '../core/codegen';
import type { ConvertFormat, ConvertOutput } from '../core/convert';
import { messageOf } from '../core/error-message';
import { isCancelled, isSchemaTimeout } from '../core/failure';
import { ROOT_PATH } from '../core/json-path';
import type { InferResult } from '../core/infer-schema';
import { INDENT_SPACES, MOCK_DEFAULT_COUNT, MOCK_MAX_COUNT } from '../core/limits';
import type { DocumentClient } from './document-client';
import type { DocumentStatus } from './use-document';

export type OutputFormat = ConvertFormat | 'schema' | 'mock' | Language;

const LANGUAGE_FORMATS: ReadonlySet<string> = new Set(LANGUAGES);

const EXTENSIONS: Record<OutputFormat, string> = {
  yaml: 'yaml',
  toml: 'toml',
  csv: 'csv',
  schema: 'schema.json',
  mock: 'mock.json',
  typescript: 'ts',
  go: 'go',
  python: 'py',
  rust: 'rs',
  java: 'java',
  csharp: 'cs',
  kotlin: 'kt',
  swift: 'swift',
};

export function extensionFor(format: OutputFormat): string {
  return EXTENSIONS[format];
}

export interface MockState {
  count: number;
  schemaName: string | null;
  setCount: (count: number) => void;
  setSchema: (schema: File | null) => void;
}

interface ConvertOutcome {
  output: ConvertOutput | null;
  error: string | null;
  isRunning: boolean;
}

export interface ConvertState extends ConvertOutcome {
  format: OutputFormat;
  setFormat: (format: OutputFormat) => void;
  mock: MockState;
}

const IDLE: ConvertOutcome = { output: null, error: null, isRunning: false };

export function useConvert(
  client: DocumentClient,
  status: DocumentStatus,
  isActive: boolean,
): ConvertState {
  const [format, setFormat] = useState<OutputFormat>('yaml');
  const [outcome, setOutcome] = useState<ConvertOutcome>(IDLE);
  const [mockCount, setCount] = useState(MOCK_DEFAULT_COUNT);
  const [mockSchema, setSchema] = useState<File | null>(null);

  const revision = status.state === 'ready' ? status.revision : null;

  useEffect(() => {
    if (!isActive || revision === null) return undefined;
    let isCurrent = true;
    setOutcome({ ...IDLE, isRunning: true });
    void produce(client, format, { count: mockCount, schema: mockSchema })
      .then((output) => {
        if (isCurrent) setOutcome({ ...IDLE, output });
      })
      .catch((cause: unknown) => {
        if (isSchemaTimeout(cause)) setSchema(null);
        if (isCurrent) setOutcome(toFailedOutcome(cause));
      });
    return () => {
      isCurrent = false;
    };
  }, [client, format, mockCount, mockSchema, revision, isActive]);

  const setMockCount = useCallback((count: number) => {
    setCount(Math.max(1, Math.min(MOCK_MAX_COUNT, count)));
  }, []);

  const mock: MockState = {
    count: mockCount,
    schemaName: mockSchema?.name ?? null,
    setCount: setMockCount,
    setSchema,
  };

  return { ...outcome, format, setFormat, mock };
}

function toFailedOutcome(cause: unknown): ConvertOutcome {
  return isCancelled(cause) ? IDLE : { ...IDLE, error: messageOf(cause) };
}

function produce(
  client: DocumentClient,
  format: OutputFormat,
  mock: { count: number; schema: File | null },
): Promise<ConvertOutput> {
  if (format === 'schema') return client.inferSchema().then(toSchemaOutput);
  if (format === 'mock') return client.mock(mock.count, mock.schema);
  if (LANGUAGE_FORMATS.has(format)) return client.codegen(format as Language);
  return client.convert(format as ConvertFormat);
}

function toSchemaOutput(result: InferResult): ConvertOutput {
  return {
    text: JSON.stringify(result.schema, null, INDENT_SPACES),
    losses: result.isTruncated ? [{ kind: 'schemaTruncated', path: ROOT_PATH }] : [],
    failure: null,
  };
}
