/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { BranchReport } from '../core/branches';
import { CATALOGUE, MessagesContext } from '../lib/i18n';
import type { Locale } from '../lib/i18n';
import { StatsPanel } from './StatsPanel';
import { Toolbar } from './Toolbar';

function inLocale(locale: Locale, node: ReactNode) {
  return <MessagesContext.Provider value={CATALOGUE[locale]}>{node}</MessagesContext.Provider>;
}

function handlers() {
  return {
    onFormat: vi.fn(),
    onMinify: vi.fn(),
    onSortKeys: vi.fn(),
    onEscape: vi.fn(),
    onUnescape: vi.fn(),
    onShare: vi.fn(),
  };
}

describe('Toolbar', () => {
  afterEach(() => {
    cleanup();
  });

  it('llama al manejador de cada accion', () => {
    const spies = handlers();
    render(inLocale('es', <Toolbar isDisabled={false} canUnescape {...spies} />));

    fireEvent.click(screen.getByText('Formatear'));
    fireEvent.click(screen.getByText('Minificar'));
    fireEvent.click(screen.getByText('Ordenar claves'));
    fireEvent.click(screen.getByText('Escapar'));
    fireEvent.click(screen.getByText('Desescapar'));
    fireEvent.click(screen.getByText('Compartir enlace'));

    expect(spies.onFormat).toHaveBeenCalledOnce();
    expect(spies.onMinify).toHaveBeenCalledOnce();
    expect(spies.onSortKeys).toHaveBeenCalledOnce();
    expect(spies.onEscape).toHaveBeenCalledOnce();
    expect(spies.onUnescape).toHaveBeenCalledOnce();
    expect(spies.onShare).toHaveBeenCalledOnce();
  });

  it('permite desescapar aunque el texto no sea todavia un documento', () => {
    const spies = handlers();
    render(inLocale('es', <Toolbar isDisabled canUnescape {...spies} />));

    fireEvent.click(screen.getByText('Desescapar'));

    expect(spies.onUnescape).toHaveBeenCalledOnce();
  });

  it('deshabilitado no dispara nada', () => {
    const spies = handlers();
    render(inLocale('es', <Toolbar isDisabled canUnescape={false} {...spies} />));

    fireEvent.click(screen.getByText('Formatear'));

    expect(screen.getByText('Formatear').hasAttribute('disabled')).toBe(true);
    expect(spies.onFormat).not.toHaveBeenCalled();
  });

  it('con el catalogo en ingles pinta las etiquetas en ingles', () => {
    const spies = handlers();
    render(inLocale('en', <Toolbar isDisabled={false} canUnescape {...spies} />));

    fireEvent.click(screen.getByText('Format'));

    expect(spies.onFormat).toHaveBeenCalledOnce();
    expect(screen.queryByText('Formatear')).toBeNull();
  });

  it('anuncia los atajos en el titulo', () => {
    render(inLocale('es', <Toolbar isDisabled={false} canUnescape {...handlers()} />));
    expect(screen.getByText('Formatear').getAttribute('title')).toContain('Shift + F');
  });
});

const NO_SIZES: BranchReport = { branches: [], hiddenCount: 0 };

describe('StatsPanel', () => {
  afterEach(() => {
    cleanup();
  });

  it('pinta los seis tipos con su recuento', () => {
    render(
      inLocale(
        'es',
        <StatsPanel
          onReveal={vi.fn()}
          report={{
            stats: {
              nodes: 10,
              maxDepth: 3,
              scanMs: 1,
              kinds: { object: 2, array: 1, string: 4, number: 2, boolean: 1, null: 0 },
            },
            sizes: NO_SIZES,
          }}
        />,
      ),
    );

    expect(screen.getByText('objetos')).toBeDefined();
    expect(screen.getByText('cadenas')).toBeDefined();
    expect(screen.getByText('4')).toBeDefined();
    expect(screen.getByText('0')).toBeDefined();
  });

  it('la barra mas larga corresponde al tipo mas frecuente', () => {
    const { container } = render(
      inLocale(
        'es',
        <StatsPanel
          onReveal={vi.fn()}
          report={{
            stats: {
              nodes: 10,
              maxDepth: 1,
              scanMs: 1,
              kinds: { object: 1, array: 0, string: 10, number: 0, boolean: 0, null: 0 },
            },
            sizes: NO_SIZES,
          }}
        />,
      ),
    );

    const fills = [...container.querySelectorAll('.stats__fill')].map(
      (el) => (el as HTMLElement).style.width,
    );
    expect(fills).toContain('100%');
    expect(fills).toContain('0%');
  });

  it('muestra el tamaño de cada rama y lleva a ella', () => {
    const onReveal = vi.fn();
    const sizes: BranchReport = {
      branches: [{ path: '$.items', kind: 'array', chars: 2048, share: 0.8, isGroup: false }],
      hiddenCount: 3,
    };
    const kinds = { object: 1, array: 1, string: 0, number: 0, boolean: 0, null: 0 };
    const stats = { nodes: 2, maxDepth: 1, scanMs: 1, kinds };
    render(inLocale('es', <StatsPanel onReveal={onReveal} report={{ stats, sizes }} />));

    fireEvent.click(screen.getByText('$.items'));

    expect(onReveal).toHaveBeenCalledWith(sizes.branches[0]);
    expect(screen.getByText('2.0 KB · 80.0%')).toBeDefined();
    expect(screen.getByText('3 más')).toBeDefined();
  });
});
