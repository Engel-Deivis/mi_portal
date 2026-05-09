// Lógica de la página de login

const form     = document.getElementById('login-form');
const errorBox = document.getElementById('error-box');
const submitBtn = document.getElementById('submit-btn');

function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
}

function hideError() {
    errorBox.classList.add('hidden');
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();

    const email    = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    submitBtn.disabled    = true;
    submitBtn.textContent = 'Verificando…';

    try {
        const res  = await fetch('/auth/login', {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ email, password }),
        });
        const data = await res.json();

        if (!res.ok) {
            showError(data.error || 'Error al iniciar sesión');
            return;
        }

        // El servidor guardó el token en httpOnly cookie — solo redirigimos
        sessionStorage.setItem('cp_user_name', data.partner_name || data.email);
        window.location.href = '/dashboard';

    } catch (err) {
        showError('No se pudo conectar con el servidor. Intenta de nuevo.');
    } finally {
        submitBtn.disabled    = false;
        submitBtn.textContent = 'Iniciar Sesión';
    }
});
