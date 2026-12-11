import { useRef } from 'react'; // Throttling wheel navigation

// CONSTANTS
// Vertical layout measured from the category row, as on the PS3: earlier items ride above the row,
// the selected one sits right under it and the rest follow below
const SELECTED_OFFSET = 70; // Pixels from the row center to the top of the selected item
const SELECTED_HEIGHT = 140; // Selected row height (the PS3 uses 128 px icons at 720p)
const ROW_BELOW = 76; // Distance between items after the selection
const ROW_ABOVE = 68; // Distance between items before the selection
const ABOVE_START = -150; // Top of the first item above the row, clear of the category labels
const VISIBLE_ABOVE = 2; // Items before the selection still shown
const VISIBLE_BELOW = 6; // Items after the selection still shown
const WHEEL_COOLDOWN_MS = 120; // One step per wheel flick

// TYPES
export type MenuItem = {
  key: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode; // Rendered at the size the list gives through CSS
};

type MenuListProps = {
  items: MenuItem[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  onActivate: (index: number) => void;
  label: string; // Accessible name of the list
};

// FUNCTIONS
// Vertical position of an item relative to the category row
function itemY(offset: number): number {
  if (offset === 0) {
    return SELECTED_OFFSET;
  }

  if (offset > 0) {
    return SELECTED_OFFSET + SELECTED_HEIGHT + (offset - 1) * ROW_BELOW;
  }

  return ABOVE_START + (offset + 1) * ROW_ABOVE;
}

// Whether an item is close enough to the selection to be drawn
function isVisible(offset: number): boolean {
  return offset >= -VISIBLE_ABOVE && offset <= VISIBLE_BELOW;
}

// Where an item sits relative to the selection, for styling
function sideOf(offset: number): string {
  if (offset === 0) {
    return 'selected';
  }

  return offset < 0 ? 'above' : 'below';
}

// ENTRY POINT
// Vertical column of items crossing the category row; the selected one grows and glows
export function MenuList({ items, selectedIndex, onSelect, onActivate, label }: MenuListProps) {
  const lastWheel = useRef(0);

  // The mouse wheel moves the selection one item at a time
  function handleWheel(event: React.WheelEvent) {
    const now = performance.now();

    if (now - lastWheel.current < WHEEL_COOLDOWN_MS || event.deltaY === 0) {
      return;
    }

    lastWheel.current = now;

    const next = selectedIndex + Math.sign(event.deltaY);

    if (next >= 0 && next < items.length) {
      onSelect(next);
    }
  }

  return (
    <ul className="menu-list" aria-label={label} onWheel={handleWheel}>
      {items.map((item, index) => {
        const offset = index - selectedIndex;
        const visible = isVisible(offset);

        return (
          <li
            key={item.key}
            className="menu-row"
            data-side={sideOf(offset)}
            data-hidden={visible ? undefined : 'true'}
            style={{ transform: `translateY(${itemY(offset)}px)` }}
          >
            <button
              type="button"
              className="menu-item"
              aria-current={offset === 0 ? 'true' : undefined}
              tabIndex={visible ? undefined : -1}
              onClick={() => onSelect(index)}
              onDoubleClick={() => onActivate(index)}
            >
              <span className="menu-item-icon">{item.icon}</span>
              <span className="menu-item-text">
                <span className="menu-item-title">{item.title}</span>
                {item.subtitle && <span className="menu-item-subtitle">{item.subtitle}</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
