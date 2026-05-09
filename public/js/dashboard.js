// Dashboard: carga datos del portal y gestiona la UI

// ── Estado y utilidades ───────────────────────────────────────────────────────

const sections = ['orders', 'invoices', 'tickets'];
let ticketsLoaded = false;

function fmtDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtMoney(amount, symbol = '') {
    const n = Number(amount || 0).toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return symbol ? `${symbol} ${n}` : n;
}

function badge(text, color) {
    const colors = {
        green:  'bg-green-100 text-green-700',
        yellow: 'bg-yellow-100 text-yellow-700',
        red:    'bg-red-100 text-red-700',
        blue:   'bg-blue-100 text-blue-700',
        gray:   'bg-gray-100 text-gray-600',
        purple: 'bg-purple-100 text-purple-700',
    };
    const cls = colors[color] || colors.gray;
    return `<span class="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${cls}">${text}</span>`;
}

// ── Navegación entre secciones ────────────────────────────────────────────────

function showSection(name) {
    sections.forEach(s => {
        document.getElementById(`section-${s}`).classList.add('hidden');
    });
    document.getElementById(`section-${name}`).classList.remove('hidden');

    // Actualiza título del header
    const titles = { orders: 'Mis Pedidos', invoices: 'Facturas', tickets: 'Soporte' };
    document.getElementById('section-title').textContent = titles[name] || name;

    // Resalta el botón de nav activo
    document.querySelectorAll('.nav-btn').forEach(btn => {
        const isActive = btn.dataset.section === name;
        btn.classList.toggle('bg-brand-50',  isActive);
        btn.classList.toggle('text-brand-600', isActive);
        btn.classList.toggle('font-semibold',  isActive);
    });

    // Carga lazy: solo cargamos tickets al primer acceso
    if (name === 'tickets' && !ticketsLoaded) {
        loadTickets();
        ticketsLoaded = true;
    }
}

// ── Carga de datos ────────────────────────────────────────────────────────────

async function apiFetch(path) {
    const res = await fetch(path);
    if (res.status === 401) {
        window.location.href = '/';
        throw new Error('No autenticado');
    }
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Error ${res.status}`);
    }
    return res.json();
}

async function loadOrders() {
    const loading = document.getElementById('orders-loading');
    const table   = document.getElementById('orders-table');
    const empty   = document.getElementById('orders-empty');
    const tbody   = document.getElementById('orders-body');

    try {
        const data = await apiFetch('/api/orders');
        loading.classList.add('hidden');

        if (!data.orders.length) {
            empty.classList.remove('hidden');
            return;
        }

        const estadoColor = {
            borrador: 'gray', confirmado: 'blue', en_proceso: 'yellow',
            entregado: 'green', cancelado: 'red',
        };

        tbody.innerHTML = data.orders.map(o => `
            <tr class="hover:bg-gray-50 transition">
                <td class="px-5 py-3 font-medium text-gray-900">${o.name}</td>
                <td class="px-5 py-3 text-gray-600">${o.cliente || '—'}</td>
                <td class="px-5 py-3 text-gray-600">${fmtDate(o.fecha)}</td>
                <td class="px-5 py-3 text-right font-medium text-gray-900">
                    ${fmtMoney(o.monto_total, o.moneda)}
                </td>
                <td class="px-5 py-3 text-center">
                    ${badge(o.estado_label, estadoColor[o.estado] || 'gray')}
                </td>
            </tr>
        `).join('');

        table.classList.remove('hidden');
    } catch (err) {
        loading.textContent = `Error: ${err.message}`;
    }
}

async function loadInvoices() {
    const loading = document.getElementById('invoices-loading');
    const table   = document.getElementById('invoices-table');
    const empty   = document.getElementById('invoices-empty');
    const tbody   = document.getElementById('invoices-body');

    try {
        const data = await apiFetch('/api/invoices');
        loading.classList.add('hidden');

        if (!data.invoices.length) {
            empty.classList.remove('hidden');
            return;
        }

        const pagoColor = {
            not_paid: 'yellow', in_payment: 'blue',
            paid: 'green', partial: 'purple', reversed: 'gray',
        };

        tbody.innerHTML = data.invoices.map(f => `
            <tr class="hover:bg-gray-50 transition">
                <td class="px-5 py-3 font-medium text-gray-900">${f.name}</td>
                <td class="px-5 py-3 text-gray-600">${f.cliente || '—'}</td>
                <td class="px-5 py-3 text-gray-600">${fmtDate(f.fecha)}</td>
                <td class="px-5 py-3 text-right font-medium text-gray-900">
                    ${fmtMoney(f.monto_total, f.moneda)}
                </td>
                <td class="px-5 py-3 text-right text-gray-600">
                    ${fmtMoney(f.monto_pendiente, f.moneda)}
                </td>
                <td class="px-5 py-3 text-center">
                    ${badge(f.estado_pago_label, pagoColor[f.estado_pago] || 'gray')}
                </td>
            </tr>
        `).join('');

        table.classList.remove('hidden');
    } catch (err) {
        loading.textContent = `Error: ${err.message}`;
    }
}

async function loadTickets() {
    const loading = document.getElementById('tickets-loading');
    const table   = document.getElementById('tickets-table');
    const empty   = document.getElementById('tickets-empty');
    const tbody   = document.getElementById('tickets-body');

    try {
        const data = await apiFetch('/api/tickets');
        loading.classList.add('hidden');

        renderTickets(tbody, table, empty, data.tickets);
    } catch (err) {
        loading.textContent = `Error: ${err.message}`;
    }
}

function renderTickets(tbody, table, empty, tickets) {
    if (!tickets.length) {
        empty.classList.remove('hidden');
        table.classList.add('hidden');
        return;
    }

    const estadoColor = {
        abierto: 'blue', en_proceso: 'yellow', resuelto: 'green', cerrado: 'gray',
    };
    const prioColor = { '0': 'gray', '1': 'yellow', '2': 'red' };

    tbody.innerHTML = tickets.map(t => `
        <tr class="hover:bg-gray-50 transition">
            <td class="px-5 py-3 font-medium text-gray-900">${t.name}</td>
            <td class="px-5 py-3 text-gray-600">${fmtDate(t.create_date)}</td>
            <td class="px-5 py-3 text-center">
                ${badge(t.prioridad_label, prioColor[t.prioridad] || 'gray')}
            </td>
            <td class="px-5 py-3 text-center">
                ${badge(t.estado_label, estadoColor[t.estado] || 'gray')}
            </td>
            <td class="px-5 py-3 text-gray-600 text-xs max-w-xs truncate">
                ${t.respuesta || '<span class="text-gray-400 italic">Pendiente de respuesta</span>'}
            </td>
        </tr>
    `).join('');

    table.classList.remove('hidden');
    empty.classList.add('hidden');
}

// ── Formulario de nuevo ticket ────────────────────────────────────────────────

document.getElementById('new-ticket-btn').addEventListener('click', () => {
    document.getElementById('new-ticket-form').classList.toggle('hidden');
});

document.getElementById('cancel-ticket').addEventListener('click', () => {
    document.getElementById('new-ticket-form').classList.add('hidden');
    document.getElementById('ticket-error').classList.add('hidden');
    document.getElementById('ticket-name').value = '';
    document.getElementById('ticket-description').value = '';
    document.getElementById('ticket-prioridad').value = '0';
});

document.getElementById('submit-ticket').addEventListener('click', async () => {
    const btn   = document.getElementById('submit-ticket');
    const errEl = document.getElementById('ticket-error');
    const name  = document.getElementById('ticket-name').value.trim();

    errEl.classList.add('hidden');

    if (!name) {
        errEl.textContent = 'El asunto es requerido.';
        errEl.classList.remove('hidden');
        return;
    }

    btn.disabled    = true;
    btn.textContent = 'Enviando…';

    try {
        const res = await fetch('/api/tickets', {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                description: document.getElementById('ticket-description').value,
                prioridad:   document.getElementById('ticket-prioridad').value,
            }),
        });

        if (res.status === 401) { window.location.href = '/'; return; }

        const data = await res.json();
        if (!res.ok) {
            errEl.textContent = data.error || 'Error al crear el ticket';
            errEl.classList.remove('hidden');
            return;
        }

        // Éxito: cerramos el form y recargamos la lista
        document.getElementById('cancel-ticket').click();
        ticketsLoaded = false;
        loadTickets();

    } catch (e) {
        errEl.textContent = 'Error de conexión. Intenta de nuevo.';
        errEl.classList.remove('hidden');
    } finally {
        btn.disabled    = false;
        btn.textContent = 'Enviar Ticket';
    }
});

// ── Logout ────────────────────────────────────────────────────────────────────

document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/auth/logout', { method: 'POST' }).catch(() => {});
    sessionStorage.clear();
    window.location.href = '/';
});

// ── Inicialización ────────────────────────────────────────────────────────────

async function init() {
    // Muestra nombre de usuario desde sessionStorage (guardado al login)
    const name = sessionStorage.getItem('cp_user_name') || '';
    document.getElementById('user-name').textContent    = name || 'Usuario';
    document.getElementById('user-initial').textContent = name ? name[0].toUpperCase() : '?';

    // Si no hay nombre en sesión, verificamos que la cookie es válida
    if (!name) {
        try {
            const data = await apiFetch('/api/me');
            document.getElementById('user-name').textContent    = data.name;
            document.getElementById('user-initial').textContent = data.name[0].toUpperCase();
            sessionStorage.setItem('cp_user_name', data.name);
        } catch (_) {
            // apiFetch ya redirige a / si recibe 401
        }
    }

    // Activa la sección de pedidos y carga sus datos
    showSection('orders');
    loadOrders();
    loadInvoices();  // pre-carga en paralelo para respuesta más rápida al cambiar de tab
}

init();
