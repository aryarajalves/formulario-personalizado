import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import CountryCodeDropdown from './CountryCodeDropdown';

describe('CountryCodeDropdown', () => {
  it('opens compact searchable popover, filters by country name or code and selects option', () => {
    const onChange = vi.fn();
    render(<CountryCodeDropdown value="+55" onChange={onChange} />);

    const trigger = screen.getByTestId('ddi-select');
    expect(trigger.value).toBe('+55');
    expect(screen.queryByTestId('ddi-popover')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByTestId('ddi-popover')).toBeInTheDocument();

    const searchInput = screen.getByTestId('ddi-search-input');
    expect(searchInput).toHaveAttribute('autocomplete', 'off');

    // Filtra sem acento por "colombia"
    fireEvent.change(searchInput, { target: { value: 'colombia' } });
    expect(screen.getByTestId('ddi-option-+57')).toBeInTheDocument();
    expect(screen.queryByTestId('ddi-option-+55')).not.toBeInTheDocument();

    // Seleciona via Enter
    fireEvent.keyDown(searchInput, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('+57');
    expect(screen.queryByTestId('ddi-popover')).not.toBeInTheDocument();
  });

  it('filters by numeric DDI code and closes on Escape', () => {
    const onChange = vi.fn();
    render(<CountryCodeDropdown value="+55" onChange={onChange} />);

    fireEvent.click(screen.getByTestId('ddi-select'));
    const searchInput = screen.getByTestId('ddi-search-input');

    fireEvent.change(searchInput, { target: { value: '351' } });
    expect(screen.getByTestId('ddi-option-+351')).toBeInTheDocument();
    expect(screen.queryByTestId('ddi-option-+1')).not.toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('ddi-popover')).not.toBeInTheDocument();
  });
});
