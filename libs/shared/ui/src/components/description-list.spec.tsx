import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DescriptionItem, DescriptionList } from './description-list';

// Pairs of a label and a value, as a notice lists them (specs/004-bibliographic-enrichment/
// design-brief.md §3): the markup ties each value to its label, whatever the width.
describe('DescriptionList', () => {
  it('ties each value to its label', () => {
    render(
      <DescriptionList>
        <DescriptionItem label="Éditeur">Nathan, 2021</DescriptionItem>
        <DescriptionItem label="Format">115 pages</DescriptionItem>
      </DescriptionList>,
    );

    expect(screen.getAllByRole('term').map((term) => term.textContent)).toStrictEqual([
      'Éditeur',
      'Format',
    ]);
    expect(screen.getAllByRole('definition').map((value) => value.textContent)).toStrictEqual([
      'Nathan, 2021',
      '115 pages',
    ]);
  });

  // At 200 % text size a label and its value no longer fit side by side: the value goes under it.
  it('lets a value go under its label, and a long one wrap', () => {
    render(
      <DescriptionList>
        <DescriptionItem label="Éditeur">Nathan</DescriptionItem>
      </DescriptionList>,
    );

    const value = screen.getByRole('definition');
    expect(value.parentElement?.className).toContain('flex-wrap');
    expect(value.className).toContain('wrap-anywhere');
  });
});
