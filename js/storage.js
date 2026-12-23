/** Validates that a stored order contains all required fields and valid items. */
function isValidOrder(order) {
  return (
    order &&
    typeof order === "object" &&
    typeof order.id === "string" &&
    typeof order.date === "string" &&
    typeof order.customer === "string" &&
    typeof order.phone === "string" &&
    typeof order.notes === "string" &&
    typeof order.table === "string" &&
    typeof order.address === "string" &&
    typeof order.fulfillment === "string" &&
    Boolean(ORDER_TYPES[order.fulfillment]) &&
    typeof order.payment === "string" &&
    (order.prepareEarly === undefined || typeof order.prepareEarly === "boolean") &&
    (order.arrivalTime === undefined || typeof order.arrivalTime === "string") &&
    Array.isArray(order.items) &&
    order.items.length > 0 &&
    order.items.every(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.name === "string" &&
        Number.isInteger(item.qty) &&
        item.qty > 0 &&
        Number.isFinite(item.price) &&
        item.price >= 0,
    )
  );
}

/** Loads and filters valid order history entries from localStorage. */
function loadOrders() {
  try {
    const saved =
      localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) {
      console.error("Saved orders data is not an array.");
      return [];
    }

    const validOrders = parsed.filter(isValidOrder);
    if (validOrders.length !== parsed.length) {
      console.error("Some saved orders were invalid and were ignored.");
    }
    return validOrders;
  } catch (error) {
    console.error("Unable to load saved orders.", error);
    return [];
  }
}

/** Saves the orders array to localStorage. Returns true on success. */
function saveOrders(orders) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
    return true;
  } catch (error) {
    console.error("Unable to save orders.", error);
    return false;
  }
}


/** Reads the saved theme preference ("dark" or "light"), or null if unset. */
function getSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" || saved === "light" ? saved : null;
  } catch {
    return null;
  }
}

/** Saves the selected theme preference to localStorage. */
function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage quota or private mode errors
  }
}


/** Loads occupied dining table IDs from localStorage. */
function loadOccupiedTables() {
  try {
    const saved = localStorage.getItem(OCCUPIED_TABLES_KEY);
    if (!saved) return [...DEFAULT_OCCUPIED_TABLES];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === "string")
      : [...DEFAULT_OCCUPIED_TABLES];
  } catch {
    return [...DEFAULT_OCCUPIED_TABLES];
  }
}

/** Saves occupied dining table IDs to localStorage. */
function saveOccupiedTables(tables) {
  try {
    localStorage.setItem(OCCUPIED_TABLES_KEY, JSON.stringify(tables));
  } catch {
    // Ignore storage quota or private mode errors
  }
}
