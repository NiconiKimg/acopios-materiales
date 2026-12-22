export interface ShortcutDefinition {
  id: string;
  keys: string;
  description: string;
}

export const APP_SHORTCUTS: ReadonlyArray<ShortcutDefinition> = [
  { id: "nav-inicio", keys: "Alt + 1", description: "Ir a Inicio" },
  { id: "nav-clientes", keys: "Alt + 2", description: "Ir a Clientes y Obras" },
  { id: "nav-movimientos", keys: "Alt + 3", description: "Ir a Movimientos" },
  { id: "nav-entregas", keys: "Alt + 4", description: "Ir a Entregas" },
  { id: "nav-productos", keys: "Alt + 5", description: "Ir a Productos" },
  { id: "nav-config", keys: "Alt + 6", description: "Ir a Configuración" },
  { id: "focus-search", keys: "Ctrl + K", description: "Enfocar el buscador de la vista actual" },
  { id: "refresh-view", keys: "Ctrl + R", description: "Actualizar los datos de la vista actual" },
  {
    id: "close-overlay",
    keys: "Esc",
    description: "Cerrar diálogos, menús o la animación inicial",
  },
  {
    id: "menu-nav",
    keys: "Flechas / Enter",
    description: "Navegar y confirmar opciones del menú contextual",
  },
];

export function focusCurrentSearchInput(): void {
  const searchInput = document.querySelector<HTMLInputElement>(
    'main input[type="search"], main input[placeholder*="Buscar"]',
  );
  if (searchInput !== null) {
    searchInput.focus();
    searchInput.select();
  }
}
