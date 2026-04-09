/* ==========================================
   CAFÉ STORE — LÓGICA DE CARRITO Y PAGO
   ========================================== */

// State
let products = [];
let cart = []; // [{ id, title, price, image, quantity }]

// DOM refs
const productsGrid = document.getElementById('productsGrid');
const cartSidebar  = document.getElementById('cartSidebar');
const cartOverlay  = document.getElementById('cartOverlay');
const cartItems    = document.getElementById('cartItems');
const cartEmpty    = document.getElementById('cartEmpty');
const cartFooter   = document.getElementById('cartFooter');
const cartTotal    = document.getElementById('cartTotal');
const cartBadge    = document.getElementById('cartBadge');
const btnCheckout  = document.getElementById('btnCheckout');
const checkoutText = document.getElementById('checkoutText');
const checkoutSpinner = document.getElementById('checkoutSpinner');
const toast        = document.getElementById('toast');

// ==========================================
// PRODUCTS
// ==========================================

async function loadProducts() {
  try {
    const res = await fetch('/api/products');
    if (!res.ok) throw new Error('No se pudo cargar el catálogo.');
    products = await res.json();
    renderProducts();
  } catch (err) {
    productsGrid.innerHTML = `<p class="loading-state">Error cargando productos. Verificá que el servidor esté corriendo.</p>`;
    console.error(err);
  }
}

function renderProducts() {
  productsGrid.innerHTML = '';
  products.forEach((p) => {
    const card = document.createElement('article');
    card.className = 'product-card';
    card.innerHTML = `
      <div class="product-img-wrap">
        <img src="${p.image}" alt="${p.title}" loading="lazy">
      </div>
      <div class="product-body">
        <h3 class="product-title">${p.title}</h3>
        <p class="product-desc">${p.description}</p>
        <div class="product-footer">
          <span class="product-price">${formatPrice(p.price)}</span>
          <button class="btn-add" data-id="${p.id}">+ Agregar</button>
        </div>
      </div>
    `;
    productsGrid.appendChild(card);
  });

  // Delegate click events
  productsGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-add');
    if (!btn) return;
    const id = parseInt(btn.dataset.id, 10);
    addToCart(id);
  });
}

// ==========================================
// CART LOGIC
// ==========================================

function addToCart(id) {
  const product = products.find((p) => p.id === id);
  if (!product) return;

  const existing = cart.find((item) => item.id === id);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ id: product.id, title: product.title, price: product.price, image: product.image, quantity: 1 });
  }

  updateCartUI();
  showToast(`${product.title} agregado al pedido`);
  bumpBadge();
}

function removeFromCart(id) {
  cart = cart.filter((item) => item.id !== id);
  updateCartUI();
}

function updateQty(id, delta) {
  const item = cart.find((i) => i.id === id);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) {
    removeFromCart(id);
  } else {
    updateCartUI();
  }
}

function getCartTotal() {
  return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

function getCartCount() {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}

// ==========================================
// CART UI
// ==========================================

function updateCartUI() {
  const count = getCartCount();
  const total = getCartTotal();

  // Badge
  cartBadge.textContent = count;

  // Items list
  if (cart.length === 0) {
    cartItems.innerHTML = '';
    cartItems.style.display = 'none';
    cartEmpty.style.display = 'flex';
    cartFooter.style.display = 'none';
  } else {
    cartEmpty.style.display = 'none';
    cartItems.style.display = 'flex';
    cartFooter.style.display = 'block';
    cartTotal.textContent = formatPrice(total);

    cartItems.innerHTML = '';
    cart.forEach((item) => {
      const el = document.createElement('div');
      el.className = 'cart-item';
      el.innerHTML = `
        <img class="cart-item-img" src="${item.image}" alt="${item.title}">
        <div class="cart-item-info">
          <div class="cart-item-name">${item.title}</div>
          <div class="cart-item-price">${formatPrice(item.price)} c/u</div>
        </div>
        <div class="cart-item-controls">
          <button class="qty-btn" data-id="${item.id}" data-delta="-1">−</button>
          <span class="qty-value">${item.quantity}</span>
          <button class="qty-btn" data-id="${item.id}" data-delta="1">+</button>
          <button class="cart-item-remove" data-id="${item.id}" title="Eliminar">✕</button>
        </div>
      `;
      cartItems.appendChild(el);
    });

    // Delegate cart controls
    cartItems.addEventListener('click', handleCartClick, { once: true });
  }
}

function handleCartClick(e) {
  const qtyBtn = e.target.closest('.qty-btn');
  const removeBtn = e.target.closest('.cart-item-remove');

  if (qtyBtn) {
    const id = parseInt(qtyBtn.dataset.id, 10);
    const delta = parseInt(qtyBtn.dataset.delta, 10);
    updateQty(id, delta);
  } else if (removeBtn) {
    const id = parseInt(removeBtn.dataset.id, 10);
    removeFromCart(id);
  }
}

// ==========================================
// CART SIDEBAR TOGGLE
// ==========================================

function openCart() {
  cartSidebar.classList.add('open');
  cartOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  cartSidebar.classList.remove('open');
  cartOverlay.classList.remove('open');
  document.body.style.overflow = '';
}

document.getElementById('cartToggle').addEventListener('click', openCart);
document.getElementById('cartClose').addEventListener('click', closeCart);
cartOverlay.addEventListener('click', closeCart);

// ==========================================
// CHECKOUT
// ==========================================

btnCheckout.addEventListener('click', async () => {
  if (cart.length === 0) return;

  setCheckoutLoading(true);

  try {
    const res = await fetch('/api/create_preference', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: cart.map((i) => ({ id: i.id, quantity: i.quantity })) }),
    });

    if (!res.ok) {
      const { error } = await res.json();
      throw new Error(error || 'Error al crear la preferencia.');
    }

    const { sandbox_init_point, init_point } = await res.json();

    // Use sandbox in test mode, init_point in production
    const redirectUrl = sandbox_init_point || init_point;
    window.location.href = redirectUrl;
  } catch (err) {
    console.error('Error al hacer checkout:', err);
    showToast(`Error: ${err.message}`);
    setCheckoutLoading(false);
  }
});

function setCheckoutLoading(loading) {
  btnCheckout.disabled = loading;
  checkoutText.style.display = loading ? 'none' : 'inline';
  checkoutSpinner.style.display = loading ? 'inline-block' : 'none';
}

// ==========================================
// HELPERS
// ==========================================

function formatPrice(amount) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount);
}

let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

function bumpBadge() {
  cartBadge.classList.add('bump');
  setTimeout(() => cartBadge.classList.remove('bump'), 300);
}

// ==========================================
// INIT
// ==========================================
loadProducts();
updateCartUI();
