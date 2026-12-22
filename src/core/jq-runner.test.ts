import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { JqOutput } from './jq-engine';
import { isJqRequest } from './jq-protocol';
import type { JqRequest, JqResponse } from './jq-protocol';
import { JqRunner } from './jq-runner';
import type { JqWorkerLike } from './jq-runner';
import { JQ_TIMEOUT_MS } from './limits';

const OUTPUT: JqOutput = { text: '1', error: null, isTruncated: false, runMs: 1 };

class FakeJqWorker implements JqWorkerLike {
  readonly sent: JqRequest[] = [];
  isTerminated = false;
  onmessage: ((event: MessageEvent<JqResponse>) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;

  postMessage(message: JqRequest): void {
    this.sent.push(message);
  }

  terminate(): void {
    this.isTerminated = true;
  }

  reply(response: JqResponse): void {
    this.onmessage?.({ data: response } as MessageEvent<JqResponse>);
  }
}

function runnerWith(): { runner: JqRunner; workers: FakeJqWorker[] } {
  const workers: FakeJqWorker[] = [];
  const runner = new JqRunner(() => {
    const worker = new FakeJqWorker();
    workers.push(worker);
    return worker;
  });
  return { runner, workers };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('JqRunner', () => {
  it('no arranca el worker hasta la primera consulta y despues lo reutiliza', async () => {
    const { runner, workers } = runnerWith();
    expect(workers).toHaveLength(0);

    const first = runner.run('1', '.');
    workers[0]?.reply({ id: 0, ok: true, output: OUTPUT });
    await expect(first).resolves.toEqual(OUTPUT);

    const second = runner.run('1', '.');
    workers[0]?.reply({ id: 1, ok: true, output: OUTPUT });
    await expect(second).resolves.toEqual(OUTPUT);
    expect(workers).toHaveLength(1);
  });

  it('termina el worker si el programa no acaba a tiempo y arranca otro despues', async () => {
    const { runner, workers } = runnerWith();
    const endless = runner.run('1', 'repeat(.)');
    const failed = expect(endless).rejects.toThrow('jq-timeout');
    vi.advanceTimersByTime(JQ_TIMEOUT_MS);
    await failed;
    expect(workers[0]?.isTerminated).toBe(true);

    const next = runner.run('1', '.');
    workers[1]?.reply({ id: 1, ok: true, output: OUTPUT });
    await expect(next).resolves.toEqual(OUTPUT);
  });

  it('una consulta nueva cancela la que sigue en marcha', async () => {
    const { runner, workers } = runnerWith();
    const first = expect(runner.run('1', 'repeat(.)')).rejects.toThrow('jq-superseded');
    const second = runner.run('1', '.');
    await first;
    expect(workers[0]?.isTerminated).toBe(true);

    workers[1]?.reply({ id: 1, ok: true, output: OUTPUT });
    await expect(second).resolves.toEqual(OUTPUT);
  });

  it('descarta el worker cuando el motor aborta', async () => {
    const { runner, workers } = runnerWith();
    const run = expect(runner.run('1', '.')).rejects.toThrow('jq-crashed');
    workers[0]?.reply({ id: 0, ok: false });
    await run;
    expect(workers[0]?.isTerminated).toBe(true);
  });

  it('ignora la respuesta de una consulta anterior', async () => {
    const { runner, workers } = runnerWith();
    const run = runner.run('1', '.');
    workers[0]?.reply({ id: 99, ok: true, output: { ...OUTPUT, text: 'ajena' } });
    workers[0]?.reply({ id: 0, ok: true, output: OUTPUT });
    await expect(run).resolves.toEqual(OUTPUT);
  });
});

describe('isJqRequest', () => {
  it('solo acepta mensajes con la forma esperada', () => {
    expect(isJqRequest({ id: 1, text: '1', program: '.' })).toBe(true);
    expect(isJqRequest({ id: 1, text: '1' })).toBe(false);
    expect(isJqRequest({ id: '1', text: '1', program: '.' })).toBe(false);
    expect(isJqRequest(null)).toBe(false);
  });
});
