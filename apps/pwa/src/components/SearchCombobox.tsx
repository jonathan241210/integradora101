import { Field } from '@arca/ui';
import { useEffect, useId, useRef, useState } from 'react';

type SearchOption = { value: string; label: string };

type SearchComboboxProps = {
  label: string;
  name: string;
  options: SearchOption[];
  placeholder: string;
  noResultsText: string;
  disabled?: boolean;
  onSelect?: (value: string | null) => void;
};

function normalizeSearch(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim();
}

export function SearchCombobox({
  label, name, options, placeholder, noResultsText, disabled, onSelect,
}: SearchComboboxProps) {
  const [search, setSearch] = useState('');
  const [selectedValue, setSelectedValue] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchId = useId();
  const listId = `${searchId}-list`;
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const form = searchRef.current?.form;
    const reset = () => {
      setSearch('');
      setSelectedValue('');
      setOpen(false);
      setActiveIndex(-1);
    };
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, []);

  const selected = options.find((option) => option.value === selectedValue);
  const term = selected ? '' : normalizeSearch(search);
  const matches = options.filter((option) => normalizeSearch(option.label).includes(term));
  const activeOption = open ? matches[activeIndex] : undefined;
  const optionId = (option: SearchOption) => `${listId}-${option.value}`;

  useEffect(() => {
    searchRef.current?.setCustomValidity(
      search && !selected ? 'Elige una opción de la lista.' : '',
    );
  }, [search, selected?.value]);

  useEffect(() => {
    if (activeOption) {
      document.getElementById(`${listId}-${activeOption.value}`)?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [listId, activeOption?.value]);

  function selectOption(option: SearchOption) {
    setSelectedValue(option.value);
    setSearch(option.label);
    setOpen(false);
    setActiveIndex(-1);
    onSelect?.(option.value);
  }

  return (
    <div className="search-combobox">
      <Field
        ref={searchRef}
        id={searchId}
        label={label}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={activeOption && optionId(activeOption)}
        placeholder={placeholder}
        disabled={disabled}
        required
        value={search}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setActiveIndex(-1);
        }}
        onChange={(event) => {
          setSearch(event.target.value);
          setOpen(true);
          setActiveIndex(0);
          if (selectedValue) {
            setSelectedValue('');
            onSelect?.(null);
          }
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const direction = event.key === 'ArrowDown' ? 1 : -1;
            setOpen(true);
            setActiveIndex((index) => Math.max(0, Math.min(matches.length - 1, index + direction)));
          } else if (event.key === 'Enter' && open) {
            event.preventDefault();
            if (activeOption) selectOption(activeOption);
          } else if (event.key === 'Escape' && open) {
            event.preventDefault();
            setOpen(false);
            setActiveIndex(-1);
          }
        }}
      />
      <input type="hidden" name={name} value={selected?.value ?? ''} />
      <div className="search-combobox-popup" hidden={!open}>
        <ul id={listId} role="listbox" aria-label={label}>
          {open && matches.map((option) => (
            <li
              id={optionId(option)}
              key={option.value}
              role="option"
              aria-selected={activeOption?.value === option.value}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectOption(option)}
            >
              {option.label}
            </li>
          ))}
        </ul>
        {open && term && options.length > 0 && matches.length === 0 && (
          <p role="status">{noResultsText}</p>
        )}
      </div>
    </div>
  );
}
