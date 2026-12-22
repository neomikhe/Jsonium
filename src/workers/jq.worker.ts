import { evaluateJq } from '../core/jq-engine';
import { isJqRequest } from '../core/jq-protocol';
import type { JqResponse } from '../core/jq-protocol';

interface WorkerScope {
  postMessage: (message: JqResponse) => void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
}

const scope = globalThis as unknown as WorkerScope;

scope.onmessage = (event: MessageEvent<unknown>) => {
  const request: unknown = event.data;
  if (!isJqRequest(request)) return;
  const { id, text, program } = request;
  evaluateJq(text, program)
    .then((output) => {
      scope.postMessage({ id, ok: true, output });
    })
    .catch(() => {
      scope.postMessage({ id, ok: false });
    });
};
