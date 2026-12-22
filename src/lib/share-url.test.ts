import { describe, expect, it } from 'vitest';
import { SHARE_MAX_CHARS } from '../core/limits';
import { decodeShare, encodeShare } from './share-url';

describe('share-url', () => {
  it('hace ida y vuelta conservando el texto', async () => {
    const text = JSON.stringify({ a: 1, b: ['x', null, true] }, null, 2);
    const { hash } = await encodeShare(text);

    expect(hash).not.toBeNull();
    expect(await decodeShare(hash ?? '')).toBe(text);
  });

  it('conserva acentos y emoji', async () => {
    const text = '{"saludo":"acentos áéí y emoji \u2728"}';
    const { hash } = await encodeShare(text);
    expect(await decodeShare(hash ?? '')).toBe(text);
  });

  it('comprime de verdad', async () => {
    const text = JSON.stringify(
      Array.from({ length: 200 }, (_, i) => ({ id: i, nombre: `usuario ${i}`, activo: true })),
    );
    const { hash } = await encodeShare(text);
    expect((hash ?? '').length).toBeLessThan(text.length);
  });

  it('produce un hash apto para una URL', async () => {
    const { hash } = await encodeShare('{"a":1}');
    expect(hash).toMatch(/^#d=[A-Za-z0-9_-]+$/);
  });

  it('rechaza el texto vacio', async () => {
    expect((await encodeShare('   ')).hash).toBeNull();
    expect((await encodeShare('   ')).failure).toBe('empty');
  });

  it('rechaza lo que no cabe en una URL', async () => {
    const huge = 'x'.repeat(SHARE_MAX_CHARS + 1);
    expect((await encodeShare(huge)).hash).toBeNull();
    expect((await encodeShare(huge)).failure).toBe('tooLarge');
  });

  it('ignora hashes ajenos o corruptos', async () => {
    expect(await decodeShare('')).toBeNull();
    expect(await decodeShare('#otracosa')).toBeNull();
    expect(await decodeShare('#d=')).toBeNull();
    expect(await decodeShare('#d=!!!basura!!!')).toBeNull();
  });

  it('no expande un enlace por encima del limite', async () => {
    const bomb = new Blob(['a'.repeat(SHARE_MAX_CHARS * 50)])
      .stream()
      .pipeThrough(new CompressionStream('deflate-raw'));
    const bytes = new Uint8Array(await new Response(bomb).arrayBuffer());
    const payload = btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_');
    expect(payload.length).toBeLessThan(20_000);
    expect(await decodeShare(`#d=${payload}`)).toBeNull();
  });
});
