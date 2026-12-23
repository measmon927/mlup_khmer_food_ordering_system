/** Formats a numeric amount as a USD string (e.g. "$6.50"). */
function formatMoney(value) {
  return "$" + value.toFixed(2);
}

/** Escapes plain text to safely prevent HTML injection. */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/** Finds a menu item object by its unique ID. */
function getMenuItem(id) {
  return MENU_ITEMS.find((item) => item.id === id);
}

/** Calculates item count, subtotal, tax, and total for the active cart. */
function getCartTotals() {
  let itemCount = 0;
  let subtotal = 0;

  for (const entry of state.cart) {
    const item = getMenuItem(entry.id);
    if (!item || !Number.isInteger(entry.qty) || entry.qty <= 0) continue;
    itemCount += entry.qty;
    subtotal += item.price * entry.qty;
  }

  const tax = +(subtotal * TAX_RATE).toFixed(2);
  const service = 0;
  const total = +(subtotal + tax + service).toFixed(2);

  return { itemCount, subtotal, tax, service, total };
}

/** Calculates subtotal, tax, service fee, and total for a saved order. */
function getOrderTotals(order) {
  const subtotal = order.items.reduce(
    (sum, item) => sum + item.price * item.qty,
    0,
  );
  const tax = +(subtotal * TAX_RATE).toFixed(2);
  const service = 0;
  const total = +(subtotal + tax + service).toFixed(2);
  return { subtotal, tax, service, total };
}

/** Formats the current date and time for new order records. */
function formatCurrentTimestamp() {
  const now = new Date();
  const datePart = now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timePart = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} · ${timePart}`;
}

/** Returns the display label for the selected payment method. */
function getPaymentLabel() {
  if (state.paymentMethod === "Cash") {
    return (ORDER_TYPES[state.fulfillment] || ORDER_TYPES["Dine-in"]).cashHint;
  }
  return state.paymentMethod;
}

/** Generates the next sequential unique order ID (e.g. "ORD-001"). */
function getNextOrderId() {
  const usedIds = new Set(state.orders.map((order) => order.id));
  let maxSuffix = 0;

  for (const order of state.orders) {
    const match = /^ORD-(\d+)$/.exec(order.id);
    if (match) {
      maxSuffix = Math.max(maxSuffix, Number(match[1]));
    }
  }

  let suffix = maxSuffix + 1;
  let id = `ORD-${String(suffix).padStart(3, "0")}`;
  while (usedIds.has(id)) {
    suffix += 1;
    id = `ORD-${String(suffix).padStart(3, "0")}`;
  }
  return id;
}

/** Builds an inline SVG data URI when a dish image fails to load. */
function getFallbackImage(category) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240">
      <rect width="400" height="240" fill="#f7e8df"/>
      <circle cx="200" cy="108" r="38" fill="#ad3823" opacity="0.14"/>
      <text x="200" y="114" text-anchor="middle" font-family="Georgia, serif" font-size="18" font-weight="700" fill="#ad3823">${escapeHtml(category)}</text>
      <text x="200" y="158" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#62545b">Mlup Khmer</text>
    </svg>
  `.trim();
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

//  THEME RENDERING 
/** Applies the specified theme ("light" or "dark") and updates toggle UI. */
function applyTheme(theme) {
  const activeTheme = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", activeTheme);

  const icon = document.getElementById("theme-icon");
  const label = document.getElementById("theme-label");

  if (icon) {
    icon.className =
      activeTheme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon";
  }
  if (label) {
    label.textContent =
      activeTheme === "dark" ? "ពន្លឺ · Light" : "ងងឹត · Dark";
  }
}

/** Restores the saved theme preference on page load, defaulting to light. */
function initTheme() {
  applyTheme(getSavedTheme() || "light");
}

// VIEW RENDERING 
/** Filters MENU_ITEMS by category and search query, then renders dish cards. */
function renderMenu() {
  const query = state.search.trim().toLowerCase();
  const filtered = MENU_ITEMS.filter((item) => {
    const matchesCategory =
      state.category === "All items" || item.category === state.category;
    const matchesSearch =
      !query ||
      item.name.toLowerCase().includes(query) ||
      (item.khmerName && item.khmerName.toLowerCase().includes(query)) ||
      (item.khmerCategory &&
        item.khmerCategory.toLowerCase().includes(query)) ||
      item.category.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  document.getElementById("dish-count").textContent =
    `បង្ហាញ ${filtered.length} មុខម្ហូប`;

  const grid = document.getElementById("dish-grid");
  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">មិនមានមុខម្ហូបត្រូវនឹងការស្វែងរកទេ។ សូមសាកល្បងពាក្យផ្សេងទៀត។</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (item) => `
      <article class="dish-card" data-detail-id="${item.id}" tabindex="0" aria-label="${escapeHtml(item.name)} details">
        <img class="dish-photo" src="${item.image}" alt="${escapeHtml(item.name)}" data-fallback-cat="${escapeHtml(item.category)}">
        <div class="dish-body">
          <p class="dish-category">${escapeHtml(item.khmerCategory)}</p>
          <h3 class="dish-title">${escapeHtml(item.name)}</h3>
          <p class="dish-khmer">${escapeHtml(item.khmerName || "")}</p>
          <p class="dish-desc">${escapeHtml(item.description)}</p>
          <div class="dish-footer">
            <span class="dish-price">${formatMoney(item.price)}</span>
            <button type="button" class="btn-add" data-add-id="${item.id}">+ បន្ថែម</button>
          </div>
        </div>
      </article>
    `,
    )
    .join("");
}


/** Updates the cart sidebar, mobile order bar, and checkout button state. */
function renderCart() {
  const { itemCount, subtotal, tax, service, total } = getCartTotals();

  document.getElementById("mobile-bar-count").textContent =
    `${itemCount} មុខក្នុងកន្ត្រក`;
  document.getElementById("mobile-bar-total").textContent =
    `${formatMoney(total)} សរុប`;

  document.getElementById("sidebar-item-count").textContent =
    `${itemCount} មុខ`;
  document.getElementById("sidebar-subtotal").textContent =
    formatMoney(subtotal);
  document.getElementById("sidebar-tax").textContent = formatMoney(tax);
  document.getElementById("sidebar-service").textContent = formatMoney(service);
  document.getElementById("sidebar-total").textContent = formatMoney(total);

  const cartContainer = document.getElementById("cart-items");
  const continueBtn = document.getElementById("continue-checkout-btn");

  if (state.cart.length === 0) {
    cartContainer.innerHTML = `<p class="cart-empty">កន្ត្រករបស់អ្នកនៅទទេ។ សូមបន្ថែមមុខម្ហូបពីម៉ឺនុយ។</p>`;
    continueBtn.disabled = true;
    return;
  }

  continueBtn.disabled = false;
  cartContainer.innerHTML = state.cart
    .map((entry, idx) => {
      const item = getMenuItem(entry.id);
      if (!item) return "";
      return `
        <div class="cart-item">
          ${idx > 0 ? '<div class="divider"></div>' : ""}
          <div class="cart-item-row">
            <img class="cart-thumb" src="${item.image}" alt="${escapeHtml(item.name)}" data-fallback-cat="${escapeHtml(item.category)}">
            <div class="cart-item-info">
              <p class="cart-item-name">${escapeHtml(item.name)}</p>
              <p class="cart-item-unit">${formatMoney(item.price)} each</p>
            </div>
            <span class="cart-item-total">${formatMoney(item.price * entry.qty)}</span>
          </div>
          <div class="cart-item-actions">
            <div class="qty-stepper">
              <button type="button" class="qty-btn" data-qty-id="${item.id}" data-delta="-1" aria-label="Decrease quantity">−</button>
              <span class="qty-num">${entry.qty}</span>
              <button type="button" class="qty-btn" data-qty-id="${item.id}" data-delta="1" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="remove-btn" data-remove-id="${item.id}">លុប</button>
          </div>
        </div>
      `;
    })
    .join("");
}


/** Renders dining tables, disabling occupied ones and highlighting the selection. */
function renderTables() {
  const occupiedSet = new Set(state.occupiedTables);
  const availableCount = DINING_TABLES.filter(
    (t) => !occupiedSet.has(t.id),
  ).length;

  document.getElementById("available-table-count").textContent =
    `${availableCount} ទំនេរ · ${availableCount} available`;

  if (state.selectedTable && occupiedSet.has(state.selectedTable)) {
    state.selectedTable = "";
  }
  document.getElementById("table-number").value = state.selectedTable;

  document.getElementById("table-grid").innerHTML = DINING_TABLES.map((t) => {
    const isOccupied = occupiedSet.has(t.id);
    const isSelected = !isOccupied && state.selectedTable === t.id;
    const classes = [
      "table-btn",
      isOccupied ? "is-occupied" : "",
      isSelected ? "is-selected" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const statusText = isOccupied ? "មានភ្ញៀវ · Occupied" : "ទំនេរ · Available";

    return `
      <button type="button" class="${classes}" data-table-id="${escapeHtml(t.id)}" ${isOccupied ? "disabled" : ""}>
        <strong>${escapeHtml(t.label)}</strong>
        <small>${escapeHtml(t.seats)}</small>
        <span class="table-status-tag">${statusText}</span>
      </button>
    `;
  }).join("");
}


/** Populates and displays the dish detail modal for the selected item. */
function renderFoodDetail() {
  const modal = document.getElementById("food-detail-modal");
  const item = getMenuItem(state.detailDishId);

  if (!item) {
    modal.classList.add("is-hidden");
    return;
  }

  const info = CATEGORY_DETAILS[item.category] || CATEGORY_DETAILS.Mains;
  const dishInfo =
    (typeof DISH_DETAILS !== "undefined" && DISH_DETAILS[item.id]) || {};
  const photo = document.getElementById("detail-photo");
  photo.dataset.fallbackCat = item.category;
  delete photo.dataset.fallbackApplied;
  photo.src = item.image;
  photo.alt = item.name;

  document.getElementById("detail-category").textContent =
    `${item.khmerCategory} · ${item.category}`;
  document.getElementById("detail-title").textContent = item.name;
  document.getElementById("detail-khmer").textContent = item.khmerName || "";
  document.getElementById("detail-price").textContent = formatMoney(item.price);
  document.getElementById("detail-desc").textContent = item.description;
  document.getElementById("detail-ingredients").textContent =
    dishInfo.ingredients ||
    "Fresh local herbs, seasonal produce, and Khmer spices";
  document.getElementById("detail-prep").textContent = info.prepTime;
  document.getElementById("detail-serving").textContent = info.serving;
  document.getElementById("detail-spice").textContent =
    dishInfo.spice || info.spice || "Mild";
  document.getElementById("detail-style").textContent =
    dishInfo.style || info.style;
  document.getElementById("detail-qty").textContent = String(state.detailQty);
  document.getElementById("detail-add-label").textContent =
    `+ បន្ថែមទៅកន្ត្រក · ${formatMoney(item.price * state.detailQty)}`;

  modal.classList.remove("is-hidden");
}

/** Syncs checkout totals, fulfillment fields (Dine-in table / Delivery address), payment choice, and items. */
function renderCheckout() {
  const { itemCount, subtotal, tax, service, total } = getCartTotals();
  const typeInfo = ORDER_TYPES[state.fulfillment] || ORDER_TYPES["Dine-in"];

  document.getElementById("checkout-error").classList.add("is-hidden");
  document.getElementById("checkout-summary-meta").textContent =
    `${itemCount} ${itemCount === 1 ? "item" : "items"} · ${state.fulfillment}`;
  document.getElementById("checkout-subtotal").textContent =
    formatMoney(subtotal);
  document.getElementById("checkout-tax").textContent = formatMoney(tax);
  document.getElementById("checkout-service").textContent =
    formatMoney(service);
  document.getElementById("checkout-total").textContent = formatMoney(total);
  document.getElementById("place-order-label").textContent =
    `បញ្ជាទិញឥឡូវ · ${formatMoney(total)}`;
  document.getElementById("place-order-btn").disabled = state.cart.length === 0;

  document.querySelectorAll(".fulfillment-card").forEach((card) => {
    const selected = card.dataset.fulfillment === state.fulfillment;
    card.classList.toggle("is-selected", selected);
    card.querySelector(".radio-dot").textContent = selected ? "●" : "○";
  });

  document
    .getElementById("dinein-table-group")
    .classList.toggle("is-hidden", state.fulfillment !== "Dine-in");
  document
    .getElementById("delivery-address-group")
    .classList.toggle("is-hidden", state.fulfillment !== "Delivery");
  document.getElementById("cash-payment-hint").textContent = typeInfo.cashHint;

  if (state.fulfillment === "Dine-in") {
    renderTables();
  }

  if (state.fulfillment === "Delivery" && state.paymentMethod === "Card") {
    state.paymentMethod = "Cash";
  }

  document.querySelectorAll(".payment-option").forEach((option) => {
    const isCardBlocked =
      state.fulfillment === "Delivery" && option.dataset.payment === "Card";
    const selected =
      !isCardBlocked && option.dataset.payment === state.paymentMethod;
    option.disabled = isCardBlocked;
    option.classList.toggle("is-disabled", isCardBlocked);
    option.setAttribute("aria-disabled", String(isCardBlocked));
    option.classList.toggle("is-selected", selected);
    option.querySelector(".radio-dot").textContent = selected ? "●" : "○";
  });

  const cardHint = document.getElementById("card-payment-hint");
  if (cardHint) {
    cardHint.textContent =
      state.fulfillment === "Delivery"
        ? "មិនអាចប្រើសម្រាប់ដឹកជញ្ជូន"
        : "Visa ឬ Mastercard";
  }

  const preprepGroup = document.getElementById("prepare-early-group");
  if (preprepGroup) {
    const showPreprep = state.fulfillment !== "Delivery" && state.fulfillment !== "Take away";
    const isPaidFirst = state.paymentMethod === "ABA Pay / KHQR";
    if (!showPreprep || !isPaidFirst) {
      state.prepareEarly = false;
    }

    preprepGroup.classList.toggle("is-hidden", !showPreprep);
    preprepGroup.classList.toggle("is-locked", !isPaidFirst);
    preprepGroup.classList.toggle("is-active", showPreprep && isPaidFirst && state.prepareEarly);

    const checkbox = document.getElementById("prepare-early-checkbox");
    const badge = document.getElementById("prepare-early-badge");
    const hint = document.getElementById("prepare-early-hint");
    const timeGroup = document.getElementById("arrival-time-group");
    const timeSelect = document.getElementById("arrival-time");

    if (checkbox) {
      checkbox.disabled = !isPaidFirst;
      checkbox.checked = isPaidFirst && state.prepareEarly;
    }
    if (badge) {
      if (!isPaidFirst) {
        badge.textContent = "ត្រូវបង់ប្រាក់មុន · Pay first";
      } else if (state.prepareEarly) {
        badge.textContent = "បើកដំណើរការ · Active";
      } else {
        badge.textContent = "អាចជ្រើសរើស · Available";
      }
    }
    if (hint) {
      hint.textContent = isPaidFirst
        ? "ភោជនីយដ្ឋាននឹងរៀបចំម្ហូបទុកមុនពេលអ្នកមកដល់។ · We will have your dishes ready when you arrive."
        : "ត្រូវទូទាត់ប្រាក់ជាមុន (ABA Pay / KHQR) ដើម្បីបើកមុខងារនេះ។ · Pay in advance with ABA Pay / KHQR to enable.";
    }
    if (timeGroup) {
      timeGroup.classList.toggle("is-hidden", !(isPaidFirst && state.prepareEarly));
    }
    if (timeSelect) {
      timeSelect.value = state.arrivalTime;
    }
  }

  const list = document.getElementById("checkout-items");
  if (state.cart.length === 0) {
    list.innerHTML = `
      <p class="cart-empty">កន្ត្រកទទេ។ សូមត្រឡប់ទៅម៉ឺនុយដើម្បីជ្រើសរើសមុខម្ហូប។</p>
      <button type="button" class="btn-outline" data-nav="menu">ត្រឡប់ទៅម៉ឺនុយ</button>
    `;
    return;
  }

  list.innerHTML = state.cart
    .map((entry) => {
      const item = getMenuItem(entry.id);
      if (!item) return "";
      return `
        <div class="checkout-item-row">
          <img class="checkout-thumb" src="${item.image}" alt="${escapeHtml(item.name)}" data-fallback-cat="${escapeHtml(item.category)}">
          <div class="checkout-item-info">
            <strong>${escapeHtml(item.name)}</strong>
            <span>${entry.qty} × ${formatMoney(item.price)}</span>
          </div>
          <span class="checkout-item-price">${formatMoney(item.price * entry.qty)}</span>
        </div>
      `;
    })
    .join("");
}

/** Renders the saved order history list and displays the printable receipt for the selected order. */
function renderHistory() {
  const banner = document.getElementById("confirmation-banner");
  const emptyBox = document.getElementById("history-empty");
  const layout = document.getElementById("history-layout");

  if (state.orders.length === 0) {
    banner.classList.add("is-hidden");
    emptyBox.classList.remove("is-hidden");
    layout.classList.add("is-hidden");
    return;
  }

  emptyBox.classList.add("is-hidden");
  layout.classList.remove("is-hidden");

  const selectedOrder =
    state.orders.find((o) => o.id === state.selectedOrderId) || state.orders[0];
  state.selectedOrderId = selectedOrder.id;

  const latestOrder = state.orders[0];
  if (state.showConfirmation && latestOrder) {
    const typeInfo =
      ORDER_TYPES[latestOrder.fulfillment] || ORDER_TYPES["Dine-in"];
    banner.classList.remove("is-hidden");
    document.getElementById("confirmation-text").textContent =
      `ការបញ្ជាទិញជោគជ័យ! អរគុណ ${latestOrder.customer}!`;
    document.getElementById("confirmation-meta").textContent =
      `${latestOrder.id} · ${typeInfo.bannerNote}`;
  } else {
    banner.classList.add("is-hidden");
  }

  document.getElementById("orders-count-pill").textContent =
    `${state.orders.length} ការបញ្ជាទិញ`;

  const rowsContainer = document.getElementById("orders-rows");
  rowsContainer.innerHTML = state.orders
    .map((order) => {
      const { total } = getOrderTotals(order);
      const isSelected = order.id === selectedOrder.id;
      return `
        <div class="order-row ${isSelected ? "is-selected" : ""}" data-order-id="${escapeHtml(order.id)}" role="button" tabindex="0">
          <strong>${escapeHtml(order.id)}</strong>
          <span>${escapeHtml(order.date)}</span>
          <span>${escapeHtml(order.fulfillment)}</span>
          <strong>${formatMoney(total)}</strong>
          <span><span class="status-pill is-completed">រក្សាទុក</span></span>
          <span class="order-action-cell">
            <button type="button" class="btn-delete-order" data-delete-order-id="${escapeHtml(order.id)}" aria-label="Delete order ${escapeHtml(order.id)}" title="លុប · Delete">
              <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
              <span>លុប</span>
            </button>
          </span>
        </div>
      `;
    })
    .join("");

  const orderNoEl = document.getElementById("receipt-order-no");
  if (orderNoEl) orderNoEl.textContent = selectedOrder.id;

  const dateEl = document.getElementById("receipt-date");
  if (dateEl) dateEl.textContent = selectedOrder.date;

  const statusPill = document.getElementById("receipt-status-pill");
  if (statusPill) {
    const isPrepaid = selectedOrder.payment === "ABA Pay / KHQR";
    statusPill.textContent = selectedOrder.prepareEarly
      ? "បង់ប្រាក់មុន · Pre-prep"
      : isPrepaid
        ? "បង់ប្រាក់រួច · Paid"
        : "រក្សាទុក · Saved";
    statusPill.classList.toggle("is-prepaid", isPrepaid || Boolean(selectedOrder.prepareEarly));
  }

  const prepBanner = document.getElementById("receipt-prep-banner");
  const prepText = document.getElementById("receipt-prep-text");
  if (prepBanner && prepText) {
    if (selectedOrder.prepareEarly) {
      const eta = selectedOrder.arrivalTime || "30 min";
      prepBanner.classList.remove("is-hidden");
      prepText.innerHTML = `<strong>ចម្អិនទុកមុនពេលមកដល់ · Prepare before arrival</strong><span>មកដល់ក្នុង ${escapeHtml(eta)} (Paid in advance)</span>`;
    } else {
      prepBanner.classList.add("is-hidden");
      prepText.innerHTML = "";
    }
  }

  const metaLines = [
    ["Customer", selectedOrder.customer],
    ["Phone", selectedOrder.phone],
    ["Order type", selectedOrder.fulfillment],
  ];

  if (selectedOrder.fulfillment === "Dine-in" && selectedOrder.table) {
    metaLines.push(["Table", selectedOrder.table]);
  }
  if (selectedOrder.fulfillment === "Delivery" && selectedOrder.address) {
    metaLines.push(["Delivery address", selectedOrder.address]);
  }
  if (selectedOrder.prepareEarly) {
    metaLines.push([
      "Kitchen prep",
      `Prepare before arrival · ${selectedOrder.arrivalTime || "30 min"}`,
    ]);
  }
  if (selectedOrder.notes) {
    metaLines.push(["Order notes", selectedOrder.notes]);
  }
  metaLines.push(["Payment method", selectedOrder.payment]);

  document.getElementById("receipt-meta").innerHTML = metaLines
    .filter(([, value]) => Boolean(value))
    .map(
      ([label, value]) =>
        `<div class="receipt-line"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`,
    )
    .join("");

  document.getElementById("receipt-items").innerHTML = selectedOrder.items
    .map(
      (item) => `
      <div class="receipt-item-row">
        <span class="receipt-item-qty">${item.qty}×</span>
        <div class="receipt-item-info">
          <strong>${escapeHtml(item.name)}</strong>
          <small>${formatMoney(item.price)} each</small>
        </div>
        <strong class="receipt-item-amount">${formatMoney(item.price * item.qty)}</strong>
      </div>
    `,
    )
    .join("");

  const receiptTotals = getOrderTotals(selectedOrder);
  document.getElementById("receipt-totals").innerHTML = `
    <div class="total-row"><span>Subtotal</span><strong>${formatMoney(receiptTotals.subtotal)}</strong></div>
    <div class="total-row"><span>Tax (8%)</span><strong>${formatMoney(receiptTotals.tax)}</strong></div>
    <div class="total-row"><span>Service charge</span><strong>${formatMoney(receiptTotals.service)}</strong></div>
    <div class="receipt-double-rule"></div>
    <div class="total-row receipt-grand-row">
      <strong>សរុប · TOTAL</strong>
      <strong class="receipt-grand-amount">${formatMoney(receiptTotals.total)}</strong>
    </div>
  `;

  const barcodeText = document.getElementById("receipt-barcode-text");
  if (barcodeText) {
    barcodeText.textContent = `MLUP-KHMER · ${selectedOrder.id}`;
  }
}

/** Splits text into lines fitting within the specified canvas width. */
function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

/** Draws a rounded rectangle path on a 2D canvas context. */
function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Renders the selected receipt to a canvas and triggers a PNG download. */
async function downloadReceiptImage(order) {
  if (!order) return false;

  if (document.fonts && document.fonts.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    } catch {
      // Proceed with available fonts
    }
  }

  const width = 840;
  const padX = 56;
  const contentW = width - padX * 2;
  const fontBody = '"Kantumruy Pro", "Montserrat", sans-serif';
  const fontDisplay = '"Montserrat", "Kantumruy Pro", sans-serif';
  const fontKhTitle = '"Moulpali", "Kantumruy Pro", sans-serif';

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");

  const metaLines = [
    ["Customer", order.customer],
    ["Phone", order.phone],
    ["Order type", order.fulfillment],
  ];
  if (order.fulfillment === "Dine-in" && order.table) {
    metaLines.push(["Table", order.table]);
  }
  if (order.fulfillment === "Delivery" && order.address) {
    metaLines.push(["Delivery address", order.address]);
  }
  if (order.prepareEarly) {
    metaLines.push([
      "Kitchen prep",
      `Prepare before arrival · ${order.arrivalTime || "30 min"}`,
    ]);
  }
  if (order.notes) {
    metaLines.push(["Order notes", order.notes]);
  }
  metaLines.push(["Payment method", order.payment]);

  mctx.font = `600 22px ${fontBody}`;
  const wrappedMeta = metaLines.map(([label, value]) => ({
    label,
    lines: wrapCanvasText(mctx, value, contentW - 220),
  }));

  let height = 270; // Top emerald header
  height += 96; // Order number strip
  if (order.prepareEarly) height += 96; // Prep banner
  height += 36; // Dashed divider
  for (const row of wrappedMeta) {
    height += row.lines.length * 32 + 12;
  }
  height += 40; // Dashed divider
  height += 38; // Items column header
  height += order.items.length * 64; // Item rows
  height += 36; // Dashed divider
  height += 188; // Totals block
  height += 210; // Footer + barcode + padding

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Cream receipt paper background
  ctx.fillStyle = "#fffcf6";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#e2d2b5";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);

  // Header band
  const headerH = 250;
  ctx.fillStyle = "#183b2e";
  ctx.fillRect(0, 0, width, headerH);
  ctx.fillStyle = "#c6a15b";
  ctx.fillRect(0, headerH - 8, width, 8);

  // Draw real Mlup Khmer logo when allowed (http/https), fall back to MK emblem on file://
  const logoImg = document.querySelector(".receipt-logo");
  let drewLogo = false;
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    try {
      const testCanvas = document.createElement("canvas");
      testCanvas.width = 1;
      testCanvas.height = 1;
      const tctx = testCanvas.getContext("2d");
      tctx.drawImage(logoImg, 0, 0, 1, 1);
      testCanvas.toDataURL("image/png");

      const maxH = 76;
      const maxW = 120;
      const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
      let drawH = maxH;
      let drawW = drawH * ratio;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = drawW / ratio;
      }
      ctx.drawImage(logoImg, (width - drawW) / 2, 62 - drawH / 2, drawW, drawH);
      drewLogo = true;
    } catch {
      drewLogo = false;
    }
  }

  if (!drewLogo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(width / 2, 62, 34, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(198, 161, 91, 0.16)";
    ctx.fill();
    ctx.strokeStyle = "#c6a15b";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#f7efdf";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 22px ${fontKhTitle}`;
    ctx.fillText("MK", width / 2, 64);
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#c6a15b";
  ctx.font = `400 28px ${fontKhTitle}`;
  ctx.fillText("ម្លប់ខ្មែរ", width / 2, 110);

  ctx.fillStyle = "#f7efdf";
  ctx.font = `700 32px ${fontDisplay}`;
  ctx.fillText("MLUP KHMER", width / 2, 154);

  ctx.fillStyle = "#e2d2b5";
  ctx.font = `500 18px ${fontDisplay}`;
  ctx.fillText("Authentic Khmer Cuisine · Phnom Penh", width / 2, 196);

  ctx.fillStyle = "rgba(226, 210, 181, 0.85)";
  ctx.font = `500 16px ${fontBody}`;
  ctx.fillText("St.96 Christopher Howes · +855 714 270 499", width / 2, 220);

  let y = headerH + 34;

  // Order strip
  ctx.textAlign = "left";
  ctx.fillStyle = "#795b3e";
  ctx.font = `700 16px ${fontDisplay}`;
  ctx.fillText("ORDER NO.", padX, y);

  ctx.fillStyle = "#183b2e";
  ctx.font = `800 34px ${fontDisplay}`;
  ctx.fillText(order.id, padX, y + 22);

  const isPrepaid = order.payment === "ABA Pay / KHQR";
  const pillLabel = order.prepareEarly
    ? "PRE-PREP · PAID"
    : isPrepaid
      ? "PAID IN ADVANCE"
      : "SAVED RECEIPT";
  ctx.font = `700 16px ${fontDisplay}`;
  const pillW = ctx.measureText(pillLabel).width + 32;
  drawRoundedRect(ctx, width - padX - pillW, y, pillW, 34, 17);
  ctx.fillStyle = isPrepaid || order.prepareEarly ? "#e7f1e8" : "#f0e3c9";
  ctx.fill();
  ctx.fillStyle = isPrepaid || order.prepareEarly ? "#286247" : "#795b3e";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pillLabel, width - padX - pillW / 2, y + 17);

  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#795b3e";
  ctx.font = `500 18px ${fontBody}`;
  ctx.fillText(order.date, width - padX, y + 42);

  y += 88;

  // Optional prepare-before-arrival banner
  if (order.prepareEarly) {
    drawRoundedRect(ctx, padX, y, contentW, 74, 12);
    ctx.fillStyle = "#e7f1e8";
    ctx.fill();
    ctx.strokeStyle = "#78917a";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#183b2e";
    ctx.font = `700 20px ${fontBody}`;
    ctx.fillText("ចម្អិនទុកមុនពេលមកដល់ · Prepare before arrival", padX + 20, y + 14);
    ctx.fillStyle = "#286247";
    ctx.font = `600 18px ${fontBody}`;
    ctx.fillText(
      `Estimated arrival: ${order.arrivalTime || "30 min"} (Paid in advance)`,
      padX + 20,
      y + 42,
    );
    y += 96;
  }

  const drawDashedLine = (lineY) => {
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = "#d5c2a0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, lineY);
    ctx.lineTo(width - padX, lineY);
    ctx.stroke();
    ctx.restore();
  };

  drawDashedLine(y);
  y += 28;

  // Metadata rows
  for (const row of wrappedMeta) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#795b3e";
    ctx.font = `500 21px ${fontBody}`;
    ctx.fillText(row.label, padX, y);

    ctx.textAlign = "right";
    ctx.fillStyle = "#30251b";
    ctx.font = `600 21px ${fontBody}`;
    row.lines.forEach((line, idx) => {
      ctx.fillText(line, width - padX, y + idx * 32);
    });
    y += row.lines.length * 32 + 12;
  }

  y += 10;
  drawDashedLine(y);
  y += 26;

  // Items header
  ctx.textAlign = "left";
  ctx.fillStyle = "#795b3e";
  ctx.font = `700 16px ${fontBody}`;
  ctx.fillText("មុខម្ហូប · ITEM", padX, y);
  ctx.textAlign = "right";
  ctx.fillText("តម្លៃ · AMOUNT", width - padX, y);
  y += 38;

  // Item rows
  for (const item of order.items) {
    drawRoundedRect(ctx, padX, y + 2, 46, 36, 8);
    ctx.fillStyle = "#f0e3c9";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#183b2e";
    ctx.font = `700 19px ${fontDisplay}`;
    ctx.fillText(`${item.qty}×`, padX + 23, y + 20);

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#30251b";
    ctx.font = `700 22px ${fontBody}`;
    ctx.fillText(item.name, padX + 60, y, contentW - 190);

    ctx.fillStyle = "#795b3e";
    ctx.font = `500 17px ${fontBody}`;
    ctx.fillText(`${formatMoney(item.price)} each`, padX + 60, y + 28);

    ctx.textAlign = "right";
    ctx.fillStyle = "#30251b";
    ctx.font = `700 22px ${fontDisplay}`;
    ctx.fillText(formatMoney(item.price * item.qty), width - padX, y + 8);
    y += 64;
  }

  y += 8;
  drawDashedLine(y);
  y += 28;

  // Totals
  const totals = getOrderTotals(order);
  const totalLines = [
    ["Subtotal", formatMoney(totals.subtotal)],
    ["Tax (8%)", formatMoney(totals.tax)],
    ["Service charge", formatMoney(totals.service)],
  ];
  for (const [label, value] of totalLines) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#795b3e";
    ctx.font = `500 22px ${fontBody}`;
    ctx.fillText(label, padX, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#30251b";
    ctx.font = `600 22px ${fontDisplay}`;
    ctx.fillText(value, width - padX, y);
    y += 36;
  }

  // Double rule
  y += 8;
  ctx.strokeStyle = "#183b2e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(padX, y + 6);
  ctx.lineTo(width - padX, y + 6);
  ctx.stroke();
  y += 24;

  ctx.textAlign = "left";
  ctx.fillStyle = "#183b2e";
  ctx.font = `800 28px ${fontBody}`;
  ctx.fillText("សរុប · TOTAL", padX, y);

  ctx.textAlign = "right";
  ctx.fillStyle = "#183b2e";
  ctx.font = `800 34px ${fontDisplay}`;
  ctx.fillText(formatMoney(totals.total), width - padX, y - 4);
  y += 72;

  // Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "#183b2e";
  ctx.font = `700 22px ${fontBody}`;
  ctx.fillText("សូមអរគុណដែលបានគាំទ្រម្លប់ខ្មែរ!", width / 2, y);
  y += 32;
  ctx.fillStyle = "#795b3e";
  ctx.font = `500 18px ${fontDisplay}`;
  ctx.fillText("Thank you for dining with us", width / 2, y);
  y += 36;

  // Decorative barcode
  const barSeed = order.id
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 17);
  const barCount = 46;
  const barcodeW = 320;
  let bx = (width - barcodeW) / 2;
  ctx.fillStyle = "#30251b";
  for (let i = 0; i < barCount; i++) {
    const bw = ((barSeed + i * 7) % 3 === 0 ? 5 : (i % 2 === 0 ? 3 : 2));
    if (i % 3 !== 1 || i % 5 === 0) {
      ctx.fillRect(bx, y, bw, 46);
    }
    bx += 7;
    if (bx >= (width + barcodeW) / 2) break;
  }
  y += 58;

  ctx.fillStyle = "#795b3e";
  ctx.font = `600 16px ${fontDisplay}`;
  ctx.fillText(`MLUP-KHMER · ${order.id}`, width / 2, y);
  y += 28;
  ctx.font = `500 16px ${fontBody}`;
  ctx.fillText("Open Daily · 11:00 AM – 9:00 PM", width / 2, y);

  // Trigger download (works on desktop & mobile phones)
  const fileName = `mlup-khmer-receipt-${order.id}.png`;
  const triggerLink = (href, revokeAfter) => {
    const link = document.createElement("a");
    link.href = href;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    if (revokeAfter) {
      setTimeout(() => URL.revokeObjectURL(href), 1500);
    }
  };

  if (canvas.toBlob) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          triggerLink(url, true);
          resolve(true);
        } else {
          triggerLink(canvas.toDataURL("image/png"), false);
          resolve(true);
        }
      }, "image/png");
    });
  }

  triggerLink(canvas.toDataURL("image/png"), false);
  return true;
}
