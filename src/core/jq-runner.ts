import { DocumentFailure } from './failure';
import type { FailureCode } from './failure';
import type { JqOutput } from './jq-engine';
import type { JqRequest, JqResponse } from './jq-protocol';
import { JQ_TIMEOUT_MS } from './limits';

export interface JqWorkerLike {
  postMessage: (message: JqRequest) => void;
  terminate: () => void;
  onmessage: ((event: MessageEvent<JqResponse>) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

interface ActiveRun {
  id: number;
  timer: ReturnType<typeof setTimeout>;
  resolve: (output: JqOutput) => void;
  reject: (cause: DocumentFailure) => void;
}

export class JqRunner {
  private worker: JqWorkerLike | null = null;
  private active: ActiveRun | null = null;
  private nextId = 0;

  constructor(private readonly spawn: () => JqWorkerLike) {}

  run(text: string, program: string): Promise<JqOutput> {
    this.abort('jq-superseded');
    const worker = (this.worker ??= this.start());
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.abort('jq-timeout');
      }, JQ_TIMEOUT_MS);
      this.active = { id, timer, resolve, reject };
      worker.postMessage({ id, text, program });
    });
  }

  private start(): JqWorkerLike {
    const worker = this.spawn();
    worker.onmessage = (event) => {
      this.settle(event.data);
    };
    worker.onerror = () => {
      this.abort('jq-crashed');
    };
    return worker;
  }

  private settle(response: JqResponse): void {
    if (this.active?.id !== response.id) return;
    if (response.ok) this.release()?.resolve(response.output);
    else this.abort('jq-crashed');
  }

  // jq se ejecuta en una sola llamada síncrona: la única forma de pararlo es terminar su worker
  private abort(code: FailureCode): void {
    const run = this.release();
    if (run === null) return;
    this.worker?.terminate();
    this.worker = null;
    run.reject(new DocumentFailure(code));
  }

  private release(): ActiveRun | null {
    const run = this.active;
    this.active = null;
    if (run !== null) clearTimeout(run.timer);
    return run;
  }
}
