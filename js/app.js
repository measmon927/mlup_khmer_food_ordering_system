// Call From strange.js
const savedOrders = loadOrders();
const activeOrderTables = new Set(
  savedOrders
    .filter((order) => order.fulfillment === "Dine-in" && order.table)
    .map((order) => order.table),
);
const savedOccupiedTables = loadOccupiedTables();
const initialOccupiedTables = savedOccupiedTables.filter((tableId) =>
  activeOrderTables.has(tableId),
);
if (initialOccupiedTables.length !== savedOccupiedTables.length) {
  saveOccupiedTables(initialOccupiedTables);
}

/** Central application state shared across views and render functions. */
const state = {
  view: "home",
  category: "All items",
  search: "",
  fulfillment: "Dine-in",
  paymentMethod: "Cash",
  selectedTable: "",
  prepareEarly: false,
  arrivalTime: "30 min",
  occupiedTables: initialOccupiedTables,
  detailDishId: null,
  detailQty: 1,
  cart: [],
  orders: savedOrders,
  selectedOrderId: savedOrders[0]?.id || null,
  showConfirmation: false,
};

// Header Tranform
function updateHeaderScroll() {
  const header = document.getElementById("site-header");
  if (header) {
    header.classList.toggle("is-scrolled", window.scrollY > 10);
  }
}

// Close NavBar
function closeMobileNav() {
  const nav = document.getElementById("nav-links");
  const toggle = document.getElementById("mobile-nav-toggle");
  if (nav) nav.classList.remove("is-open");
  if (toggle) toggle.setAttribute("aria-expanded", "false");
}


// Switch Pages
function switchView(viewName) {
  if (!VIEW_NAMES.has(viewName)) return;

  state.view = viewName;
  closeMobileNav();

  for (const name of VIEW_NAMES) {
    const section = document.getElementById(`view-${name}`);
    if (section) {
      section.classList.toggle("is-hidden", name !== viewName);
    }
  }

  document.querySelectorAll(".nav-link[data-nav]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.nav === viewName);
  });

  if (viewName === "menu") renderMenu();
  if (viewName === "checkout") renderCheckout();
  if (viewName === "history") renderHistory();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ==================== STATE MUTATIONS ====================
/** Adds a valid dish quantity to the cart and refreshes the cart UI. */
function addToCart(id, qty = 1) {
  if (!getMenuItem(id) || !Number.isInteger(qty) || qty <= 0) return;

  const existing = state.cart.find((entry) => entry.id === id);
  if (existing) {
    existing.qty += qty;
  } else {
    state.cart.push({ id, qty });
  }
  renderCart();
}

/** Adjusts a cart item quantity by +1 or -1, removing it at zero. */
function updateQty(id, delta) {
  if (!getMenuItem(id) || (delta !== 1 && delta !== -1)) return;

  const existing = state.cart.find((entry) => entry.id === id);
  if (!existing) return;

  existing.qty += delta;
  if (existing.qty <= 0) {
    state.cart = state.cart.filter((entry) => entry.id !== id);
  }
  renderCart();
}

/** Removes a dish from the cart and refreshes the cart UI. */
function removeFromCart(id) {
  state.cart = state.cart.filter((entry) => entry.id !== id);
  renderCart();
}

/** Updates order fulfillment type and resets incompatible options. */
function setFulfillment(type) {
  if (!ORDER_TYPES[type]) return;

  state.fulfillment = type;
  if (type === "Delivery") {
    if (state.paymentMethod === "Card") {
      state.paymentMethod = "Cash";
    }
    state.prepareEarly = false;
  }
  if (state.view === "checkout") renderCheckout();
}

/** Updates payment method, enforcing Delivery and pre-prep restrictions. */
function setPaymentMethod(method) {
  if (!PAYMENT_METHODS.has(method)) return;
  if (state.fulfillment === "Delivery" && method === "Card") return;

  state.paymentMethod = method;
  if (method !== "ABA Pay / KHQR") {
    state.prepareEarly = false;
  }
  renderCheckout();
}

/** Deletes an order from history, updates storage, and frees unused tables. */
function deleteOrder(orderId) {
  const target = state.orders.find((order) => order.id === orderId);
  if (!target) return;

  const wasLatest = state.orders[0]?.id === orderId;
  const nextOrders = state.orders.filter((order) => order.id !== orderId);
  if (!saveOrders(nextOrders)) return;

  state.orders = nextOrders;

  if (target.fulfillment === "Dine-in" && target.table) {
    const stillUsed = nextOrders.some(
      (order) => order.fulfillment === "Dine-in" && order.table === target.table,
    );
    if (!stillUsed && state.occupiedTables.includes(target.table)) {
      state.occupiedTables = state.occupiedTables.filter(
        (id) => id !== target.table,
      );
      saveOccupiedTables(state.occupiedTables);
    }
  }

  if (state.selectedOrderId === orderId) {
    state.selectedOrderId = nextOrders[0]?.id || null;
  }
  if (wasLatest || nextOrders.length === 0) {
    state.showConfirmation = false;
  }

  renderHistory();
}

/** Updates the active menu category across desktop pills and mobile select. */
function setCategory(category) {
  state.category = category;
  document.querySelectorAll(".category-pill").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.category === category);
  });
  const select = document.getElementById("category-select");
  if (select) select.value = category;
  renderMenu();
}

/** Briefly shows confirmation text on an add-to-cart button. */
function flashAddButton(btn) {
  clearTimeout(btn._addTimer);
  btn.textContent = "បានបន្ថែម ✓";
  btn._addTimer = setTimeout(() => {
    btn.textContent = "+ បន្ថែម";
  }, 700);
}

/** Displays a floating checkout error banner and scrolls the relevant target into view. */
let checkoutErrorTimer = null;

/** Displays a floating checkout error banner and auto-hides it after duration ms. */
function showCheckoutError(
  message,
  targetEl = null,
  shouldFocus = false,
  duration = 4000, // 4000 ms = 4 seconds
) {
  const errorBox = document.getElementById("checkout-error");
  if (!errorBox) return;

  const textEl = document.getElementById("checkout-error-text");
  if (textEl) {
    textEl.textContent = message;
  } else {
    errorBox.textContent = message;
  }

  errorBox.classList.remove("is-hidden");

  // Reset any previous timer so rapid clicks start a fresh countdown.
  clearTimeout(checkoutErrorTimer);
  if (duration > 0) {
    checkoutErrorTimer = setTimeout(hideCheckoutError, duration);
  }

  if (targetEl) {
    targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
    if (shouldFocus && typeof targetEl.focus === "function") {
      try {
        targetEl.focus({ preventScroll: true });
      } catch {
        targetEl.focus();
      }
    }
  }
}

/** Hides the checkout error banner and clears any pending auto-hide timer. */
function hideCheckoutError() {
  clearTimeout(checkoutErrorTimer);
  checkoutErrorTimer = null;

  const errorBox = document.getElementById("checkout-error");
  if (errorBox) {
    errorBox.classList.add("is-hidden");
  }
}

/** Hides the checkout error banner. */
function hideCheckoutError() {
  const errorBox = document.getElementById("checkout-error");
  if (errorBox) {
    errorBox.classList.add("is-hidden");
  }
}

/** Toggles selection for an available dining table and clears table errors. */
function selectTable(tableId) {
  if (state.occupiedTables.includes(tableId)) return;
  state.selectedTable = state.selectedTable === tableId ? "" : tableId;
  if (state.selectedTable) {
    hideCheckoutError();
  }
  renderTables();
}

/** Restores occupied tables to their default configuration. */
function resetTables() {
  state.occupiedTables = [...DEFAULT_OCCUPIED_TABLES];
  state.selectedTable = "";
  saveOccupiedTables(state.occupiedTables);
  renderTables();
}

/** Opens the dish detail modal initialized to a quantity of one. */
function openFoodDetail(id) {
  if (!getMenuItem(id)) return;
  state.detailDishId = id;
  state.detailQty = 1;
  renderFoodDetail();
}

/** Closes the dish detail modal and clears the active dish ID. */
function closeFoodDetail() {
  state.detailDishId = null;
  document.getElementById("food-detail-modal").classList.add("is-hidden");
}

/** Updates the modal item quantity with a minimum value of one. */
function updateDetailQty(delta) {
  state.detailQty = Math.max(1, state.detailQty + delta);
  renderFoodDetail();
}

// ==================== EVENT LISTENERS ====================
window.addEventListener("scroll", updateHeaderScroll, { passive: true });

// Toggle and persist light/dark theme preference.
document.getElementById("theme-toggle-btn").addEventListener("click", () => {
  const current =
    document.documentElement.getAttribute("data-theme") === "dark"
      ? "dark"
      : "light";
  const next = current === "dark" ? "light" : "dark";
  saveTheme(next);
  applyTheme(next);
});

document.getElementById("mobile-nav-toggle").addEventListener("click", () => {
  const nav = document.getElementById("nav-links");
  const toggle = document.getElementById("mobile-nav-toggle");
  const isOpen = nav.classList.toggle("is-open");
  toggle.setAttribute("aria-expanded", String(isOpen));
});

// Fallback SVG if an image fails to load
document.addEventListener(
  "error",
  (e) => {
    const img = e.target;
    if (
      img.tagName === "IMG" &&
      img.dataset.fallbackCat &&
      !img.dataset.fallbackApplied
    ) {
      img.dataset.fallbackApplied = "true";
      img.src = getFallbackImage(img.dataset.fallbackCat);
    }
  },
  true,
);

// Delegate click events for dynamic UI controls.
document.addEventListener("click", (e) => {
  if (!e.target.closest("#site-header")) {
    closeMobileNav();
  }

  const navBtn = e.target.closest("[data-nav]");
  if (navBtn) {
    e.preventDefault();
    if (navBtn.dataset.nav !== "history") {
      state.showConfirmation = false;
    }
    switchView(navBtn.dataset.nav);
    return;
  }

  const addBtn = e.target.closest("[data-add-id]");
  if (addBtn) {
    addToCart(addBtn.dataset.addId);
    flashAddButton(addBtn);
    return;
  }

  const detailCard = e.target.closest("[data-detail-id]");
  if (detailCard) {
    openFoodDetail(detailCard.dataset.detailId);
    return;
  }

  const tableBtn = e.target.closest("[data-table-id]");
  if (tableBtn) {
    selectTable(tableBtn.dataset.tableId);
    return;
  }

  const qtyBtn = e.target.closest("[data-qty-id]");
  if (qtyBtn) {
    updateQty(qtyBtn.dataset.qtyId, Number(qtyBtn.dataset.delta));
    return;
  }

  const removeBtn = e.target.closest("[data-remove-id]");
  if (removeBtn) {
    removeFromCart(removeBtn.dataset.removeId);
    return;
  }

  const fulfillmentBtn = e.target.closest("[data-fulfillment]");
  if (fulfillmentBtn) {
    setFulfillment(fulfillmentBtn.dataset.fulfillment);
    return;
  }

  const paymentBtn = e.target.closest("[data-payment]");
  if (paymentBtn) {
    setPaymentMethod(paymentBtn.dataset.payment);
    return;
  }

  const deleteOrderBtn = e.target.closest("[data-delete-order-id]");
  if (deleteOrderBtn) {
    deleteOrder(deleteOrderBtn.dataset.deleteOrderId);
    return;
  }

  const orderRow = e.target.closest("[data-order-id]");
  if (orderRow) {
    state.selectedOrderId = orderRow.dataset.orderId;
    renderHistory();
    if (window.innerWidth <= 1120) {
      document
        .getElementById("receipt-card")
        .scrollIntoView({ behavior: "smooth" });
    }
  }
});

document.getElementById("category-pills").addEventListener("click", (e) => {
  const pill = e.target.closest(".category-pill");
  if (!pill) return;
  setCategory(pill.dataset.category);
});

document.getElementById("category-select").addEventListener("change", (e) => {
  setCategory(e.target.value);
});

document.getElementById("menu-search").addEventListener("input", (e) => {
  state.search = e.target.value;
  renderMenu();
});

document
  .getElementById("continue-checkout-btn")
  .addEventListener("click", () => {
    switchView("checkout");
  });

document
  .getElementById("mobile-view-cart-btn")
  .addEventListener("click", () => {
    document
      .getElementById("cart-sidebar")
      .scrollIntoView({ behavior: "smooth" });
  });

// Validate checkout inputs, persist order, and redirect to order history.
document.getElementById("checkout-form").addEventListener("submit", (e) => {
  e.preventDefault();
  hideCheckoutError();


  const nameInput = document.getElementById("customer-name");
  const phoneInput = document.getElementById("customer-phone");
  const addressInput = document.getElementById("delivery-address");
  const tableInput = document.getElementById("dinein-table-group");
  const name = nameInput.value.trim();
  const phone = phoneInput.value.trim();
  const notes = document.getElementById("order-notes").value.trim();
  const table = document.getElementById("table-number").value.trim();
  const address = addressInput.value.trim();

  if (!name) {
    showCheckoutError("សូមបំពេញឈ្មោះរបស់លោកអ្នក។ · Please enter your name.", nameInput, true);
    return;
  }

  if (!phone) {
    showCheckoutError("សូមបំពេញលេខទូរសព្ទរបស់លោកអ្នក។ · Please enter your phone number.", phoneInput, true);
    return;
  }

  if (state.fulfillment === "Dine-in" && !table) {
    showCheckoutError("សូមជ្រើសរើសតុសម្រាប់ញ៉ាំនៅហាង។ · Please select a table for Dine-in orders."
     , tableInput, true
    );
    return;
  }

  if (state.fulfillment === "Delivery" && !address) {
    showCheckoutError(
      "សូមបំពេញអាសយដ្ឋានរបស់លោកអ្នក។ · Please enter a delivery address for delivery orders.",
      addressInput,
      true,
    );
    return;
  }

  const newOrderId = getNextOrderId();
  const orderItems = [];
  for (const entry of state.cart) {
    const item = getMenuItem(entry.id);
    if (!item || !Number.isInteger(entry.qty) || entry.qty <= 0) {
      showCheckoutError(
        "Your cart contains an invalid item. Please rebuild your order.",
      );
      return;
    }
    orderItems.push({ name: item.name, qty: entry.qty, price: item.price });
  }

  const canPrepareEarly =
    state.fulfillment !== "Delivery" &&
    state.paymentMethod === "ABA Pay / KHQR" &&
    state.prepareEarly;

  const newOrder = {
    id: newOrderId,
    date: formatCurrentTimestamp(),
    customer: name,
    phone,
    notes,
    table: state.fulfillment === "Dine-in" ? table : "",
    address: state.fulfillment === "Delivery" ? address : "",
    fulfillment: state.fulfillment,
    payment: getPaymentLabel(),
    prepareEarly: canPrepareEarly,
    arrivalTime: canPrepareEarly ? state.arrivalTime : "",
    items: orderItems,
  };
  const nextOrders = [newOrder, ...state.orders];

  if (!saveOrders(nextOrders)) {
    showCheckoutError("Could not save this order. Please try again.");
    return;
  }

  if (state.fulfillment === "Dine-in" && table) {
    if (!state.occupiedTables.includes(table)) {
      state.occupiedTables = [...state.occupiedTables, table];
      saveOccupiedTables(state.occupiedTables);
    }
    state.selectedTable = "";
  }

  state.orders = nextOrders;
  state.cart = [];
  state.prepareEarly = false;
  state.arrivalTime = "30 min";
  state.selectedOrderId = newOrderId;
  state.showConfirmation = true;

  e.target.reset();
  renderCart();
  switchView("history");
});

// Allow users to dismiss the checkout error alert and clear it on input.
const checkoutErrorCloseBtn = document.getElementById("checkout-error-close");
if (checkoutErrorCloseBtn) {
  checkoutErrorCloseBtn.addEventListener("click", hideCheckoutError);
}

for (const fieldId of ["customer-name", "customer-phone", "delivery-address"]) {
  const field = document.getElementById(fieldId);
  if (field) {
    field.addEventListener("input", hideCheckoutError);
  }
}

// Guarded handler for optional table reset control.
const resetTablesBtn = document.getElementById("reset-tables-btn");
if (resetTablesBtn) {
  resetTablesBtn.addEventListener("click", resetTables);
}

document.getElementById("detail-close-btn").addEventListener("click", closeFoodDetail);

document.getElementById("food-detail-modal").addEventListener("click", (e) => {
  if (e.target.id === "food-detail-modal") {
    closeFoodDetail();
  }
});

document.getElementById("detail-qty-minus").addEventListener("click", () => {
  updateDetailQty(-1);
});

document.getElementById("detail-qty-plus").addEventListener("click", () => {
  updateDetailQty(1);
});

document.getElementById("detail-add-btn").addEventListener("click", () => {
  if (!state.detailDishId) return;
  addToCart(state.detailDishId, state.detailQty);
  closeFoodDetail();
});

// Keyboard accessibility for modal close, dish cards, and order rows.
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.detailDishId) {
    closeFoodDetail();
  } else if (
    (e.key === "Enter" || e.key === " ") &&
    e.target.matches("[data-detail-id]")
  ) {
    e.preventDefault();
    openFoodDetail(e.target.dataset.detailId);
  } else if (
    (e.key === "Enter" || e.key === " ") &&
    e.target.matches("[data-order-id]") &&
    !e.target.closest("[data-delete-order-id]")
  ) {
    e.preventDefault();
    state.selectedOrderId = e.target.dataset.orderId;
    renderHistory();
  }
});

// Enable or disable early dish preparation (ABA Pay / KHQR only).
const prepareEarlyCheckbox = document.getElementById("prepare-early-checkbox");
if (prepareEarlyCheckbox) {
  prepareEarlyCheckbox.addEventListener("change", (e) => {
    if (
      state.fulfillment === "Delivery" ||
      state.paymentMethod !== "ABA Pay / KHQR"
    ) {
      e.target.checked = false;
      state.prepareEarly = false;
      return;
    }
    state.prepareEarly = e.target.checked;
    renderCheckout();
  });
}

// Store selected estimated arrival time for early preparation.
const arrivalTimeSelect = document.getElementById("arrival-time");
if (arrivalTimeSelect) {
  arrivalTimeSelect.addEventListener("change", (e) => {
    state.arrivalTime = e.target.value;
  });
}

// Export the currently selected receipt as a downloadable PNG image.
const downloadReceiptBtn = document.getElementById("download-receipt-btn");
if (downloadReceiptBtn) {
  downloadReceiptBtn.addEventListener("click", async () => {
    const selectedOrder =
      state.orders.find((o) => o.id === state.selectedOrderId) || state.orders[0];
    if (!selectedOrder) return;

    const label = document.getElementById("download-receipt-label");
    downloadReceiptBtn.disabled = true;
    try {
      await downloadReceiptImage(selectedOrder);
      if (label) {
        clearTimeout(downloadReceiptBtn._dlTimer);
        label.textContent = "បានទាញយក ✓";
        downloadReceiptBtn._dlTimer = setTimeout(() => {
          label.textContent = "ទាញយក";
        }, 1600);
      }
    } finally {
      downloadReceiptBtn.disabled = false;
    }
  });
}

// Trigger browser print dialog using print stylesheet.
document.getElementById("print-receipt-btn").addEventListener("click", () => {
  window.print();
});



initTheme();
updateHeaderScroll();
renderMenu();
renderCart();
renderHistory();
