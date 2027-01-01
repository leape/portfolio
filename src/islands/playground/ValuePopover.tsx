import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown } from '@leape/design-system/icons';
import { Icon } from '@leape/design-system/ui/icon';

type Props = {
  /** Attribute or property the value belongs to, e.g. `data-mode`. */
  name: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  /** Off until the island is hydrated. */
  disabled?: boolean | undefined;
};

/**
 * An attribute value in the code panel that opens a list of the other values (Input Lea
 * 21.12.2026). A listbox of its own: the design system's Popover has no option list, and its
 * Select is a form field, too large for a value within a line of code. The
 * trigger has aria-expanded, arrow keys, Home and End move through the options, Enter or
 * Space picks one, Escape and Tab close, and the focus returns to the trigger. Spans,
 * not a list, because the popover sits inside <pre>, which only allows phrasing content.
 */
export function ValuePopover({ name, value, options, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const listId = useId();

  const focusOption = (index: number) => {
    const count = options.length;
    optionRefs.current[(index + count) % count]?.focus();
  };

  useEffect(() => {
    if (!open) return;
    focusOption(Math.max(0, options.indexOf(value)));
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
    // Runs only when the popover opens.
  }, [open]);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };

  const pick = (option: string) => {
    onChange(option);
    close(true);
  };

  const onTriggerKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
    }
  };

  const onOptionKey = (event: KeyboardEvent, index: number) => {
    const moves: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: options.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      focusOption(moves[event.key]!);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pick(options[index]!);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === 'Tab') {
      close(false);
    }
  };

  return (
    <span
      className="code-value"
      ref={root}
      onBlur={(event) => {
        if (open && !root.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="code-value__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${name}: ${value}`}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onTriggerKey}
      >
        {value}
        <Icon as={ChevronDown} className="code-value__chevron" />
      </button>
      {open && (
        <span className="code-value__list" role="listbox" id={listId} aria-label={name}>
          {options.map((option, index) => (
            <span
              key={option}
              ref={(el) => {
                optionRefs.current[index] = el;
              }}
              role="option"
              aria-selected={option === value}
              tabIndex={-1}
              className="code-value__option"
              onClick={() => pick(option)}
              onKeyDown={(event) => onOptionKey(event, index)}
            >
              {option}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
