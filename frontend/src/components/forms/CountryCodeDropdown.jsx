import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, Check, X } from 'lucide-react';
import { COUNTRY_CODES } from '../../constants/countryCodes';
import './CountryCodeDropdown.css';

function normalizeSearch(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function CountryCodeDropdown({ value, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedCountry = useMemo(
    () => COUNTRY_CODES.find((c) => c.code === value) || COUNTRY_CODES[0],
    [value]
  );

  const filteredCountries = useMemo(() => {
    const q = normalizeSearch(search);
    if (!q) return COUNTRY_CODES;
    const digitsQuery = q.replace(/^\+/, '');
    return COUNTRY_CODES.filter((c) => {
      const nameNorm = normalizeSearch(c.name);
      const codeNorm = c.code.toLowerCase();
      return (
        nameNorm.includes(q) ||
        codeNorm.includes(q) ||
        codeNorm.replace(/^\+/, '').includes(digitsQuery)
      );
    });
  }, [search]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (code) => {
    onChange(code);
    setIsOpen(false);
    setSearch('');
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredCountries.length > 0) {
        handleSelect(filteredCountries[0].code);
      }
    }
  };

  return (
    <div className="country-ddi-dropdown" ref={wrapperRef}>
      <button
        type="button"
        className={`country-ddi-trigger ${isOpen ? 'open' : ''}`}
        value={selectedCountry.code}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Código do país ${selectedCountry.name} ${selectedCountry.code}`}
        data-testid="ddi-select"
      >
        <span className="country-ddi-flag">{selectedCountry.flag}</span>
        <span className="country-ddi-code">{selectedCountry.code}</span>
        <ChevronDown size={14} className={`country-ddi-chevron ${isOpen ? 'rotated' : ''}`} />
      </button>

      {isOpen && (
        <div className="country-ddi-popover" role="listbox" data-testid="ddi-popover">
          <div className="country-ddi-search-box">
            <Search size={13} className="country-ddi-search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              name="public_form_ddi_search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Buscar país ou DDI..."
              autoComplete="off"
              data-lpignore="true"
              className="country-ddi-search-input"
              data-testid="ddi-search-input"
            />
            {search && (
              <button
                type="button"
                className="country-ddi-clear-btn"
                onClick={() => setSearch('')}
                aria-label="Limpar busca de DDI"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="country-ddi-list" data-testid="ddi-options-list">
            {filteredCountries.length === 0 ? (
              <div className="country-ddi-empty">Nenhum país encontrado</div>
            ) : (
              filteredCountries.map((c) => {
                const isSelected = c.code === selectedCountry.code;
                return (
                  <button
                    key={c.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`country-ddi-option ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelect(c.code)}
                    data-testid={`ddi-option-${c.code}`}
                  >
                    <span className="country-ddi-opt-flag">{c.flag}</span>
                    <span className="country-ddi-opt-name">{c.name}</span>
                    <span className="country-ddi-opt-code">{c.code}</span>
                    {isSelected && <Check size={13} className="country-ddi-opt-check" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
