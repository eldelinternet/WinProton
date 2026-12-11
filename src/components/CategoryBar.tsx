import type { Icon } from '@phosphor-icons/react'; // Type of a Phosphor icon component

// TYPES
export type Category<Key extends string> = {
  key: Key;
  label: string;
  icon: Icon;
};

type CategoryBarProps<Key extends string> = {
  categories: Category<Key>[];
  selected: Key;
  onSelect: (key: Key) => void;
};

// ENTRY POINT
// Horizontal row of categories; the row slides so the selected one stays above the item column
export function CategoryBar<Key extends string>({ categories, selected, onSelect }: CategoryBarProps<Key>) {
  const selectedIndex = categories.findIndex((category) => category.key === selected);

  return (
    <nav className="categories" aria-label="Categorías" style={{ '--category-index': selectedIndex } as React.CSSProperties}>
      {categories.map((category) => {
        const CategoryIcon = category.icon;
        const isSelected = category.key === selected;

        return (
          <button
            key={category.key}
            type="button"
            className="category"
            aria-current={isSelected ? 'page' : undefined}
            onClick={() => onSelect(category.key)}
          >
            <CategoryIcon className="category-icon" weight={isSelected ? 'regular' : 'light'} aria-hidden="true" />
            <span className="category-label">{category.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
