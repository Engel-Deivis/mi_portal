'use strict';

const express      = require('express');
const cookieParser = require('cookie-parser');
const path         = require('path');

const app          = express();
const ODOO_URL     = process.env.ODOO_BASE_URL || 'http://localhost:8069';
const PORT         = process.env.PORT || 3000;
const TOKEN_COOKIE = 'cp_token';

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// ── Auth ──────────────────────────────────────────────────────────────────────

app.post('/auth/login', async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
        return res.status(400).json({ error: 'Email y contraseña requeridos' });
    }

    try {
        const r = await fetch(`${ODOO_URL}/api/auth/login`, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ email, password }),
        });
        const data = await r.json();

        if (!r.ok) return res.status(r.status).json(data);

        // Guardamos el token en una cookie httpOnly — no accesible desde JS del navegador
        res.cookie(TOKEN_COOKIE, data.token, {
            httpOnly: true,
            secure:   process.env.NODE_ENV === 'production',
            maxAge:   24 * 60 * 60 * 1000,   // 24 horas
            sameSite: 'lax',
        });

        return res.json({ partner_name: data.partner_name, email: data.email });
    } catch (e) {
        return res.status(503).json({ error: 'No se pudo conectar con el servidor Odoo' });
    }
});

app.post('/auth/logout', async (req, res) => {
    const token = req.cookies[TOKEN_COOKIE];
    if (token) {
        try {
            await fetch(`${ODOO_URL}/api/auth/logout`, {
                method:  'POST',
                headers: { Authorization: `Bearer ${token}` },
            });
        } catch (_) { /* ignoramos errores al invalidar el token remoto */ }
    }
    res.clearCookie(TOKEN_COOKIE);
    res.json({ message: 'Sesión cerrada' });
});

// ── Proxy helper ──────────────────────────────────────────────────────────────

function odooProxy(odooPath, method = 'GET') {
    return async (req, res) => {
        const token = req.cookies[TOKEN_COOKIE];
        if (!token) return res.status(401).json({ error: 'No autenticado' });

        try {
            const opts = {
                method,
                headers: {
                    Authorization:   `Bearer ${token}`,
                    'Content-Type':  'application/json',
                },
            };
            if (method !== 'GET' && req.body && Object.keys(req.body).length) {
                opts.body = JSON.stringify(req.body);
            }

            const r    = await fetch(`${ODOO_URL}${odooPath}`, opts);
            const data = await r.json();
            return res.status(r.status).json(data);
        } catch (e) {
            return res.status(503).json({ error: 'Error conectando con Odoo' });
        }
    };
}

// ── Rutas API (proxeadas a Odoo) ──────────────────────────────────────────────

app.get('/api/me',       odooProxy('/api/me'));
app.get('/api/orders',   odooProxy('/api/orders'));
app.get('/api/invoices', odooProxy('/api/invoices'));
app.get('/api/tickets',  odooProxy('/api/tickets'));
app.post('/api/tickets', odooProxy('/api/tickets', 'POST'));
app.get('/api/health',   odooProxy('/api/health'));

// ── SPA fallback ──────────────────────────────────────────────────────────────

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Customer Portal corriendo en http://localhost:${PORT}`);
    console.log(`Backend Odoo: ${ODOO_URL}`);
});
