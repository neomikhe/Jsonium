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

export interface ConvertState {
  format: OutputFormat;
  output: ConvertOutput | null;
  error: string | null;
  isRunning: boolean;
  setFormat: (format: OutputFormat) => void;
  mock: MockState;
}

export function useConvert(
  client: DocumentClient,
  status: DocumentStatus,
  isActive: boolean,
): ConvertState {
  const [format, setFormat] = useState<OutputFormat>('yaml');
  const [output, setOutput] = useState<ConvertOutput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [mockCount, setCount] = useState(MOCK_DEFAULT_COUNT);
  const [mockSchema, setSchema] = useState<File | null>(null);

  const isReady = status.state === 'ready';

  const run = useCallback(() => {
    setIsRunning(true);
    void produce(client, format, { count: mockCount, schema: mockSchema })
      .then((result) => {
        setOutput(result);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (isCancelled(cause)) return;
        setError(messageOf(cause));
        setOutput(null);
        if (isSchemaTimeout(cause)) setSchema(null);
      })
      .finally(() => {
        setIsRunning(false);
      });
  }, [client, format, mockCount, mockSchema]);

  useEffect(() => {
    if (!isActive || !isReady) return;
    run();
  }, [isActive, isReady, status, run]);

  const setMockCount = useCallback((count: number) => {
    setCount(Math.max(1, Math.min(MOCK_MAX_COUNT, count)));
  }, []);

  const mock: MockState = {
    count: mockCount,
    schemaName: mockSchema?.name ?? null,
    setCount: setMockCount,
    setSchema,
  };

  return { format, output, error, isRunning, setFormat, mock };
}

function produce(
  client: DocumentClient,
  format: OutputFormat,
  mock: { count: number; schema: File | null },
): Promise<ConvertOutput> {
  if (format === 'schema') return client.inferSchema().then(toSchemaOutput);
  if (format === 'mock') return client.mock(mock.count, mock.schema);
  if (LANGUAGE_FORMATS.has(format)) return client.codegen(format as Language).then(toPlainOutput);
  return client.convert(format as ConvertFormat);
}

function toPlainOutput(text: string): ConvertOutput {
  return { text, losses: [], failure: null };
}

function toSchemaOutput(result: InferResult): ConvertOutput {
  return {
    text: JSON.stringify(result.schema, null, INDENT_SPACES),
    losses: result.isTruncated ? [{ kind: 'schemaTruncated', path: ROOT_PATH }] : [],
    failure: null,
  };
}
