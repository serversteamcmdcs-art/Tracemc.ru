document.addEventListener('DOMContentLoaded', function() {
    // Check if user is authenticated
    const token = localStorage.getItem('authToken');

    // Update navigation based on auth status
    updateNavigation(token);

    // Load servers
    loadServers();

    // Add event listeners
    setupEventListeners();
});

function updateNavigation(token) {
    const authLinks = document.querySelectorAll('nav ul li a[href="/login"], nav ul li a[href="/register"]');
    const nav = document.querySelector('nav ul');

    if (token) {
        // User is logged in
        authLinks.forEach(link => link.style.display = 'none');

        // Add logout button
        const logoutLi = document.createElement('li');
        logoutLi.innerHTML = '<a href="#" id="logout-btn">Выйти</a>';
        nav.appendChild(logoutLi);

        // Add add server button
        const addServerLi = document.createElement('li');
        addServerLi.innerHTML = '<a href="/add-server.html">Добавить сервер</a>';
        nav.insertBefore(addServerLi, nav.firstChild);
    }
}

function setupEventListeners() {
    // Logout functionality
    document.addEventListener('click', function(e) {
        if (e.target.id === 'logout-btn') {
            e.preventDefault();
            localStorage.removeItem('authToken');
            window.location.href = '/index2';
        }
    });
}

async function loadServers() {
    try {
        const response = await fetch('/api/servers');
        const servers = await response.json();

        // Populate the server table
        populateServerTable(servers);
        
        // Update server statuses in real-time to get actual player counts
        updateServerStatusesForTable(servers);

    } catch (error) {
        console.error('Error loading servers:', error);
        document.getElementById('servers-table-body').innerHTML =
            '<tr><td colspan="5" class="text-center error">Ошибка загрузки серверов</td></tr>';
    }
}

function populateServerTable(servers) {
    const tableBody = document.getElementById('servers-table-body');
    tableBody.innerHTML = ''; // Clear existing content

    servers.forEach((server, index) => {
        const row = document.createElement('tr');
        row.addEventListener('click', function() {
            window.location.href = `/server.html?id=${server.id}`;
        });

        // Determine which address to display (domain or IP)
        const displayAddress = server.domain || server.ip_address;
        const version = server.version || server.core_type || 'Неизвестно'; // Using version instead of core type
        const ratingValue = server.rating || 0;
        const ratingClass = ratingValue >= 0 ? 'positive' : 'negative';
        const ratingSymbol = ratingValue >= 0 ? '↑' : '↓';

        // Determine server status based on online status and special status
        let statusHtml = server.current_online > 0 ? 'Онлайн' : 'Офлайн';
        if (server.diamond_status) {
            statusHtml = '💎 Онлайн'; // Diamond status
        } else if (server.emerald_status) {
            statusHtml = '🟢 Онлайн'; // Emerald status
        } else if (server.current_online > 0) {
            statusHtml = 'Онлайн'; // Regular online
        } else {
            statusHtml = 'Офлайн'; // Offline
        }
        
        // Create player count display with online/max format
        const playerCount = `${server.current_online || 0}/${server.max_players || '∞'}`;
        
        // Create rating display with symbol and value
        const ratingVal = server.rating || 0;
        const ratingCls = ratingVal >= 0 ? 'positive' : 'negative';
        const ratingSym = ratingVal >= 0 ? '↑' : '↓';
        
        const bannerHtml = server.banner_url ? `<img src="${server.banner_url}" alt="Banner" style="max-width: 100px; max-height: 20px;">` : 'Нет баннера';
        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${server.name}<br><small class="server-address">${displayAddress}</small></td>
            <td class="server-banner-cell">${bannerHtml}</td>
            <td class="server-version">${version}</td>
            <td class="server-status">${statusHtml}</td>
            <td class="online-count">${server.current_online || 0}</td>
            <td class="rating ${ratingCls}">${ratingSym} ${Math.abs(ratingVal)}</td>
        `;

        tableBody.appendChild(row);
    });
}

// Function to update server statuses in real-time for the table
async function updateServerStatusesForTable(servers) {
    try {
        const response = await fetch('/api/servers/status/all');
        const serverStatuses = await response.json();

        serverStatuses.forEach(status => {
            // Find the corresponding row in the table
            const tableRow = document.querySelector(`#servers-table-body tr:nth-child(${servers.findIndex(s => s.id === status.server_id) + 1})`);
            if (tableRow) {
                const playerCountCell = tableRow.querySelector('.player-count');
                if (playerCountCell) {
                    const playerCount = status.online ? `${status.players}/${status.max_players}` : `0/${status.max_players}`;
                    playerCountCell.textContent = playerCount;
                }
            }
        });
    } catch (error) {
        console.error('Error updating server statuses for table:', error);
    }
}

// Function to update server statuses in real-time
async function updateServerStatuses(servers) {
    try {
        const response = await fetch('/api/servers/status/all');
        const serverStatuses = await response.json();

        serverStatuses.forEach(status => {
            const serverCard = document.querySelector(`[data-id="${status.server_id}"]`);
            if (serverCard) {
                const statusDiv = serverCard.querySelector('.server-status');
                const indicator = statusDiv.querySelector('.online-indicator');
                const countSpan = statusDiv.querySelector('.online-count');
                const latencySpan = statusDiv.querySelector('.latency');

                // Update online indicator
                if (status.online) {
                    indicator.classList.remove('offline');
                    indicator.classList.add('online');
                    countSpan.textContent = `${status.players} / ${status.max_players} игроков онлайн`;
                    
                    // Update or add latency
                    if (status.latency) {
                        let latencyClass = 'latency';
                        if (status.latency < 100) {
                            latencyClass += ' good';
                        } else if (status.latency < 200) {
                            latencyClass += ' medium';
                        } else {
                            latencyClass += ' bad';
                        }
                        
                        if (latencySpan) {
                            latencySpan.textContent = `${status.latency}ms`;
                            latencySpan.className = latencyClass;
                        } else {
                            const newLatencySpan = document.createElement('span');
                            newLatencySpan.className = latencyClass;
                            newLatencySpan.textContent = `${status.latency}ms`;
                            statusDiv.appendChild(newLatencySpan);
                        }
                    }
                } else {
                    indicator.classList.remove('online');
                    indicator.classList.add('offline');
                    countSpan.textContent = '0 / 0 игроков онлайн';
                    if (latencySpan) {
                        latencySpan.remove();
                    }
                }
            }
        });
    } catch (error) {
        console.error('Error updating server statuses:', error);
    }
}

// Remove automatic server list refresh to prevent constant API calls
// The server list is loaded once when the page loads, and statuses are updated separately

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
            <span class="online-count">${server.current_online} / ${server.max_players || 100} игроков онлайн</span>
            ${server.latency ? `<span class="latency">${server.latency}ms</span>` : ''}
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