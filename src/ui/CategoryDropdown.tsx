import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';

interface CategoryDropdownProps {
  value: string;
  options: string[];
  onChange: (value: string) => void;
}

interface MenuCoords {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const formatCategoryLabel = (cat: string): string =>
  cat === 'All' ? 'All Categories' : cat;

/**
 * Monochrome TWOONG STUDIO category dropdown replacing the OS-native `<select>`
 * so desktop and mobile browsers (Android/iOS/Windows) render an identical editorial menu.
 */
const CategoryDropdown: React.FC<CategoryDropdownProps> = ({
  value,
  options,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(() =>
    Math.max(0, options.indexOf(value))
  );
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();

  const updateCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return false;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth || 360;
    const vh = window.innerHeight || 640;

    if (rect.bottom < 0 || rect.top > vh) {
      return false;
    }

    const menuWidth = Math.min(Math.max(rect.width, 210), vw - 24);
    const left = Math.max(12, Math.min(rect.left, vw - menuWidth - 12));
    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;

    if (openUpward) {
      setCoords({
        left,
        width: menuWidth,
        bottom: Math.max(12, vh - rect.top + 6),
        maxHeight: Math.min(420, Math.max(140, spaceAbove - 6)),
      });
    } else {
      setCoords({
        left,
        width: menuWidth,
        top: Math.max(12, rect.bottom + 6),
        maxHeight: Math.min(420, Math.max(140, spaceBelow - 6)),
      });
    }
    return true;
  }, []);

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }, []);

  const openMenu = useCallback(
    (initialIdx?: number) => {
      if (!updateCoords()) return;
      const selectedIdx = options.indexOf(value);
      const nextIdx =
        typeof initialIdx === 'number'
          ? Math.max(0, Math.min(options.length - 1, initialIdx))
          : selectedIdx >= 0
          ? selectedIdx
          : 0;
      setHighlightedIndex(nextIdx);
      setIsOpen(true);
    },
    [options, updateCoords, value]
  );

  const selectOption = useCallback(
    (opt: string, restoreFocus = false) => {
      onChange(opt);
      closeMenu(restoreFocus);
    },
    [onChange, closeMenu]
  );

  // Sync position on scroll / resize and close if trigger scrolls out of view
  useEffect(() => {
    if (!isOpen) return;

    let rafId = 0;
    const syncPosition = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        if (!updateCoords()) {
          setIsOpen(false);
        }
      });
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
      } else if (e.key === 'Tab') {
        setIsOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          options.length === 0 ? 0 : (prev + 1) % options.length
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          options.length === 0 ? 0 : (prev - 1 + options.length) % options.length
        );
      } else if (e.key === 'Home') {
        e.preventDefault();
        setHighlightedIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setHighlightedIndex(Math.max(0, options.length - 1));
      } else if (e.key === 'Enter' || e.key === ' ') {
        const activeInside =
          document.activeElement === triggerRef.current ||
          menuRef.current?.contains(document.activeElement);
        if (activeInside && options[highlightedIndex] !== undefined) {
          e.preventDefault();
          selectOption(options[highlightedIndex], true);
        }
      }
    };

    window.addEventListener('resize', syncPosition, { passive: true });
    window.addEventListener('scroll', syncPosition, { passive: true, capture: true });
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncPosition);
      window.removeEventListener('scroll', syncPosition, { capture: true });
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, options, highlightedIndex, updateCoords, closeMenu, selectOption]);

  // Keep highlighted option scrolled cleanly into view inside the popover
  useEffect(() => {
    if (!isOpen) return;
    const targetBtn = optionRefs.current[highlightedIndex];
    if (targetBtn && typeof targetBtn.scrollIntoView === 'function') {
      targetBtn.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, highlightedIndex]);

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (isOpen) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const idx = options.indexOf(value);
      openMenu(idx >= 0 ? Math.min(options.length - 1, idx + 1) : 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const idx = options.indexOf(value);
      openMenu(idx > 0 ? idx - 1 : Math.max(0, options.length - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openMenu();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-category-trigger="true"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-label="Filter works by category"
        onClick={() => (isOpen ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`flex-1 min-w-0 sm:flex-none inline-flex items-center justify-between gap-2 rounded-lg text-neutral-900 border px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[10.5px] sm:text-[11px] font-mono-tech uppercase tracking-[0.06em] sm:tracking-[0.1em] transition-colors cursor-pointer focus:outline-none focus-visible:border-neutral-950 ${
          isOpen
            ? 'bg-white border-neutral-950'
            : 'bg-[#F4F4F2] border-black/8 hover:border-neutral-950'
        }`}
      >
        <span className="truncate text-left">{formatCategoryLabel(value)}</span>
        <svg
          className={`w-3 h-3 shrink-0 text-neutral-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-neutral-950' : ''
          }`}
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M2.5 4.5L6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {isOpen &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label="Filter works by category"
            data-category-menu="true"
            style={{
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              maxHeight: `${coords.maxHeight}px`,
            }}
            className="fixed z-[140] rounded-[10px] bg-white border border-black/12 shadow-[0_16px_40px_rgba(0,0,0,0.14)] p-1.5 overflow-y-auto overscroll-contain animate-dropdown-in"
          >
            {options.map((cat, idx) => {
              const isSelected = cat === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={cat}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => selectOption(cat, false)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 sm:py-2 rounded-[7px] text-[11px] font-mono-tech uppercase tracking-[0.08em] text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#0A0A0B] text-white font-medium'
                      : isHighlighted
                      ? 'bg-[#F4F4F2] text-[#0A0A0B]'
                      : 'text-neutral-700 hover:bg-[#F4F4F2] hover:text-[#0A0A0B]'
                  }`}
                >
                  <span className="truncate">{formatCategoryLabel(cat)}</span>
                  {isSelected && (
                    <svg
                      className="w-3.5 h-3.5 shrink-0 text-white"
                      viewBox="0 0 14 14"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      <path
                        d="M2.8 7.4L5.6 10.2L11.2 4.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
};

export default React.memo(CategoryDropdown);
