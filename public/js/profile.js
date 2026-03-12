document.addEventListener('DOMContentLoaded', function() {
    // Проверка авторизации
    checkAuth();

    // Загрузка данных пользователя
    loadUserProfile();

    // Загрузка серверов пользователя
    loadUserServers();

    // Обработчик выхода
    document.getElementById('logoutBtn').addEventListener('click', function(e) {
        e.preventDefault();
        logout();
    });
});

function loadUserProfile() {
    fetch('/api/user/profile', {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + localStorage.getItem('token')
        }
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Ошибка загрузки профиля');
        }
        return response.json();
    })
    .then(data => {
        document.getElementById('username').textContent = data.username;
        document.getElementById('email').textContent = data.email;
    })
    .catch(error => {
        console.error('Ошибка:', error);
        showNotification('Ошибка загрузки профиля', 'error');
    });
}

function loadUserServers() {
    fetch('/api/user/servers', {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + localStorage.getItem('token')
        }
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Ошибка загрузки серверов');
        }
        return response.json();
    })
    .then(servers => {
        const serversContainer = document.getElementById('userServers');
        serversContainer.innerHTML = '';

        if (servers.length === 0) {
            serversContainer.innerHTML = '<p>У вас пока нет привязанных серверов</p>';
            return;
        }

        const serversList = document.createElement('div');
        serversList.className = 'servers-grid';

        servers.forEach(server => {
            const serverCard = document.createElement('div');
            serverCard.className = 'server-card';
            serverCard.innerHTML = `
                <h3>${server.name}</h3>
                <p><strong>IP:</strong> ${server.ip}:${server.port}</p>
                <p><strong>Статус:</strong> <span class="status-${server.status ? 'online' : 'offline'}">
                    ${server.status ? 'Онлайн' : 'Оффлайн'}
                </span></p>
                <div class="server-actions">
                    <button class="btn btn-small" onclick="window.location.href='server.html?id=${server.id}'">Подробнее</button>
                    <button class="btn btn-small btn-danger" onclick="unlinkServer(${server.id})">Отвязать</button>
                </div>
            `;
            serversList.appendChild(serverCard);
        });

        serversContainer.appendChild(serversList);
    })
    .catch(error => {
        console.error('Ошибка:', error);
        showNotification('Ошибка загрузки серверов', 'error');
    });
}

function unlinkServer(serverId) {
    if (!confirm('Вы уверены, что хотите отвязать этот сервер от своего профиля?')) {
        return;
    }

    fetch('/api/user/servers/unlink', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + localStorage.getItem('token')
        },
        body: JSON.stringify({ serverId: serverId })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Ошибка отвязки сервера');
        }
        return response.json();
    })
    .then(data => {
        showNotification('Сервер успешно отвязан', 'success');
        loadUserServers(); // Обновляем список серверов
    })
    .catch(error => {
        console.error('Ошибка:', error);
        showNotification('Ошибка отвязки сервера', 'error');
    });
}

// Функция для отображения уведомлений
function showNotification(message, type) {
    // Реализация уведомлений (можно использовать существующую из других скриптов)
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 3000);
}