
const STORAGE_KEY = "cr_cart_v1";

const moneyBR = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const q = (sel, ctx = document) => ctx.querySelector(sel);
const qa = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const on = (el, ev, fn) => el && el.addEventListener(ev, fn);

function readCart() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCart(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  dispatchCartChange();
}

function dispatchCartChange() {
  window.dispatchEvent(new CustomEvent("cr:cart:change", { detail: getCartTotals() }));
}

function getCartTotals() {
  const items = readCart();
  const totalQty = items.reduce((s, i) => s + Number(i.qty || 0), 0);
  const total = items.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 0), 0);
  return { count: totalQty, total };
}

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function addToCart({ id, name, price, size = "", qty = 1, image = "" }) {
  if (!name || isNaN(price)) {
    alert("Produto inválido.");
    return;
  }
  const items = readCart();
  
  const idx = items.findIndex(i => i.name === name && i.size === size && Number(i.price) === Number(price));
  if (idx >= 0) {
    items[idx].qty = Number(items[idx].qty) + Number(qty || 1);
  } else {
    items.push({ id: id || uid(), name, price: Number(price), size, qty: Number(qty || 1), image });
  }
  saveCart(items);
  toast(`"${name}" adicionado ao carrinho.`);
}

export function removeFromCart(id) {
  const items = readCart().filter(i => i.id !== id);
  saveCart(items);
}

export function updateItem(id, partial) {
  const items = readCart();
  const idx = items.findIndex(i => i.id === id);
  if (idx >= 0) {
    items[idx] = { ...items[idx], ...partial };
    if (items[idx].qty <= 0) items.splice(idx, 1);
    saveCart(items);
  }
}

export function clearCart() {
  saveCart([]);
}

function toast(msg = "Feito!") {
  let t = q("#cr-toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "cr-toast";
    t.style.cssText = `
      position: fixed; bottom: 1rem; left: 50%; transform: translateX(-50%);
      background:#0f2a3f; color:#fff; border:1px solid #1b3f56; padding:.6rem .9rem;
      border-radius: .75rem; box-shadow: 0 10px 24px rgba(0,0,0,.35); z-index: 9999;
      max-width: 90vw; font-weight:700;
    `;
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.opacity = "1";
  setTimeout(() => (t.style.opacity = "0"), 1500);
}

function attachCartBadge() {
  const el = q("[data-cart-badge]");
  if (!el) return;
  const { count, total } = getCartTotals();
  el.textContent = `${count} • ${moneyBR.format(total)}`;
}

window.addEventListener("cr:cart:change", attachCartBadge);
document.addEventListener("DOMContentLoaded", attachCartBadge);

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-add-to-cart]");
  if (!btn) return;
  e.preventDefault();
  const name = btn.getAttribute("data-name") || "";
  const price = parseFloat(btn.getAttribute("data-price") || "0");
  const size = btn.getAttribute("data-size") || "";
  const qty = parseInt(btn.getAttribute("data-qty") || "1", 10);
  const image = btn.getAttribute("data-image") || "";
  addToCart({ name, price, size, qty, image });
});

function mountCartPage() {
  const table = q("#cart-table tbody");
  if (!table) return; 

  function render() {
    const items = readCart();
    table.innerHTML = "";
    if (items.length === 0) {
      q("#cart-empty").hidden = false;
      q("#cart-actions").hidden = true;
      q("#cart-total").textContent = moneyBR.format(0);
      return;
    }
    q("#cart-empty").hidden = true;
    q("#cart-actions").hidden = false;

    for (const item of items) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="prod">
          <div class="prod-wrap">
            ${item.image ? `<img src="${item.image}" alt="" loading="lazy">` : ""}
            <div>
              <strong>${item.name}</strong>
              <div class="muted">Tamanho</div>
              <input class="size-input" type="text" inputmode="numeric" value="${item.size || ""}" />
            </div>
          </div>
        </td>
        <td class="price">${moneyBR.format(item.price)}</td>
        <td class="qty">
          <input class="qty-input" type="number" min="0" value="${item.qty}" />
        </td>
        <td class="subtotal">${moneyBR.format(item.price * item.qty)}</td>
        <td class="actions">
          <button class="btn btn-outline btn-sm" data-remove>Remover</button>
        </td>
      `;
      const sizeEl = tr.querySelector(".size-input");
      const qtyEl = tr.querySelector(".qty-input");
      const rmEl = tr.querySelector("[data-remove]");

      on(sizeEl, "change", () => updateItem(item.id, { size: sizeEl.value.trim() }));
      on(qtyEl, "change", () => {
        const v = parseInt(qtyEl.value || "0", 10);
        updateItem(item.id, { qty: v });
        render();
      });
      on(rmEl, "click", () => {
        removeFromCart(item.id);
        render();
      });

      table.appendChild(tr);
    }
    const { total } = getCartTotals();
    q("#cart-total").textContent = moneyBR.format(total);
  }

  const form = q("#add-form");
  if (form) {
    on(form, "submit", (ev) => {
      ev.preventDefault();
      const name = q("#f-name").value.trim();
      const price = parseFloat(q("#f-price").value || "0");
      const size = q("#f-size").value.trim();
      const qty = parseInt(q("#f-qty").value || "1", 10);
      addToCart({ name, price, size, qty });
      form.reset();
      render();
    });
  }

  on(q("#btn-clear"), "click", () => {
    if (confirm("Limpar carrinho?")) {
      clearCart();
      render();
    }
  });

    on(q("#btn-buy"), "click", () => {
    if (confirm("Obrigado pela compra!")) {
      clearCart();
      render();
    }
  });

      on(q("#btn-thanks"), "click", () => {
    if (confirm("Obrigado pelo cadastro!")) {
      clearCart();
      render();
    }
  });

  render();
}

document.addEventListener("DOMContentLoaded", mountCartPage);
