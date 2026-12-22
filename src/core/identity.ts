import { isPlainRecord, kindOf } from './json-value';

export function identitiesOf(items: readonly unknown[], arrayKey: string): string[] {
  const taken = new Set<string>();
  return items.map((item, index) => {
    const own = ownIdentity(item, arrayKey);
    const identity = own === null || taken.has(own) ? positional(index) : own;
    taken.add(identity);
    return identity;
  });
}

function ownIdentity(item: unknown, arrayKey: string): string | null {
  if (!isPlainRecord(item)) return null;
  const value = item[arrayKey];
  return isUsableId(value) ? String(value) : null;
}

function positional(index: number): string {
  return `#${index.toString()}`;
}

function isUsableId(value: unknown): value is string | number | boolean {
  const kind = kindOf(value);
  return kind === 'string' || kind === 'number' || kind === 'boolean';
}
