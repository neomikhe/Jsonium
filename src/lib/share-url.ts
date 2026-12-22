import { SHARE_MAX_CHARS } from '../core/limits';

const PREFIX = '#d=';
const COMPRESSION = 'deflate-raw';

export type ShareFailure = 'empty' | 'tooLarge';

export interface ShareResult {
  hash: string | null;
  failure: ShareFailure | null;
}

export async function encodeShare(text: string): Promise<ShareResult> {
  if (text.trim() === '') return { hash: null, failure: 'empty' };
  if (text.length > SHARE_MAX_CHARS) return { hash: null, failure: 'tooLarge' };
  const packed = new Blob([text]).stream().pipeThrough(new CompressionStream(COMPRESSION));
  const bytes = new Uint8Array(await new Response(packed).arrayBuffer());
  return { hash: `${PREFIX}${toBase64Url(bytes)}`, failure: null };
}

export async function decodeShare(hash: string): Promise<string | null> {
  if (!hash.startsWith(PREFIX)) return null;
  try {
    return await inflate(fromBase64Url(hash.slice(PREFIX.length)));
  } catch {
    return null;
  }
}

// Un enlace de pocos kB puede expandirse a gigabytes: se lee por partes y se corta en el límite
async function inflate(bytes: Uint8Array<ArrayBuffer>): Promise<string | null> {
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream(COMPRESSION))
    .pipeThrough(new TextDecoderStream())
    .getReader();
  let text = '';
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    text += part.value;
    if (text.length <= SHARE_MAX_CHARS) continue;
    await reader.cancel();
    return null;
  }
  return text === '' ? null : text;
}

function toBase64Url(bytes: Uint8Array): string {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(encoded: string): Uint8Array<ArrayBuffer> {
  const binary = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
