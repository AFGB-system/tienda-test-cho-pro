require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { MercadoPagoConfig, Preference } = require('mercadopago');

const app = express();
const PORT = process.env.PORT || 3000;

// MercadoPago SDK configuration
const client = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN,
});
const preference = new Preference(client);

// Hardcoded product catalog
const PRODUCTS = [
  {
    id: 1,
    title: 'Espresso',
    price: 1500,
    currency_id: 'COP',
    description: 'Café espresso intenso y concentrado, extracción perfecta.',
    image: 'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?w=600&q=80',
  },
  {
    id: 2,
    title: 'Cold Brew',
    price: 2500,
    currency_id: 'COP',
    description: 'Café en frío de 24 horas, suave y refrescante.',
    image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=600&q=80',
  },
  {
    id: 3,
    title: 'Cappuccino',
    price: 3000,
    currency_id: 'COP',
    description: 'Espresso con leche vaporizada y espuma cremosa.',
    image: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=600&q=80',
  },
  {
    id: 4,
    title: 'Café Latte',
    price: 3500,
    currency_id: 'COP',
    description: 'Espresso suave con abundante leche vaporizada.',
    image: 'https://images.unsplash.com/photo-1561882468-9110e03e0f78?w=600&q=80',
  },
  {
    id: 5,
    title: 'Flat White',
    price: 4000,
    currency_id: 'COP',
    description: 'Doble ristretto con leche microespumada sedosa.',
    image: 'https://images.unsplash.com/photo-1577968897966-3d4325b36b61?w=600&q=80',
  },
  {
    id: 6,
    title: 'Mocha',
    price: 5000,
    currency_id: 'COP',
    description: 'Espresso con chocolate premium y leche cremosa.',
    image: 'https://images.unsplash.com/photo-1578314675249-a6910f80cc4e?w=600&q=80',
  },
];

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// Products endpoint
app.get('/api/products', (req, res) => {
  res.json(PRODUCTS);
});

// Create MercadoPago preference
app.post('/api/create_preference', async (req, res) => {
  const { items } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'El carrito está vacío.' });
  }

  // Validate and map cart items against the product catalog
  const preferenceItems = items.map((cartItem) => {
    const product = PRODUCTS.find((p) => p.id === cartItem.id);
    if (!product) throw new Error(`Producto no encontrado: ${cartItem.id}`);
    return {
      id: String(product.id),
      title: product.title,
      quantity: cartItem.quantity,
      unit_price: product.price,
      currency_id: product.currency_id,
    };
  });

  try {
    const result = await preference.create({
      body: {
        items: preferenceItems,
        back_urls: {
          success: 'https://webhook.site/18fb3c5b-09d9-4289-a292-fa04c58ccf22',
          failure: 'https://webhook.site/18fb3c5b-09d9-4289-a292-fa04c58ccf22',
          pending: 'https://webhook.site/18fb3c5b-09d9-4289-a292-fa04c58ccf22',
        },
        auto_return: 'approved',
      },
    });

    res.json({
      init_point: result.init_point,
      sandbox_init_point: result.sandbox_init_point,
    });
  } catch (err) {
    console.error('Error creando preferencia MP:', err);
    res.status(500).json({ error: 'No se pudo crear la preferencia de pago.' });
  }
});

// Result pages
app.get('/success', (req, res) => {
  res.send(resultPage('Pago aprobado', '¡Tu pedido fue confirmado!', '#2d6a4f', '✓', req.query));
});

app.get('/failure', (req, res) => {
  res.send(resultPage('Pago rechazado', 'No pudimos procesar tu pago. Intentá de nuevo.', '#8B0000', '✗', req.query));
});

app.get('/pending', (req, res) => {
  res.send(resultPage('Pago pendiente', 'Tu pago está siendo procesado. Te avisaremos pronto.', '#8B4513', '⏳', req.query));
});

function resultPage(title, message, color, icon, query) {
  const status = query.status || '';
  const paymentId = query.payment_id || '';
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — Café Store</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Lato:wght@400;700&display=swap" rel="stylesheet">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #1a0a00;
      font-family: 'Lato', sans-serif;
      color: #F5E6D3;
    }
    .card {
      background: #2a1000;
      border: 1px solid #8B4513;
      border-radius: 16px;
      padding: 48px 40px;
      text-align: center;
      max-width: 440px;
      width: 90%;
      box-shadow: 0 8px 32px rgba(0,0,0,0.5);
    }
    .icon { font-size: 64px; margin-bottom: 16px; }
    h1 {
      font-family: 'Playfair Display', serif;
      font-size: 2rem;
      color: ${color};
      margin-bottom: 12px;
    }
    p { color: #c4a882; line-height: 1.6; margin-bottom: 8px; }
    .meta { font-size: 0.85rem; color: #8a6a4a; margin-top: 16px; }
    a {
      display: inline-block;
      margin-top: 28px;
      padding: 12px 28px;
      background: #8B4513;
      color: #F5E6D3;
      text-decoration: none;
      border-radius: 8px;
      font-weight: 700;
      letter-spacing: 0.5px;
      transition: background 0.2s;
    }
    a:hover { background: #A0522D; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${icon}</div>
    <h1>${title}</h1>
    <p>${message}</p>
    ${paymentId ? `<p class="meta">ID de pago: <strong>${paymentId}</strong></p>` : ''}
    ${status ? `<p class="meta">Estado: <strong>${status}</strong></p>` : ''}
    <a href="/">Volver a la tienda</a>
  </div>
</body>
</html>`;
}

app.listen(PORT, () => {
  console.log(`\n☕  Café Store corriendo en http://localhost:${PORT}\n`);
});
