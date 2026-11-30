/**
 * ================================================================
 * YESSY NAILS — Autenticación de Clientas (Supabase Auth)
 * Módulo para login.html, agendar.html, pedidos.html, chat.html
 * ================================================================
 */

(function () {
    let supabase = null;
    let inactivityTimer = null;
    const INACTIVITY_MS = 30 * 60 * 1000; // 30 minutos
    const SESSION_KEY = 'yessy_client_session';
    const RETURN_KEY = 'yessy_return_url';

    // Decodifica el payload de un JWT sin verificar firma (solo para leer claims públicos en cliente)
    function decodeJwtPayload(token) {
        try {
            const parts = token.split('.');
            if (parts.length !== 3) return null;
            const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            const json = decodeURIComponent(
                atob(base64)
                    .split('')
                    .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                    .join('')
            );
            return JSON.parse(json);
        } catch {
            return null;
        }
    }

    // Captura sesión de OAuth si Supabase redirigió con #access_token=...
    function captureOAuthHashSession() {
        try {
            const hash = window.location.hash;
            if (!hash || !hash.includes('access_token=')) return false;

            const params = new URLSearchParams(hash.substring(1));
            const accessToken = params.get('access_token');
            if (!accessToken) return false;

            const payload = decodeJwtPayload(accessToken) || {};
            const userMetadata = payload.user_metadata || {};
            const sessionData = {
                user: {
                    id: payload.sub || '',
                    email: payload.email || userMetadata.email || '',
                    user_metadata: userMetadata
                },
                access_token: accessToken
            };
            saveSession(sessionData);

            // Limpiar el hash de la URL sin recargar
            if (window.history && window.history.replaceState) {
                window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }
            return true;
        } catch {
            return false;
        }
    }

    // 1. Inicializar cliente Supabase con credenciales públicas de /api/config
    async function initSupabase() {
        if (supabase) return supabase;
        try {
            const res = await fetch('/api/config');
            const json = await res.json();
            const cfg = json.data || {};
            const url = cfg.supabase_url;
            const anon = cfg.supabase_anon_key;
            const globalSupabase = window.supabase;
            if (url && anon && globalSupabase && typeof globalSupabase.createClient === 'function') {
                supabase = globalSupabase.createClient(url, anon, {
                    auth: { autoRefreshToken: false, persistSession: false }
                });
            }
        } catch (e) {
            console.warn('No se pudo inicializar Supabase Auth:', e.message);
        }
        return supabase;
    }

    // 2. Utilidades de sesión localStorage
    function saveSession(session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }

    function getSession() {
        try {
            const raw = localStorage.getItem(SESSION_KEY);
            if (!raw) return null;
            const s = JSON.parse(raw);
            if (!s || !s.access_token) return null;
            return s;
        } catch {
            return null;
        }
    }

    function clearSession() {
        localStorage.removeItem(SESSION_KEY);
    }

    // Intentar capturar OAuth hash inmediatamente al cargar el script
    captureOAuthHashSession();

    // 3. Timer de inactividad (30 min)
    function resetInactivityTimer() {
        if (inactivityTimer) clearTimeout(inactivityTimer);
        inactivityTimer = setTimeout(() => {
            clearSession();
            alert('Tu sesión ha expirado por inactividad (30 min). Por favor inicia sesión nuevamente.');
            if (!window.location.pathname.includes('login.html')) {
                window.location.href = 'login.html?redirect=' + encodeURIComponent(window.location.href);
            }
        }, INACTIVITY_MS);
    }

    function startInactivityListener() {
        ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'].forEach(evt => {
            window.addEventListener(evt, resetInactivityTimer, { passive: true });
        });
        resetInactivityTimer();
    }

    function stopInactivityListener() {
        if (inactivityTimer) clearTimeout(inactivityTimer);
        ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'].forEach(evt => {
            window.removeEventListener(evt, resetInactivityTimer);
        });
    }

    function resolveRedirectUrl(target) {
        if (!target) return window.location.origin + '/agendar.html';
        try {
            const u = new URL(target, window.location.origin);
            if (u.origin === window.location.origin) return u.href;
        } catch {}
        return window.location.origin + '/agendar.html';
    }

    // 4. API pública
    const YESSY_AUTH = {
        async init() {
            captureOAuthHashSession();
            await initSupabase();
            if (this.isAuthenticated()) {
                startInactivityListener();
            }
        },

        async signUp(email, password, fullName = '') {
            const client = await initSupabase();
            if (!client) throw new Error('Supabase no disponible');
            const options = fullName ? { data: { full_name: fullName.trim() } } : undefined;
            const { data, error } = await client.auth.signUp({ email, password, options });
            if (error) throw new Error(error.message);
            if (data.session) {
                saveSession({
                    user: {
                        id: data.user.id,
                        email: data.user.email,
                        user_metadata: data.user.user_metadata || (fullName ? { full_name: fullName.trim() } : {})
                    },
                    access_token: data.session.access_token
                });
                startInactivityListener();
            }
            return data;
        },

        async signIn(email, password) {
            const client = await initSupabase();
            if (!client) throw new Error('Supabase no disponible');
            const { data, error } = await client.auth.signInWithPassword({ email, password });
            if (error) throw new Error(error.message);
            if (data.session) {
                saveSession({
                    user: {
                        id: data.user.id,
                        email: data.user.email,
                        user_metadata: data.user.user_metadata || {}
                    },
                    access_token: data.session.access_token
                });
                startInactivityListener();
            }
            return data;
        },

        async signInWithGoogle(redirectTarget = null) {
            const client = await initSupabase();
            if (!client) throw new Error('Supabase no disponible');
            const redirectTo = resolveRedirectUrl(redirectTarget || sessionStorage.getItem(RETURN_KEY));
            const { data, error } = await client.auth.signInWithOAuth({
                provider: 'google',
                options: { redirectTo }
            });
            if (error) throw new Error(error.message);
            return data;
        },

        logout() {
            clearSession();
            stopInactivityListener();
            window.location.href = 'login.html';
        },

        getSession() {
            return getSession();
        },

        isAuthenticated() {
            return !!getSession();
        },

        getDisplayName() {
            const session = getSession();
            if (!session || !session.user) return '';
            const meta = session.user.user_metadata || {};
            if (meta.full_name) return meta.full_name;
            if (meta.name) return meta.name;
            if (session.user.email) return session.user.email.split('@')[0];
            return 'Clienta';
        },

        // Protege páginas que requieren sesión; si no hay sesión redirige a login guardando URL de retorno
        requireAuth(returnUrl = window.location.pathname + window.location.search) {
            captureOAuthHashSession();
            if (!this.isAuthenticated()) {
                sessionStorage.setItem(RETURN_KEY, returnUrl);
                window.location.replace('login.html?redirect=' + encodeURIComponent(returnUrl));
                return false;
            }
            return true;
        },

        // Rellena campos de nombre y correo en un formulario dado (por id o selector)
        autoFillForm(formSelector) {
            const session = getSession();
            if (!session || !session.user) return;
            const root = typeof formSelector === 'string' ? document.querySelector(formSelector) : formSelector;
            if (!root) return;

            const emailInput = root.querySelector('input[name="correo"], input[name="email"], input#order-correo, input[type="email"]');
            const nameInput = root.querySelector('input[name="nombre_cliente"], input[name="nombre"], input#order-nombre');

            const email = session.user.email || '';
            const meta = session.user.user_metadata || {};
            const fullName = meta.full_name || meta.name || (email ? email.split('@')[0] : '');

            if (emailInput && email && !emailInput.value) {
                emailInput.value = email;
            }
            if (nameInput && fullName && !nameInput.value) {
                nameInput.value = fullName;
            }
        }
    };

    // Exponer globalmente
    window.YESSY_AUTH = YESSY_AUTH;

    // Auto-inicializar en DOMContentLoaded
    
    // Ventana flotante de Mis Citas y Tickets para la clienta
    function mountMyAppointmentsUI() {
        const session = getSession();
        if (!session || !session.user) return;
        if (document.getElementById('btn-nav-mis-citas')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btn-nav-mis-citas';
        btn.textContent = '📅 Citas y Pedidos';
        btn.style.cssText = 'background:#FFF8F0; color:var(--color-accent-dark, #8C5A3C); border:1px solid var(--color-border, #E6DCD3); border-radius:999px; padding:0.35rem 0.85rem; font-size:0.82rem; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:0.3rem; margin-right:0.35rem;';
        btn.addEventListener('click', () => YESSY_AUTH.openMyAppointmentsModal());

        const header = document.querySelector('header');
        if (header) {
            const logoutBtn = Array.from(header.querySelectorAll('button, a')).find(el => /salir|cerrar/i.test(el.textContent || ''));
            if (logoutBtn && logoutBtn.parentElement) {
                logoutBtn.parentElement.insertBefore(btn, logoutBtn);
                return;
            }
            const nav = header.querySelector('nav') || header;
            nav.appendChild(btn);
        }
    }

    YESSY_AUTH.openMyAppointmentsModal = async function () {
        const session = getSession();
        if (!session || !session.user) {
            window.location.href = 'login.html';
            return;
        }
        let modal = document.getElementById('yessy-mis-citas-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'yessy-mis-citas-modal';
            modal.style.cssText = 'position:fixed; inset:0; background:rgba(0,0,0,0.65); display:flex; align-items:center; justify-content:center; z-index:9999; padding:1rem;';
            modal.innerHTML = `
                <div style="background:#fff; border-radius:18px; max-width:640px; width:100%; max-height:86vh; display:flex; flex-direction:column; box-shadow:0 20px 50px rgba(0,0,0,0.3); overflow:hidden;">
                    <div style="padding:1.1rem 1.4rem; border-bottom:1px solid #eee; display:flex; justify-content:space-between; align-items:center; background:#FAF7F5;">
                        <div>
                            <strong style="font-size:1.08rem; color:#2C221E;">📅 Mis Citas y Pedidos</strong>
                            <div style="font-size:0.8rem; color:#7A6A63;">Consulta tus próximas citas o descarga tus tickets anteriores</div>
                        </div>
                        <button type="button" id="close-mis-citas-modal" style="border:none; background:#EAE2DC; width:32px; height:32px; border-radius:50%; font-weight:700; cursor:pointer;">X</button>
                    </div>
                    <div style="padding:0.75rem 1.4rem 0; display:flex; gap:0.5rem;">
                        <button type="button" id="mc-tab-activas" style="border:none; background:#8C5A3C; color:#fff; padding:0.4rem 0.9rem; border-radius:999px; font-size:0.82rem; font-weight:700; cursor:pointer;">Próximas / Activas</button>
                        <button type="button" id="mc-tab-archivadas" style="border:none; background:#F3EDE8; color:#5A4A42; padding:0.4rem 0.9rem; border-radius:999px; font-size:0.82rem; font-weight:600; cursor:pointer;">Historial Citas</button>
                        <button type="button" id="mc-tab-pedidos" style="border:none; background:#F3EDE8; color:#5A4A42; padding:0.4rem 0.9rem; border-radius:999px; font-size:0.82rem; font-weight:600; cursor:pointer;">🛍️ Mis Pedidos</button>
                    </div>
                    <div id="mc-list-body" style="padding:1rem 1.4rem 1.4rem; overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:0.75rem;">
                        <div style="text-align:center; padding:2rem; color:#7A6A63;">Cargando tus citas...</div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
            modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
            document.getElementById('close-mis-citas-modal').addEventListener('click', () => { modal.style.display = 'none'; });
        }

        modal.style.display = 'flex';
        const bodyEl = document.getElementById('mc-list-body');
        bodyEl.innerHTML = '<div style="text-align:center; padding:2rem; color:#7A6A63;">Cargando tus citas...</div>';

        let allUserCitas = [];
        let allUserPedidos = [];
        let activeTab = 'activas';

        const renderPedidosList = () => {
            if (!allUserPedidos.length) {
                bodyEl.innerHTML = `<div style="text-align:center; padding:2rem; color:#7A6A63; background:#FAF7F5; border-radius:12px;">Aún no tienes pedidos registrados.<br><a href="pedidos.html" style="display:inline-block; margin-top:0.75rem; color:#8C5A3C; font-weight:700;">Ir a la tienda →</a></div>`;
                return;
            }
            bodyEl.innerHTML = allUserPedidos.map(p => {
                const folio = p.folio || ('#' + p.id);
                const items = Array.isArray(p.items_json) ? p.items_json : [];
                const itemsDesc = items.map(it => `${it.cantidad}x ${it.nombre}`).join(', ') || 'Productos de tienda';
                const total = Number(p.monto_total ?? p.total ?? 0).toFixed(2);
                const qrSrc = p.codigo_qr || ('https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=' + encodeURIComponent(folio));
                const msg = `Hola Yessy, te escribo por mi pedido ${folio} (${itemsDesc}) para acordar fecha y hora de entrega.`;
                return `
                    <div style="border:1px solid #E6DCD3; border-radius:12px; padding:0.9rem 1rem; background:#fff; display:flex; flex-direction:column; gap:0.55rem;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem; flex-wrap:wrap;">
                            <div>
                                <div style="font-size:0.76rem; font-weight:700; color:#8C5A3C;">PEDIDO ${folio} • ${(p.estado_pedido || 'pendiente').toUpperCase()}</div>
                                <div style="font-weight:700; font-size:0.95rem; color:#2C221E; margin:0.15rem 0;">${itemsDesc}</div>
                                <div style="font-size:0.82rem; color:#6E5D56;">Entrega: ${p.tipo_entrega === 'estudio' ? 'Estudio' : 'Domicilio'} • Total: <strong>${total} MXN</strong></div>
                            </div>
                            <button type="button" onclick="this.parentElement.nextElementSibling.style.display = this.parentElement.nextElementSibling.style.display === 'none' ? 'block' : 'none'" style="background:#FFF3E0; color:#E65100; border:1px solid #FFCC80; border-radius:8px; padding:0.38rem 0.7rem; font-size:0.78rem; font-weight:700; cursor:pointer;">🎫 Ticket QR</button>
                        </div>
                        <div style="display:none; padding:0.75rem; background:#FAF7F5; border-radius:10px; text-align:center; border-top:1px dashed #E6DCD3;">
                            <img src="${qrSrc}" alt="QR ${folio}" style="width:130px; height:130px; border-radius:8px; border:1px solid #ddd; background:#fff; padding:4px;">
                        </div>
                        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; padding-top:0.35rem; border-top:1px solid #F3EDE8;">
                            <button type="button" onclick="try{localStorage.setItem('yessy_chat_prefill', ${JSON.stringify(msg)});}catch(e){} window.location.href='chat.html';" style="flex:1; border:none; background:#8C5A3C; color:#fff; border-radius:8px; padding:0.42rem 0.7rem; font-size:0.78rem; font-weight:700; cursor:pointer;">💬 Acordar en Chat</button>
                            <a href="https://wa.me/5215613773495?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" style="flex:1; text-align:center; background:#25D366; color:#fff; border-radius:8px; padding:0.42rem 0.7rem; font-size:0.78rem; font-weight:700; text-decoration:none;">📱 WhatsApp</a>
                        </div>
                    </div>
                `;
            }).join('');
        };

        const renderList = () => {
            if (activeTab === 'pedidos') { renderPedidosList(); return; }
            const list = allUserCitas.filter(c => {
                const st = (c.estado_cita || 'pendiente').toLowerCase();
                return activeTab === 'archivadas' ? (st === 'archivada' || st === 'cancelada') : (st !== 'archivada' && st !== 'cancelada');
            });
            if (!list.length) {
                bodyEl.innerHTML = `<div style="text-align:center; padding:2rem; color:#7A6A63; background:#FAF7F5; border-radius:12px;">No tienes citas en esta sección.<br><a href="agendar.html" style="display:inline-block; margin-top:0.75rem; color:#8C5A3C; font-weight:700;">Agendar nueva cita →</a></div>`;
                return;
            }
            bodyEl.innerHTML = list.map(c => {
                const folio = c.folio || ('YN-' + c.id);
                const srv = c.servicio_nombre || 'Servicio de Uñas';
                const total = Number(c.monto_total ?? c.total_estimado ?? 0).toFixed(2);
                const qrSrc = c.codigo_qr || ('https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=' + encodeURIComponent(folio));
                return `
                    <div style="border:1px solid #E6DCD3; border-radius:12px; padding:0.9rem 1rem; background:#fff; display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap;">
                        <div>
                            <div style="font-size:0.76rem; font-weight:700; color:#8C5A3C;">FOLIO ${folio} • ${(c.estado_cita || 'pendiente').toUpperCase()}</div>
                            <div style="font-weight:700; font-size:0.98rem; color:#2C221E; margin:0.15rem 0;">${srv}</div>
                            <div style="font-size:0.83rem; color:#6E5D56;">Fecha: ${c.fecha_cita || ''} • Hora: ${(c.hora_cita || '').slice(0,5)} • Total: <strong>${total} MXN</strong></div>
                        </div>
                        <button type="button" onclick="this.nextElementSibling.style.display = this.nextElementSibling.style.display === 'none' ? 'block' : 'none'" style="background:#FFF3E0; color:#E65100; border:1px solid #FFCC80; border-radius:8px; padding:0.4rem 0.75rem; font-size:0.8rem; font-weight:700; cursor:pointer;">🎫 Ver Ticket / QR</button>
                        <div style="display:none; width:100%; margin-top:0.5rem; padding-top:0.65rem; border-top:1px dashed #E6DCD3; text-align:center; background:#FAF7F5; border-radius:10px; padding:0.75rem;">
                            <div style="font-weight:700; font-size:0.85rem; margin-bottom:0.35rem;">Ticket Digital Yessy Nails • ${folio}</div>
                            <img src="${qrSrc}" alt="QR ${folio}" style="width:135px; height:135px; border-radius:8px; border:1px solid #ddd; background:#fff; padding:4px;">
                            <div style="font-size:0.76rem; color:#6E5D56; margin-top:0.35rem;">Presenta este código en sucursal para validar tu cita.</div>
                        </div>
                    </div>
                `;
            }).join('');
        };

        const btnAct = document.getElementById('mc-tab-activas');
        const btnArc = document.getElementById('mc-tab-archivadas');
        const btnPed = document.getElementById('mc-tab-pedidos');
        const syncTabs = () => {
            [btnAct, btnArc, btnPed].forEach(b => { if (b) { b.style.background = '#F3EDE8'; b.style.color = '#5A4A42'; } });
            const cur = activeTab === 'pedidos' ? btnPed : (activeTab === 'archivadas' ? btnArc : btnAct);
            if (cur) { cur.style.background = '#8C5A3C'; cur.style.color = '#fff'; }
        };
        btnAct.onclick = () => { activeTab = 'activas'; syncTabs(); renderList(); };
        btnArc.onclick = () => { activeTab = 'archivadas'; syncTabs(); renderList(); };
        if (btnPed) btnPed.onclick = () => { activeTab = 'pedidos'; syncTabs(); renderList(); };

        try {
            const params = new URLSearchParams();
            if (session.user.email) params.set('email', session.user.email);
            if (session.user.id) params.set('cliente_id', session.user.id);
            const displayName = (typeof this.getDisplayName === 'function') ? this.getDisplayName() : '';
            if (displayName && displayName !== 'Clienta') params.set('nombre', displayName);
            try {
                const localIds = JSON.parse(localStorage.getItem('yessy_my_appointment_ids') || '[]');
                if (Array.isArray(localIds) && localIds.length) params.set('ids', localIds.join(','));
            } catch (_) {}
            const pedParams = new URLSearchParams(params.toString());
            try {
                const pedIds = JSON.parse(localStorage.getItem('yessy_my_pedido_ids') || '[]');
                if (Array.isArray(pedIds) && pedIds.length) pedParams.set('ids', pedIds.join(','));
            } catch (_) {}
            const [res, pedRes] = await Promise.all([
                fetch('/api/citas/mias?' + params.toString(), { cache: 'no-store' }),
                fetch('/api/pedidos/mios?' + pedParams.toString(), { cache: 'no-store' }).catch(() => null)
            ]);
            const json = await res.json();
            const pedJson = pedRes ? await pedRes.json().catch(() => ({})) : {};
            allUserCitas = (json && json.data) || [];
            allUserPedidos = (pedJson && pedJson.data) || [];
            renderList();
        } catch (err) {
            bodyEl.innerHTML = '<div style="text-align:center; padding:1.5rem; color:#C62828;">No se pudieron cargar tus citas en este momento.</div>';
        }
    };

document.addEventListener('DOMContentLoaded', () => {
    YESSY_AUTH.init();
    setTimeout(mountMyAppointmentsUI, 150);
    setTimeout(mountMyAppointmentsUI, 600);
});
})();
