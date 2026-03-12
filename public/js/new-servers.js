document.addEventListener('DOMContentLoaded', function() {
    // Check if user is authenticated
    const token = localStorage.getItem('authToken');

    // Update navigation based on auth status
    updateNavigation(token);

    // Load new servers
    loadNewServers();

    // Add event listeners for logout
    setupEventListeners();
});

function updateNavigation(token) {
    const authLinks = document.querySelectorAll('nav ul li a[href="/login"], nav ul li a[href="/register"]');
    const nav = document.querySelector('nav ul');

    if (token) {
        // User is logged in
        authLinks.forEach(link => link.style.display = 'none');

        // Add logout button if not already present
        if (!document.getElementById('logout-btn')) {
            const logoutLi = document.createElement('li');
            logoutLi.innerHTML = '<a href="#" id="logout-btn">Выйти</a>';
            nav.appendChild(logoutLi);
        }

        // Add add server button if not already present
        if (!document.querySelector('nav ul li a[href="/add-server.html"]')) {
            const addServerLi = document.createElement('li');
            addServerLi.innerHTML = '<a href="/add-server.html">Добавить сервер</a>';
            nav.insertBefore(addServerLi, nav.firstChild);
        }
    }
}

function setupEventListeners() {
    // Logout functionality
    document.addEventListener('click', function(e) {
        if (e.target.id === 'logout-btn') {
            e.preventDefault();
            localStorage.removeItem('authToken');
            window.location.href = '/';
        }
    });
}

async function loadNewServers() {
    try {
        const response = await fetch('/api/servers/new');
        const servers = await response.json();

        const container = document.getElementById('servers-container');
        container.innerHTML = '';

        if (servers.length === 0) {
            container.innerHTML = '<div class="text-center">Новых серверов нет</div>';
            return;
        }

        servers.forEach(server => {
            const serverCard = createServerCard(server);
            container.appendChild(serverCard);
        });

        // Add click event to server cards
        document.querySelectorAll('.server-card').forEach(card => {
            card.addEventListener('click', function() {
                const serverId = this.dataset.id;
                window.location.href = `/server.html?id=${serverId}`;
            });
        });

    } catch (error) {
        console.error('Error loading new servers:', error);
        document.getElementById('servers-container').innerHTML =
            '<div class="text-center error">Ошибка загрузки новых серверов</div>';
    }
}

function createServerCard(server) {
    const card = document.createElement('div');
    card.className = 'server-card';
    card.dataset.id = server.id;

    const ratingClass = server.rating >= 0 ? 'rating' : 'rating negative';
    const ratingSymbol = server.rating >= 0 ? '↑' : '↓';
    
    // Determine which address to display (domain or IP)
    const displayAddress = server.domain || server.ip_address;

    card.innerHTML = `
        ${server.banner_url ? `<div class="server-banner"><img src="${server.banner_url}" alt="${server.name} banner" onerror="this.style.display='none'"></div>` : ''}
        <h3>${server.name}</h3>
        <p>${server.description || 'Описание отсутствует'}</p>
        <div class="ip">${displayAddress}</div>
        <div class="server-status">
            <div class="online-indicator ${server.current_online > 0 ? 'online' : 'offline'}"></div>
            <span class="online-count">${server.current_online} игроков онлайн</span>
        </div>
        <div class="${ratingClass}">
            ${ratingSymbol} ${Math.abs(server.rating)} рейтинга
        </div>
        <div class="server-tags">
            ${server.tags ? server.tags.map(tag => `<span class="tag">${tag}</span>`).join('') : ''}
        </div>
        <div class="server-meta">
            <div class="meta-item">
                <span class="meta-label">ID:</span>
                <span class="meta-value">${server.id}</span>
            </div>
        </div>
        <div class="new-badge">НОВЫЙ</div>
    `;

    return card;
}

// Copy IP functionality
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        alert('Адрес скопирован в буфер обмена!');
    }).catch(err => {
        console.error('Failed to copy: ', err);
    });
}