document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
});

async function handleLogin(e) {
    e.preventDefault();

    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Login failed');
        }

        // Store token
        localStorage.setItem('authToken', data.token);

        // Redirect to home page
        window.location.href = '/index2';

    } catch (error) {
        console.error('Login error:', error);
        alert(`Ошибка входа: ${error.message}`);
    }
}

async function handleRegister(e) {
    e.preventDefault();

    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm-password').value;

    if (password !== confirmPassword) {
        alert('Пароли не совпадают');
        return;
    }

    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Registration failed');
        }

        // Store token
        localStorage.setItem('authToken', data.token);

        // Redirect to home page
        window.location.href = '/index2';

    } catch (error) {
        console.error('Registration error:', error);
        alert(`Ошибка регистрации: ${error.message}`);
    }
}

// Check if user is already authenticated
function checkAuth() {
    const token = localStorage.getItem('authToken');
    if (token) {
        window.location.href = '/index2';
    }
}

// Call checkAuth on auth pages
if (window.location.pathname === '/login' || window.location.pathname === '/register') {
    checkAuth();
}