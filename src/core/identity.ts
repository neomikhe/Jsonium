import { isPlainRecord, kindOf } from './json-value';

export function identitiesOf(items: readonly unknown[], arrayKey: string): string[] {
  const own = items.map((item) => ownIdentity(item, arrayKey));
  const reserved = new Set(own);
  const taken = new Set<string>();
  return own.map((id, index) => {
    const identity = id === null || taken.has(id) ? freePosition(index, reserved) : id;
    taken.add(identity);
    return identity;
  });
}

function ownIdentity(item: unknown, arrayKey: string): string | null {
  if (!isPlainRecord(item)) return null;
  const value = item[arrayKey];
  return isUsableId(value) ? String(value) : null;
}

function freePosition(index: number, reserved: ReadonlySet<string | null>): string {
  let position = `#${index.toString()}`;
  while (reserved.has(position)) position = `#${position}`;
  return position;
}

function isUsableId(value: unknown): value is string | number | boolean {
  const kind = kindOf(value);
  return kind === 'string' || kind === 'number' || kind === 'boolean';
}
