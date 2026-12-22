import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export interface ContextMenuItem {
  id: string;
  label: string;
  danger?: boolean;
  onSelect: () => void;
}

interface MenuState {
  x: number;
  y: number;
  items: ContextMenuItem[];
  fixedItems: ContextMenuItem[];
}

interface ContextMenuContextValue {
  openMenu: (
    event: React.MouseEvent,
    items: ContextMenuItem[],
    fixedItems?: ContextMenuItem[],
  ) => void;
  closeMenu: () => void;
}

const ContextMenuContext = createContext<ContextMenuContextValue | null>(null);

export function ContextMenuProvider({
  children,
  defaultFixedItems = [],
}: {
  children: ReactNode;
  defaultFixedItems?: ContextMenuItem[];
}) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const closeMenu = useCallback(() => {
    setMenu(null);
  }, []);

  const showAt = useCallback(
    (clientX: number, clientY: number, items: ContextMenuItem[], fixedItems: ContextMenuItem[]) => {
      if (items.length === 0 && fixedItems.length === 0) {
        return;
      }
      const estimatedWidth = 236;
      const estimatedHeight =
        (items.length + fixedItems.length) * 34 + (fixedItems.length > 0 ? 18 : 10);
      const maxX = Math.max(8, window.innerWidth - estimatedWidth - 8);
      const maxY = Math.max(8, window.innerHeight - estimatedHeight - 8);
      setFocusIndex(0);
      setMenu({
        x: Math.min(Math.max(8, clientX), maxX),
        y: Math.min(Math.max(8, clientY), maxY),
        items,
        fixedItems,
      });
    },
    [],
  );

  const openMenu = useCallback(
    (event: React.MouseEvent, items: ContextMenuItem[], fixedItems?: ContextMenuItem[]) => {
      event.preventDefault();
      event.stopPropagation();
      showAt(event.clientX, event.clientY, items, fixedItems ?? defaultFixedItems);
    },
    [defaultFixedItems, showAt],
  );

  useEffect(() => {
    function handleGlobalContextMenu(event: MouseEvent) {
      if (event.defaultPrevented || defaultFixedItems.length === 0) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest("input, textarea, [contenteditable='true']") !== null
      ) {
        return;
      }
      event.preventDefault();
      showAt(event.clientX, event.clientY, [], defaultFixedItems);
    }

    window.addEventListener("contextmenu", handleGlobalContextMenu);
    return () => window.removeEventListener("contextmenu", handleGlobalContextMenu);
  }, [defaultFixedItems, showAt]);

  useEffect(() => {
    if (menu === null) {
      return;
    }
    const allItems = [...menu.items, ...menu.fixedItems];

    function handleMouseDown(event: MouseEvent) {
      if (
        containerRef.current !== null &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        closeMenu();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setFocusIndex((prev) => (allItems.length === 0 ? 0 : (prev + 1) % allItems.length));
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setFocusIndex((prev) =>
          allItems.length === 0 ? 0 : (prev - 1 + allItems.length) % allItems.length,
        );
        return;
      }
      if (event.key === "Enter") {
        const chosen = allItems[focusIndex];
        if (chosen !== undefined) {
          event.preventDefault();
          closeMenu();
          chosen.onSelect();
        }
      }
    }

    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", closeMenu, true);
    return () => {
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", closeMenu, true);
    };
  }, [menu, focusIndex, closeMenu]);

  return (
    <ContextMenuContext.Provider value={{ openMenu, closeMenu }}>
      {children}
      {menu !== null && (
        <div
          ref={containerRef}
          role="menu"
          className="anim-pop-in fixed z-50 min-w-[224px] rounded-lg border border-[#e5e7eb] bg-white py-1.5 shadow-lg"
          style={{ left: menu.x, top: menu.y }}
        >
          {menu.items.map((item, idx) => {
            const active = focusIndex === idx;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onMouseEnter={() => setFocusIndex(idx)}
                onClick={() => {
                  closeMenu();
                  item.onSelect();
                }}
                className={`flex w-full items-center px-3.5 py-2 text-left text-sm transition-colors ${
                  item.danger
                    ? active
                      ? "bg-[#fef2f2] text-[#dc2626]"
                      : "text-[#dc2626] hover:bg-[#fef2f2]"
                    : active
                      ? "bg-[#f3f4f6] text-[#1f2937]"
                      : "text-[#1f2937] hover:bg-[#f3f4f6]"
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {menu.items.length > 0 && menu.fixedItems.length > 0 && (
            <div className="my-1 border-t border-[#e5e7eb]" />
          )}

          {menu.fixedItems.map((item, idx) => {
            const globalIdx = menu.items.length + idx;
            const active = focusIndex === globalIdx;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onMouseEnter={() => setFocusIndex(globalIdx)}
                onClick={() => {
                  closeMenu();
                  item.onSelect();
                }}
                className={`flex w-full items-center px-3.5 py-1.5 text-left text-xs transition-colors ${
                  active
                    ? "bg-[#f3f4f6] text-[#1f2937]"
                    : "text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#1f2937]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </ContextMenuContext.Provider>
  );
}

export function useContextMenu(): ContextMenuContextValue {
  const ctx = useContext(ContextMenuContext);
  if (ctx === null) {
    return {
      openMenu: () => {},
      closeMenu: () => {},
    };
  }
  return ctx;
}
