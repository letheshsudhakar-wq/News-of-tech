"use client";

import { CategoryId, CategoryItem } from "@/lib/types";

interface CategoryNavigationProps {
  categories: CategoryItem[];
  activeCategory: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
}

export function CategoryNavigation({
  categories,
  activeCategory,
  onSelectCategory,
}: CategoryNavigationProps) {
  return (
    <nav
      aria-label="Primary news categories"
      className="border-b border-divider bg-paper"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <ul className="no-scrollbar flex items-center gap-1 overflow-x-auto py-2.5 sm:justify-center sm:gap-2">
          {categories.map((cat) => {
            const isActive = cat.id === activeCategory;
            return (
              <li key={cat.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:text-[13px] ${
                    isActive
                      ? "bg-ink text-paper"
                      : "text-ink-muted hover:bg-paper-secondary hover:text-ink"
                  }`}
                >
                  {cat.label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
