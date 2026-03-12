document.addEventListener('DOMContentLoaded', function() {
    // Get server ID from URL
    const urlParams = new URLSearchParams(window.location.search);
    const serverId = urlParams.get('id');

    if (!serverId) {
        document.getElementById('server-info').innerHTML = '<div class="error">ID сервера не указан</div>';
        return;
    }

    // Check if user is authenticated
    const token = localStorage.getItem('authToken');

    // Update navigation based on auth status
    updateNavigation(token);

    // Load server details
    loadServerDetails(serverId, token);

    // Setup event listeners
    setupEventListeners(serverId, token);
    
    // Refresh server status immediately after loading
    refreshServerStatus(serverId);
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
        if (!document.querySelector('nav ul li a[href="/add-server"]')) {
            const addServerLi = document.createElement('li');
            addServerLi.innerHTML = '<a href="/add-server.html">Добавить сервер</a>';
            nav.insertBefore(addServerLi, nav.firstChild);
        }
    }
}

function setupEventListeners(serverId, token) {
    // Logout functionality
    document.addEventListener('click', function(e) {
        if (e.target.id === 'logout-btn') {
            e.preventDefault();
            localStorage.removeItem('authToken');
            window.location.href = '/';
        }
    });
    
    // Add event listeners for rating buttons
    document.getElementById('like-btn').addEventListener('click', () => {
        if (token) {
            rateServer(serverId, 'like', token);
        } else {
            showNotification('Для голосования необходимо авторизоваться', 'error');
        }
    });
    
    document.getElementById('dislike-btn').addEventListener('click', () => {
        if (token) {
            rateServer(serverId, 'dislike', token);
        } else {
            showNotification('Для голосования необходимо авторизоваться', 'error');
        }
    });
    
    document.getElementById('gold-like-btn').addEventListener('click', () => {
        if (token) {
            rateServer(serverId, 'gold_like', token);
        } else {
            showNotification('Для голосования необходимо авторизоваться', 'error');
        }
    });

    // Player check functionality
    const checkPlayerBtn = document.getElementById('check-player-btn');
    if (checkPlayerBtn) {
        checkPlayerBtn.addEventListener('click', () => {
            const nickname = document.getElementById('player-nickname').value.trim();
            if (nickname) {
                checkPlayerOnServer(serverId, nickname);
            } else {
                showNotification('Введите никнейм игрока', 'error');
            }
        });
    }

    // Enter key for player search
    const playerNicknameInput = document.getElementById('player-nickname');
    if (playerNicknameInput) {
        playerNicknameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const nickname = playerNicknameInput.value.trim();
                if (nickname) {
                    checkPlayerOnServer(serverId, nickname);
                } else {
                    showNotification('Введите никнейм игрока', 'error');
                }
            }
        });
    }

    // Refresh players list button
    const refreshPlayersBtn = document.getElementById('refresh-players-btn');
    if (refreshPlayersBtn) {
        refreshPlayersBtn.addEventListener('click', () => {
            loadPlayersList(serverId);
        });
    }

    // Define refreshServerStatus function if it doesn't exist
    if (typeof refreshServerStatus === 'undefined') {
        window.refreshServerStatus = async function(serverId) {
            try {
                const response = await fetch(`/api/servers/${serverId}/status`);
                const status = await response.json();
                
                if (response.ok) {
                    updateServerStatusUI(status);
                    showNotification('Статус сервера обновлен', 'success');
                } else {
                    showNotification('Не удалось обновить статус сервера', 'error');
                }
            } catch (error) {
                console.error('Error refreshing server status:', error);
                showNotification('Ошибка обновления статуса сервера', 'error');
            }
        };
    }

    // Add event listener for refresh status button
    const refreshBtn = document.getElementById('refresh-status');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            refreshServerStatus(serverId);
        });
    }
}

async function loadServerDetails(serverId, token) {
    try {
        const response = await fetch(`/api/servers/${serverId}`);
        const server = await response.json();

        if (!response.ok) {
            throw new Error(server.error || 'Failed to load server');
        }

        // Display server info
        displayServerInfo(server);

        // Display online chart
        displayOnlineChart(server.online_stats);

        // Display weekly activity chart
        displayWeeklyActivityChart(server.online_stats);

        // Update copy IP button
        document.getElementById('copy-ip').addEventListener('click', () => {
            // Copy domain if available, otherwise copy IP
            const addressToCopy = server.domain || server.ip_address;
            copyToClipboard(addressToCopy);
        });

    } catch (error) {
        console.error('Error loading server details:', error);
        document.getElementById('server-info').innerHTML =
            `<div class="error">Ошибка загрузки информации о сервере: ${error.message}</div>`;
    }
}

function displayServerInfo(server) {
    const infoContainer = document.getElementById('server-info');
    const bannerImg = document.getElementById('banner-image');

    // Set banner
    if (server.banner_url) {
        bannerImg.src = server.banner_url;
    }

    // Determine which address to display (domain or IP)
    const displayAddress = server.domain || server.ip_address;
    const addressLabel = server.domain ? 'Домен:' : 'IP адрес:';

    // Create server info HTML
    infoContainer.innerHTML = `
        <h1>${server.name}</h1>
        <p class="server-description">${server.description || 'Описание отсутствует'}</p>
        
        <div class="server-tags">
            ${server.tags ? server.tags.map(tag => `<span class="tag">${tag}</span>`).join('') : ''}
        </div>

        <div class="server-meta">
            <div class="meta-item">
                <span class="meta-label">${addressLabel}</span>
                <span class="meta-value">${displayAddress}</span>
            </div>

            <div class="meta-item">
                <span class="meta-label">Рейтинг:</span>
                <span class="meta-value rating ${server.rating >= 0 ? '' : 'negative'}">
                    ${server.rating >= 0 ? '↑' : '↓'} ${Math.abs(server.rating)}
                </span>
            </div>

            <div class="meta-item">
                <span class="meta-label">Дата создания:</span>
                <span class="meta-value">${new Date(server.created_at).toLocaleDateString()}</span>
            </div>

            <div class="meta-item server-status-detail">
                <span class="meta-label">Статус сервера:</span>
                <span class="meta-value">
                    <span id="server-status-indicator" class="status-indicator ${server.current_online > 0 ? 'online' : 'offline'}"></span>
                    <span id="server-status-text">${server.current_online > 0 ? 'Онлайн' : 'Офлайн'}</span>
                </span>
            </div>
        </div>
    `;
    
    // Update server version display
    const versionDisplay = document.getElementById('server-version');
    if (versionDisplay) {
        versionDisplay.textContent = server.version || 'Неизвестно';
    }
    
    // Update server version display in version section
    const versionDisplay2 = document.getElementById('server-version-display');
    if (versionDisplay2) {
        versionDisplay2.textContent = server.version || 'Неизвестно';
    }
    
    // Update current players display
    const currentPlayersDisplay = document.getElementById('current-players');
    if (currentPlayersDisplay) {
        currentPlayersDisplay.textContent = server.current_online || 0;
    }
    
    // Update server status
    const statusIndicator = document.getElementById('server-status-indicator');
    const statusText = document.getElementById('server-status-text');
    if (statusIndicator && statusText) {
        if (server.current_online > 0) {
            statusIndicator.className = 'status-indicator online';
            statusText.textContent = 'Онлайн';
        } else {
            statusIndicator.className = 'status-indicator offline';
            statusText.textContent = 'Офлайн';
        }
    }
}

// Function to display online chart for the server
function displayOnlineChart(onlineStats) {
    const ctx = document.getElementById('online-chart').getContext('2d');

    if (!onlineStats || onlineStats.length === 0) {
        document.getElementById('online-chart').parentNode.innerHTML =
            '<p>Нет данных об онлайне за последние 24 часа</p>';
        return;
    }

    // Prepare data for chart
    const labels = onlineStats.map(stat => {
        const date = new Date(stat.timestamp);
        return `${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`;
    });

    const data = onlineStats.map(stat => stat.online_players);

    // Get current online players
    const currentPlayers = data[data.length - 1] || 0;
    document.getElementById('current-players').textContent = currentPlayers;

    // Create chart
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Игроки онлайн',
                data: data,
                borderColor: '#8a2be2',
                backgroundColor: 'rgba(138, 43, 226, 0.1)',
                borderWidth: 2,
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: '#e0e0e0'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                x: {
                    ticks: {
                        color: '#e0e0e0'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                }
            },
            plugins: {
                legend: {
                    labels: {
                        color: '#e0e0e0'
                    }
                }
            }
        }
    });
}

// Function to display weekly activity chart for the server
function displayWeeklyActivityChart(onlineStats) {
    const ctx = document.getElementById('activity-chart').getContext('2d');

    if (!onlineStats || onlineStats.length === 0) {
        document.getElementById('activity-chart').parentNode.innerHTML =
            '<p>Нет данных об активности за последнюю неделю</p>';
        return;
    }

    // Group data by day for weekly activity
    const weeklyData = {};
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 1000); // 7 days ago

    // Initialize data for each day of the week
    for (let i = 6; i >= 0; i--) {
        const date = new Date(weekAgo.getTime() + i * 24 * 60 * 1000);
        const dateStr = date.toISOString().split('T')[0]; // Format as YYYY-MM-DD
        weeklyData[dateStr] = [];
    }

    // Group online stats by date
    onlineStats.forEach(stat => {
        const statDate = new Date(stat.timestamp);
        if (statDate >= weekAgo) {
            const dateStr = statDate.toISOString().split('T')[0];
            if (weeklyData[dateStr]) {
                weeklyData[dateStr].push(stat.online_players);
            }
        }
    });

    // Calculate average players per day
    const labels = [];
    const averages = [];
    const maxValues = [];
    const minValues = [];

    // Sort dates to ensure proper order in chart
    const sortedDates = Object.keys(weeklyData).sort((a, b) => new Date(a) - new Date(b));

    for (const dateStr of sortedDates) {
        const playerCounts = weeklyData[dateStr];
        if (playerCounts.length > 0) {
            const avg = Math.round(playerCounts.reduce((sum, val) => sum + val, 0) / playerCounts.length);
            const max = Math.max(...playerCounts);
            const min = Math.min(...playerCounts);
            
            const date = new Date(dateStr);
            labels.push(date.toLocaleDateString('ru-RU', { weekday: 'long' })); // Full day name (e.g., "понедельник")
            averages.push(avg);
            maxValues.push(max);
            minValues.push(min);
        } else {
            const date = new Date(dateStr);
            labels.push(date.toLocaleDateString('ru-RU', { weekday: 'long' }));
            averages.push(0);
            maxValues.push(0);
            minValues.push(0);
        }
    }

    // Create chart
    new Chart(ctx, {
        type: 'bar', // Changed to bar chart for better visualization of weekly data
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Средний онлайн',
                    data: averages,
                    borderColor: '#4CAF50',
                    backgroundColor: 'rgba(76, 175, 80, 0.5)',
                    borderWidth: 2,
                    tension: 0.4,
                    fill: true
                },
                {
                    label: 'Максимум',
                    data: maxValues,
                    borderColor: '#2196F3',
                    backgroundColor: 'rgba(33, 150, 243, 0.3)',
                    borderWidth: 1,
                    borderDash: [5, 5],
                    pointRadius: 0,
                    type: 'line' // Render as line
                },
                {
                    label: 'Минимум',
                    data: minValues,
                    borderColor: '#FF9800',
                    backgroundColor: 'rgba(255, 152, 0, 0.3)',
                    borderWidth: 1,
                    borderDash: [5, 5],
                    pointRadius: 0,
                    type: 'line' // Render as line
                }
            ]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: '#e0e0e0'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                x: {
                    ticks: {
                        color: '#e0e0e0'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                }
            },
            plugins: {
                legend: {
                    labels: {
                        color: '#e0e0e0'
                    }
                }
            }
        }
    });
}

async function rateServer(serverId, ratingType, token) {
    // Get the button element
    let button;
    switch(ratingType) {
        case 'like':
            button = document.getElementById('like-btn');
            break;
        case 'dislike':
            button = document.getElementById('dislike-btn');
            break;
        case 'gold_like':
            button = document.getElementById('gold-like-btn');
            break;
    }
    
    // Add active class to button
    if (button) {
        // Check if button is already active (already voted)
        if (button.classList.contains('active')) {
            // Remove active class to allow changing vote
            button.classList.remove('active');
        }
        
        // Disable button to prevent multiple clicks
        button.disabled = true;
        button.classList.add('active');
    }
    
    try {
        const response = await fetch(`/api/servers/${serverId}/rate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ rating_type: ratingType })
        });

        const result = await response.json();
        
        // Log response for debugging
        console.log('Rating response:', response.status, result);

        if (!response.ok) {
            // For gold likes, show specific error message
            if (ratingType === 'gold_like' && result.error) {
                showNotification(`Ошибка: ${result.error}`, 'error');
            } else {
                throw new Error(result.error || 'Failed to rate server');
            }
            return;
        }

        // Show success message
        // Check if this was a removal
        if (result.removed) {
            showNotification('Ваш голос удален', 'success');
        } else {
            showNotification(getRatingMessage(ratingType), 'success');
        }

        // Remove active class after 2 seconds
        if (button) {
            setTimeout(() => {
                button.classList.remove('active');
            }, 2000);
        }

        // Reload server details to update rating
        loadServerDetails(serverId, token);

    } catch (error) {
        console.error('Error rating server:', error);
        showNotification(`Ошибка: ${error.message}`, 'error');
        
        // Remove active class on error
        if (button) {
            button.classList.remove('active');
            button.disabled = false;
        }
    }
}

function getRatingMessage(ratingType) {
    switch (ratingType) {
        case 'like': return 'Спасибо за ваш лайк!';
        case 'dislike': return 'Ваш дизлайк учтен.';
        case 'gold_like': return 'Спасибо за золотой лайк! Это значительно повышает рейтинг сервера.';
        default: return 'Спасибо за вашу оценку!';
    }
}

// Copy IP functionality
function copyToClipboard(text) {
    const copyBtn = document.getElementById('copy-ip');
    const originalText = copyBtn.textContent;
    
    navigator.clipboard.writeText(text).then(() => {
        // Change button text to "Скопировано"
        copyBtn.textContent = 'Скопировано';
        
        // Show notification
        showNotification('IP адрес скопирован в буфер обмена', 'success');
        
        // Reset button text after 2 seconds
        setTimeout(() => {
            copyBtn.textContent = originalText;
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy: ', err);
        showNotification('Не удалось скопировать IP адрес', 'error');
    });
}


function updateServerStatusUI(status) {
    const indicator = document.getElementById('server-status-indicator');
    const text = document.getElementById('server-status-text');
    
    if (indicator && text) {
        if (status.online) {
            indicator.className = 'status-indicator online';
            text.textContent = 'Онлайн';
        } else {
            indicator.className = 'status-indicator offline';
            text.textContent = 'Офлайн';
        }
    }
}

// ============================================
// PLAYER CHECK FUNCTIONALITY
// ============================================

// Check if a specific player is online on the server
async function checkPlayerOnServer(serverId, nickname) {
    const resultContainer = document.getElementById('player-check-result');
    const checkBtn = document.getElementById('check-player-btn');
    
    try {
        // Show loading state
        checkBtn.disabled = true;
        checkBtn.textContent = 'Поиск...';
        resultContainer.style.display = 'block';
        resultContainer.innerHTML = '<div class="loading">Поиск игрока...</div>';
        
        const response = await fetch(`/api/servers/${serverId}/player/${encodeURIComponent(nickname)}`);
        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.error || 'Failed to check player');
        }
        
        // Display result
        if (result.is_online) {
            resultContainer.innerHTML = `
                <div class="player-found">
                    <div class="player-status online">
                        <span class="status-icon">✅</span>
                        <span class="status-text">Игрок онлайн!</span>
                    </div>
                    <div class="player-details">
                        <div class="player-name">
                            <strong>${result.player_info ? (result.player_info.name || result.player_info) : nickname}</strong>
                        </div>
                        <div class="server-info">
                            <span>На сервере: ${result.total_players} / ${result.max_players} игроков</span>
                        </div>
                    </div>
                </div>
            `;
            showNotification(`Игрок "${nickname}" найден на сервере!`, 'success');
        } else {
            resultContainer.innerHTML = `
                <div class="player-not-found">
                    <div class="player-status offline">
                        <span class="status-icon">❌</span>
                        <span class="status-text">Игрок не найден</span>
                    </div>
                    <div class="player-details">
                        <div class="player-name">
                            <strong>${nickname}</strong>
                        </div>
                        <div class="server-info">
                            <span>${result.message || 'Игрок не в сети на этом сервере'}</span>
                        </div>
                    </div>
                </div>
            `;
            showNotification(`Игрок "${nickname}" не найден на сервере`, 'info');
        }
        
    } catch (error) {
        console.error('Error checking player:', error);
        resultContainer.innerHTML = `
            <div class="player-error">
                <div class="player-status error">
                    <span class="status-icon">⚠️</span>
                    <span class="status-text">Ошибка</span>
                </div>
                <div class="error-message">${error.message}</div>
            </div>
        `;
        showNotification(`Ошибка поиска: ${error.message}`, 'error');
    } finally {
        // Restore button state
        checkBtn.disabled = false;
        checkBtn.textContent = 'Проверить';
    }
}

// Load list of all players on the server
async function loadPlayersList(serverId) {
    const playersListContainer = document.getElementById('players-list');
    const refreshBtn = document.getElementById('refresh-players-btn');
    
    try {
        // Show loading state
        refreshBtn.disabled = true;
        refreshBtn.textContent = 'Загрузка...';
        playersListContainer.innerHTML = '<div class="loading">Загрузка списка игроков...</div>';
        
        const response = await fetch(`/api/servers/${serverId}/players`);
        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.error || 'Failed to load players');
        }
        
        // Display players list
        if (!result.online) {
            playersListContainer.innerHTML = `
                <div class="server-offline">
                    <span class="status-icon">🔴</span>
                    <span>Сервер офлайн</span>
                </div>
            `;
            return;
        }
        
        const players = result.players || [];
        
        if (players.length === 0) {
            playersListContainer.innerHTML = `
                <div class="no-players">
                    <span class="status-icon">👥</span>
                    <span>Нет игроков онлайн</span>
                    <div class="players-count">${result.total_players} / ${result.max_players}</div>
                </div>
            `;
            return;
        }
        
        // Create players list
        let playersHTML = `
            <div class="players-header">
                <span>Игроков на сервере: ${result.total_players} / ${result.max_players}</span>
            </div>
            <div class="players-grid">
        `;
        
        players.forEach(player => {
            const playerName = player.name || player;
            const playerUUID = player.id || player.uuid || '';
            
            playersHTML += `
                <div class="player-card" data-name="${playerName.toLowerCase()}">
                    <div class="player-avatar">
                        <img src="https://mc-heads.net/avatar/${playerName}/32" 
                             alt="${playerName}" 
                             onerror="this.src='https://mc-heads.net/avatar/MHF_Steve/32'">
                    </div>
                    <div class="player-info">
                        <span class="player-nickname">${playerName}</span>
                    </div>
                </div>
            `;
        });
        
        playersHTML += '</div>';
        playersListContainer.innerHTML = playersHTML;
        
        showNotification(`Загружено ${players.length} игроков`, 'success');
        
    } catch (error) {
        console.error('Error loading players list:', error);
        playersListContainer.innerHTML = `
            <div class="players-error">
                <span class="status-icon">⚠️</span>
                <span>Ошибка загрузки: ${error.message}</span>
            </div>
        `;
        showNotification(`Ошибка загрузки игроков: ${error.message}`, 'error');
    } finally {
        // Restore button state
        refreshBtn.disabled = false;
        refreshBtn.textContent = 'Обновить';
    }
}

// Notification Banner Functionality
function showNotification(message, type = 'info') {
    // Remove any existing notifications
    const existingNotification = document.querySelector('.notification-banner');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification-banner ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span class="notification-message">${message}</span>
            <button class="close-btn">&times;</button>
        </div>
    `;
    
    // Add close functionality
    const closeBtn = notification.querySelector('.close-btn');
    closeBtn.addEventListener('click', () => {
        notification.classList.remove('show');
        setTimeout(() => {
            notification.remove();
        }, 300);
    });
    
    // Add to document
    document.body.appendChild(notification);
    
    // Show notification
    setTimeout(() => {
        notification.classList.add('show');
    }, 100);
    
    // Auto hide after 5 seconds
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 5000);
}

// Function to boost a server
async function boostServer(button, boostType, amount) {
    // Get server ID from URL
    const urlParams = new URLSearchParams(window.location.search);
    const serverId = urlParams.get('id');
    
    if (!serverId) {
        showNotification('Не удалось определить ID сервера', 'error');
        return;
    }
    
    // Get user token
    const token = localStorage.getItem('authToken');
    if (!token) {
        showNotification('Для прокачки сервера нужно авторизоваться', 'error');
        return;
    }
    
    // Disable button to prevent multiple clicks
    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = 'Прокачка...';
    
    try {
        // In a real implementation, this would connect to a payment provider
        // For now, we'll simulate the process and just add the boost to the database
        const response = await fetch(`/api/servers/${serverId}/boost`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                boost_type: boostType,
                amount: amount
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showNotification(`Сервер успешно прокачан: ${boostType}`, 'success');
            // Update the server status to reflect the boost
            refreshServerStatus(serverId);
        } else {
            showNotification(`Ошибка прокачки: ${result.error || 'Неизвестная ошибка'}`, 'error');
        }
    } catch (error) {
        console.error('Error boosting server:', error);
        showNotification(`Ошибка прокачки: ${error.message}`, 'error');
    } finally {
        // Re-enable button
        button.disabled = false;
        button.textContent = originalText;
    }
}
