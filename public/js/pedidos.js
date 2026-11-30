/**
 * ================================================================
 * YESSY NAILS — JavaScript Tienda y Pedidos (pedidos.js)
 * Salón de uñas de Yessica Marlen Calderón Luna
 * ================================================================
 */

const STORE = (() => {
    // ── Catálogo de productos con stock ───────────────────────────
    let currentCategoryFilter = 'Todos';
    let salonWhatsapp = '5215613773495';
    let PRODUCTS = [
        { id: 1, nombre: 'Polvo Acrílico Clear 30g',         categoria: 'Acrílico',   precio: 85,  emoji: '🧪', desc: 'Polvo acrílico transparente de alta cobertura. Ideal para encapsulados y extensiones.', stock: 15, stock_minimo: 3, disponible: true },
        { id: 2, nombre: 'Polvo Acrílico Natural 30g',       categoria: 'Acrílico',   precio: 85,  emoji: '🧪', desc: 'Tono natural camouflage, cubre perfectamente la uña natural.', stock: 8,  stock_minimo: 3, disponible: true },
        { id: 3, nombre: 'Líquido Monómero 60 ml',           categoria: 'Acrílico',   precio: 110, emoji: '💧', desc: 'Monómero de baja fragancia para mezcla ideal con polvo acrílico.', stock: 2,  stock_minimo: 3, disponible: true },
        { id: 4, nombre: 'Gel Constructor UV/LED Claro 15g', categoria: 'Geles',      precio: 130, emoji: '✨', desc: 'Gel constructor para extensiones y rellenos. Cura en 60 seg con LED.', stock: 20, stock_minimo: 5, disponible: true },
        { id: 5, nombre: 'Top Coat Gel Sin Limpieza 15ml',   categoria: 'Geles',      precio: 95,  emoji: '💅', desc: 'Sellador final de alto brillo sin residuo pegajoso.', stock: 25, stock_minimo: 5, disponible: true },
        { id: 6, nombre: 'Base Coat Rubber Pink 10ml',       categoria: 'Geles',      precio: 90,  emoji: '💅', desc: 'Base gomosa de adherencia extrema. Protege la uña natural.', stock: 0,  stock_minimo: 5, disponible: false },
        { id: 7, nombre: 'Limas Karton 100/180 (paquete 10)',categoria: 'Accesorios', precio: 55,  emoji: '📏', desc: 'Limas de cartón profesionales para acrílico y gel. Pack 10 piezas.', stock: 42, stock_minimo: 10, disponible: true },
        { id: 8, nombre: 'Pincel Kolinsky #8',               categoria: 'Accesorios', precio: 180, emoji: '🖌️', desc: 'Pincel de pelo de kolinsky para acrílico. Punta fina y belly redondo.', stock: 5,  stock_minimo: 3, disponible: true },
        { id: 9, nombre: 'Polygel Kit Starter (2 tonos)',    categoria: 'Novedades',  precio: 320, emoji: '🌟', desc: 'Kit de inicio con 2 tubos Polygel (claro y nude), doble cara y slip solution.', stock: 3,  stock_minimo: 3, disponible: true },
        { id:10, nombre: 'Glitter Holográfico Set 12 colores',categoria: 'Novedades', precio: 145, emoji: '🌈', desc: 'Set 12 glitters holográficos para diseños artísticos y nail art.', stock: 12, stock_minimo: 5, disponible: true },
        { id:11, nombre: 'Tipsador X Caja (550 Tips)',       categoria: 'Accesorios', precio: 75,  emoji: '🔲', desc: 'Caja 550 tips transparentes tamaños 0-9. Compatibles con acrílico y gel.', stock: 50, stock_minimo: 15, disponible: true },
        { id:12, nombre: 'Lámpara LED 36W Profesional',      categoria: 'Novedades',  precio: 490, emoji: '💡', desc: 'Lámpara LED de 36W. Cura todos los geles y gel polish en 30-60 seg.', stock: 7,  stock_minimo: 5, disponible: true },
    ];

    let cart = {}; // { productId: { product, qty } }
    let tipoEntrega = 'estudio';
    let deliveryMap = null;
    let deliveryMarker = null;
    const STUDIO_LAT = 19.5855, STUDIO_LNG = -99.0195;

    function money(v) {
        return `$${parseFloat(v || 0).toFixed(2)} MXN`;
    }

    // ── Renderizar catálogo con control de stock ────────────────────
    function renderCatalog(catFilter = currentCategoryFilter) {
        currentCategoryFilter = catFilter;
        const grid = document.getElementById('products-grid');
        if (!grid) return;

        const filtered = catFilter === 'Todos'
            ? PRODUCTS
            : PRODUCTS.filter(p => p.categoria === catFilter);

        grid.innerHTML = filtered.map(p => {
            const stock = Number(p.stock);
            const minStock = Number(p.stock_minimo);
            const isLowStock = stock > 0 && stock <= minStock;
            const isOutOfStock = stock <= 0;

            // Stock badge
            let stockBadge = '';
            if (isOutOfStock) {
                stockBadge = `<span class="stock-badge stock-badge-empty">❌ Sin stock</span>`;
            } else if (isLowStock) {
                stockBadge = `<span class="stock-badge stock-badge-low">⚠️ Stock Bajo: ${stock} ud.</span>`;
            } else {
                stockBadge = `<span class="stock-badge stock-badge-ok">✅ Disponible: ${stock} ud.</span>`;
            }

            // Texto del botón o input de cantidad
            let btnHtml;
            if (isOutOfStock) {
                btnHtml = `<button class="btn-add-cart btn-reposicion" onclick="STORE.solicitarReposicion(${p.id})">🔄 Solicitar Reposición</button>`;
            } else if (isLowStock) {
                btnHtml = `<div class="qty-selector" style="display:flex;align-items:center;margin-top:0.3rem;">
                                <button class="qty-btn-minus" onclick="STORE.changeQty(${p.id}, -1)" style="margin-right:0.3rem;">−</button>
                                <input type="number" id="qty-${p.id}" value="1" min="1" max="${stock}" style="width: 40px; text-align: center; border: 1.5px solid var(--color-border); border-radius: 6px; padding: 0 0.4rem; font-size: 0.88rem;">
                                <button class="qty-btn-plus" onclick="STORE.changeQty(${p.id}, +1)">+</button>
                            </div>
                            <button class="btn-add-cart" onclick="STORE.addToCart(${p.id})">+ Agregar</button>`;
            } else {
                btnHtml = `<div class="qty-selector" style="display:flex;align-items:center;margin-top:0.3rem;">
                                <button class="qty-btn-minus" onclick="STORE.changeQty(${p.id}, -1)" style="margin-right:0.3rem;">−</button>
                                <input type="number" id="qty-${p.id}" value="1" min="1" max="${stock}" style="width: 40px; text-align: center; border: 1.5px solid var(--color-border); border-radius: 6px; padding: 0 0.4rem; font-size: 0.88rem;">
                                <button class="qty-btn-plus" onclick="STORE.changeQty(${p.id}, +1)">+</button>
                            </div>
                            <button class="btn-add-cart" onclick="STORE.addToCart(${p.id})">+ Agregar</button>`;
            }

            return `
                <div class="product-card" data-id="${p.id}">
                    <div class="product-img">${p.emoji}</div>
                    <div class="product-body">
                        <span class="product-badge">${p.categoria}</span>
                        <div class="product-name">${p.nombre}</div>
                        <div class="product-desc">${p.desc}</div>
                        <div class="stock-indicator" style="margin-bottom: 0.5rem;">
                            ${stockBadge}
                        </div>
                        <div class="product-footer">
                        <div style="display:flex; align-items:baseline; justify-content:space-between;">
                            <span class="product-price">${money(p.precio)}</span>
                        </div>
                        <div class="product-controls-row">
                            ${btnHtml}
                        </div>
                    </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ── Carrito ─────────────────────────────────────────────────────
    function addToCart(productId) {
        const product = PRODUCTS.find(p => p.id === productId);
        if (!product || !product.disponible) return;

        if (cart[productId]) {
            cart[productId].qty += 1;
        } else {
            cart[productId] = { product, qty: 1 };
        }
        renderCart();
        showCartFeedback(productId);
    }

    function changeQty(productId, delta) {
        if (!cart[productId]) return;
        cart[productId].qty += delta;
        if (cart[productId].qty <= 0) {
            delete cart[productId];
        }
        renderCart();
    }

    function renderCart() {
        const list   = document.getElementById('cart-items-list');
        const empty  = document.getElementById('cart-empty-msg');
        const total  = document.getElementById('cart-total-wrap');
        const badge  = document.getElementById('cart-count-badge');

        const items = Object.values(cart);
        const count = items.reduce((s, i) => s + i.qty, 0);
        const sum   = items.reduce((s, i) => s + i.product.precio * i.qty, 0);

        badge.textContent = count;

        if (items.length === 0) {
            list.style.display  = 'none';
            total.style.display = 'none';
            empty.style.display = 'block';
            return;
        }

        empty.style.display = 'none';
        list.style.display  = 'block';
        total.style.display = 'block';

        list.innerHTML = items.map(({ product, qty }) => {
            const maxStock = Number(product.stock);
            const safeQty = Math.min(qty, maxStock);
            return `
                <li class="cart-item">
                    <div class="cart-item-info">
                        <div class="cart-item-name" title="${product.nombre}">${product.nombre}</div>
                        <div class="cart-item-price">${money(product.precio)} c/u</div>
                    </div>
                    <div class="cart-item-qty">
                        <button class="qty-btn" onclick="STORE.changeQty(${product.id}, -1)">−</button>
                        <span class="qty-num">${safeQty}</span>
                        <button class="qty-btn" onclick="STORE.changeQty(${product.id}, +1)">+</button>
                    </div>
                </li>
            `;
        }).join('');

        document.getElementById('cart-total').textContent = money(sum);
    }

    function showCartFeedback(productId) {
        const cards = document.querySelectorAll(`.product-card[data-id="${productId}"] .btn-add-cart`);
        cards.forEach(btn => {
            const original = btn.textContent;
            if (!btn.disabled) {
                btn.textContent = '✓ Agregado';
                btn.disabled = true;
                setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 1200);
            }
        });
    }

    // ── Mapa de entrega (Leaflet) ───────────────────────────────────
    function initDeliveryMap() {
        if (deliveryMap) return;
        setTimeout(() => {
            deliveryMap = L.map('delivery-map').setView([STUDIO_LAT, STUDIO_LNG], 14);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
                maxZoom: 19
            }).addTo(deliveryMap);

            L.marker([STUDIO_LAT, STUDIO_LNG], {
                icon: L.divIcon({ html: '<div style="font-size:1.4rem;">💅</div>', className: '', iconAnchor: [12, 12] })
            }).addTo(deliveryMap).bindPopup('Yessy Nails (Estudio)');

            deliveryMarker = L.marker([STUDIO_LAT, STUDIO_LNG], { draggable: true }).addTo(deliveryMap);
            deliveryMarker.bindPopup('Tu punto de entrega — arrástrame').openPopup();

            deliveryMap.invalidateSize();
        }, 100);
    }

    function getDeliveryCoords() {
        if (!deliveryMarker) return { lat: null, lng: null };
        const ll = deliveryMarker.getLatLng();
        return { lat: ll.lat, lng: ll.lng };
    }

    // ── Tipo de entrega ─────────────────────────────────────────────
    function setEntrega(tipo) {
        tipoEntrega = tipo;
        document.querySelectorAll('.entrega-tab').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tipo === tipo);
        });
        const mapWrap  = document.getElementById('delivery-map-wrap');
        const hint     = document.getElementById('delivery-address-hint');
        const addrGrp  = document.getElementById('delivery-address-group');

        if (tipo === 'punto_medio_domicilio') {
            mapWrap.style.display  = 'block';
            hint.style.display     = 'block';
            addrGrp.style.display  = 'block';
            initDeliveryMap();
        } else {
            mapWrap.style.display  = 'none';
            hint.style.display     = 'none';
            addrGrp.style.display  = 'none';
        }
    }


    // ── Solicitar Reposición (stock agotado) ────────────────────────
    function solicitarReposicion(productId) {
        const product = PRODUCTS.find(p => p.id === productId);
        if (!product) return;

        const btn = document.querySelector(`.product-card[data-id="${productId}"] .btn-reposicion`);
        const originalText = btn.textContent;

        const confirmed = window.confirm(
            `¿Solicitar reposición de "${product.nombre}"?\n\nEl stock está agotado y se avisa al salón para reabastecer este producto.`
        );

        if (confirmed) {
            fetch(`/api/productos/${productId}/reposicion`, { method: 'POST' }).catch(() => {});
            btn.textContent = '✅ Solicitado';
            btn.style.background = '#2E7D32';
            btn.style.color = '#fff';
            setTimeout(() => {
                btn.textContent = originalText;
                btn.style.background = '';
                btn.style.color = '';
            }, 2000);
        }
    }

    // ── Enviar pedido ───────────────────────────────────────────────
    async function placeOrder() {
        const alertBox = document.getElementById('order-alert');
        const btn      = document.getElementById('btn-place-order');

        const nombre   = document.getElementById('order-nombre').value.trim();
        const telefono = document.getElementById('order-telefono').value.trim();
        const correo   = document.getElementById('order-correo').value.trim();

        const showAlert = (msg, type) => {
            alertBox.className = `store-alert ${type}`;
            alertBox.textContent = msg;
            alertBox.style.display = 'block';
        };

        if (!nombre)    return showAlert('Ingresa tu nombre completo.', 'error');
        if (!telefono)  return showAlert('Ingresa tu teléfono / WhatsApp.', 'error');
        if (Object.keys(cart).length === 0) return showAlert('Tu carrito está vacío.', 'error');

        const items = Object.values(cart).map(({ product, qty }) => ({
            id: product.id,
            nombre: product.nombre,
            precio: product.precio,
            cantidad: qty
        }));

        const authSess = (window.YESSY_AUTH && typeof window.YESSY_AUTH.getSession === 'function') ? window.YESSY_AUTH.getSession() : null;
        const payload = {
            cliente_id: (authSess && authSess.user && authSess.user.id) ? authSess.user.id : null,
            nombre_cliente: nombre,
            telefono_cliente: telefono,
            correo_cliente: correo || null,
            items_json: items,
            tipo_entrega: tipoEntrega,
            metodo_pago: document.querySelector('input[name="order-metodo-pago"]:checked').value
        };

        btn.disabled = true;
        btn.textContent = 'Enviando pedido...';
        alertBox.style.display = 'none';

        try {
            const res  = await fetch('/api/pedidos', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const json = await res.json();

            if (json.success && json.data) {
                const pedido = json.data;
                try { const prevP = JSON.parse(localStorage.getItem('yessy_my_pedido_ids') || '[]'); if (pedido.id && !prevP.includes(pedido.id)) { prevP.push(pedido.id); localStorage.setItem('yessy_my_pedido_ids', JSON.stringify(prevP)); } } catch (_) {}
                if (payload.metodo_pago === 'mercadopago') {
                    await handleMercadoPagoOrderFlow(pedido);
                } else {
                    showOrderConfirmation(pedido);
                }
                cart = {};
                renderCart();
                await loadProductsFromServer();
        try { const cfgRes = await fetch('/api/config'); const cfgJson = await cfgRes.json(); if (cfgJson && cfgJson.data && cfgJson.data.telefono_whatsapp) salonWhatsapp = cfgJson.data.telefono_whatsapp; } catch (_) {}
            } else {
                showAlert(json.message || 'No se pudo registrar el pedido. Inténtalo de nuevo.', 'error');
                btn.disabled = false;
                btn.textContent = 'Realizar Pedido 🛍️';
            }
        } catch (err) {
            showAlert('Error de conexión. Verifica tu internet e inténtalo de nuevo.', 'error');
            btn.disabled = false;
            btn.textContent = 'Realizar Pedido 🛍️';
        }
    }

    async function handleMercadoPagoOrderFlow(pedido) {
        try {
            const prefRes = await fetch('/api/pagos/crear-preferencia', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tipo: 'pedido',
                    referencia_id: pedido.id,
                    folio: pedido.folio,
                    titulo: `Pedido Yessy Nails - ${pedido.folio}`,
                    monto: pedido.total,
                    correo_cliente: pedido.correo_cliente,
                    nombre_cliente: pedido.nombre_cliente
                })
            });
            const prefJson = await prefRes.json();
            const pref = prefJson.data || {};

            if (!pref.sandbox_simulado && (pref.sandbox_init_point || pref.init_point)) {
                window.open(pref.sandbox_init_point || pref.init_point, '_blank', 'noopener');
            }

            openOrderMpSandboxModal(pedido);
        } catch (err) {
            showOrderConfirmation(pedido);
        }
    }

    function openOrderMpSandboxModal(pedido) {
        const modal = document.getElementById('order-mp-sandbox-modal');
        if (!modal) {
            showOrderConfirmation(pedido);
            return;
        }

        document.getElementById('order-mp-folio').textContent = pedido.folio || `#${pedido.id}`;
        document.getElementById('order-mp-monto').textContent = `$${Number(pedido.total).toFixed(2)} MXN`;
        modal.style.display = 'flex';

        const btnConfirm = document.getElementById('btn-order-mp-confirm');
        const btnCancel  = document.getElementById('btn-order-mp-cancel');

        btnConfirm.onclick = async () => {
            btnConfirm.disabled = true;
            btnConfirm.textContent = '⏳ Confirmando...';
            try {
                const confRes = await fetch('/api/pagos/confirmar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ tipo: 'pedido', id: pedido.id, folio: pedido.folio })
                });
                const confJson = await confRes.json();
                const finalPedido = confJson.success && confJson.data ? { ...pedido, ...confJson.data } : { ...pedido, pago_estado: 'pagado' };
                modal.style.display = 'none';
                showOrderConfirmation(finalPedido);
            } catch (e) {
                modal.style.display = 'none';
                showOrderConfirmation(pedido);
            }
        };

        btnCancel.onclick = () => {
            modal.style.display = 'none';
            showOrderConfirmation(pedido);
        };
    }

    function showOrderConfirmation(pedido) {
        document.querySelector('.store-layout').style.display = 'none';
        document.querySelector('.store-hero').style.display = 'none';
        
        const view = document.getElementById('order-confirmation-view');
        view.style.display = 'block';
        view.scrollIntoView({ behavior: 'smooth' });

        const folioDisplay = pedido.folio || `#${pedido.id}`;
        const isPaid = pedido.pago_estado === 'pagado';

        const qrImg = document.getElementById('order-conf-qr-img');
        if (qrImg && pedido.codigo_qr) {
            qrImg.src = pedido.codigo_qr;
            qrImg.style.display = 'block';
        }
        document.getElementById('order-conf-folio-badge').textContent = folioDisplay;
        const pagoBadge = document.getElementById('order-conf-pago-badge');
        pagoBadge.textContent = isPaid ? '✅ PAGADO' : '⏳ PAGO PENDIENTE';
        pagoBadge.style.background = isPaid ? '#E8F5E9' : '#FFF3E0';
        pagoBadge.style.color = isPaid ? '#2E7D32' : '#E65100';

        document.getElementById('order-conf-folio').textContent = folioDisplay;
        document.getElementById('order-conf-nombre').textContent = pedido.nombre_cliente;
        document.getElementById('order-conf-entrega').textContent = pedido.tipo_entrega === 'estudio' ? 'Estudio' : 'Domicilio';
        document.getElementById('order-conf-total').textContent = `${Number(pedido.total).toFixed(2)} MXN`;

        let coordBox = document.getElementById('order-coord-actions');
        if (!coordBox) {
            coordBox = document.createElement('div');
            coordBox.id = 'order-coord-actions';
            coordBox.style.cssText = 'margin-top:1.25rem; padding:1.1rem; background:#FAF7F5; border:1px solid #E6DCD3; border-radius:14px; text-align:center;';
            view.appendChild(coordBox);
        }
        const itemsTxt = (Array.isArray(pedido.items_json) ? pedido.items_json : [])
            .map(it => `${it.cantidad}x ${it.nombre}`).join(', ');
        const msgText = `Hola Yessy, acabo de realizar el pedido ${folioDisplay} (${itemsTxt || 'Productos de tienda'}) por ${Number(pedido.total).toFixed(2)} MXN. Me gustaría ponerme de acuerdo para la fecha y hora de entrega.`;
        const cleanWa = String(salonWhatsapp || '5215613773495').replace(/[^0-9]/g, '');
        const waUrl = `https://wa.me/${cleanWa}?text=${encodeURIComponent(msgText)}`;

        coordBox.innerHTML = `
            <div style="font-weight:700; font-size:0.95rem; color:#2C221E; margin-bottom:0.35rem;">🤝 Coordina tu fecha y hora de entrega</div>
            <p style="font-size:0.83rem; color:#6E5D56; margin:0 0 0.85rem;">Acuerda directamente con Yessy el horario de entrega o recolección de tu pedido.</p>
            <div style="display:flex; gap:0.65rem; justify-content:center; flex-wrap:wrap;">
                <button type="button" id="btn-order-go-chat" class="btn btn-primary" style="flex:1; min-width:210px; justify-content:center; padding:0.7rem 1rem; font-weight:700;">💬 Ponerse de acuerdo en Chat en Vivo</button>
                <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-secondary" style="flex:1; min-width:210px; justify-content:center; padding:0.7rem 1rem; font-weight:700; background:#25D366; color:#fff; border:none; text-decoration:none;">📱 Coordinar por WhatsApp</a>
            </div>
        `;
        const chatBtn = document.getElementById('btn-order-go-chat');
        if (chatBtn) {
            chatBtn.onclick = () => {
                try { localStorage.setItem('yessy_chat_prefill', msgText); } catch (_) {}
                window.location.href = 'chat.html';
            };
        }
    }

    function closeSuccess() {
        document.getElementById('order-success-overlay').style.display = 'none';
    }

    // ── Init ───────────────────────────────────────────────────────
    async function loadProductsFromServer() {
        try {
            const res = await fetch('/api/productos', { cache: 'no-store' });
            const json = await res.json();
            if (json && json.success && Array.isArray(json.data) && json.data.length > 0) {
                PRODUCTS = json.data;
                renderCatalog(currentCategoryFilter);
            }
        } catch (_) {}
    }

    async function init() {
        renderCatalog();
        await loadProductsFromServer();
        window.addEventListener('pageshow', () => { loadProductsFromServer(); });

        // Filtros
        document.querySelectorAll('.filter-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                renderCatalog(chip.dataset.cat);
            });
        });

        // Tabs de entrega
        document.querySelectorAll('.entrega-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                setEntrega(btn.dataset.tipo);
            });
        });

        // Botón de pedido
        const orderBtn = document.getElementById('btn-place-order');
        if (orderBtn) orderBtn.addEventListener('click', placeOrder);

        // Autocompletar nombre y correo desde la sesión
        if (window.YESSY_AUTH) {
            window.YESSY_AUTH.autoFillForm(document.querySelector('.cart-panel') || document.body);
        }
    }

        return { init, addToCart, changeQty, solicitarReposicion, closeSuccess };
})();

document.addEventListener('DOMContentLoaded', () => STORE.init());