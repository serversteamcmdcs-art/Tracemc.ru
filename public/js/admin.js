document.addEventListener('DOMContentLoaded', function() {
    // Check if user is admin
    const token = localStorage.getItem('authToken');
    if (!token) {
        alert('Нужно авторизоваться');
        window.location.href = '/';
        return;
    }

    // Check admin role (in a real app, you would decode the JWT to check the role)
    // For this demo, we'll assume the user is admin if they can access this page

    // Setup tabs
    setupTabs();

    // Load initial data
    loadServers();

    // Setup event listeners
    setupEventListeners();
});

function setupTabs() {
    const tabs = document.querySelectorAll('.admin-tab');
    const tabContents = document.querySelectorAll('.admin-tab-content');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Remove active class from all tabs and contents
            tabs.forEach(t => t.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));

            // Add active class to clicked tab and corresponding content
            tab.classList.add('active');
            const tabId = tab.dataset.tab;
            document.getElementById(`${tabId}-tab`).classList.add('active');
        });
    });
}

function setupEventListeners() {
    // Logout
    document.getElementById('logout-btn').addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('authToken');
        window.location.href = '/';
    });

    // Refresh servers
    document.getElementById('refresh-servers').addEventListener('click', loadServers);

    // Refresh users
    document.getElementById('refresh-users').addEventListener('click', loadUsers);

    // Add user
    document.getElementById('add-user').addEventListener('click', () => {
        openUserModal();
    });

    // Save settings
    document.getElementById('save-settings').addEventListener('click', saveSettings);

    // Modal close
    document.querySelector('.close').addEventListener('click', closeUserModal);

    // User form submit
    document.getElementById('user-form').addEventListener('submit', handleUserSubmit);

    // Close modal on outside click
    window.addEventListener('click', (e) => {
        if (e.target === document.getElementById('user-modal')) {
            closeUserModal();
        }
    });
}

async function loadServers() {
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/servers', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const servers = await response.json();
        const tbody = document.getElementById('servers-table-body');

        tbody.innerHTML = '';

        if (servers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">Сервера не найдены</td></tr>';
            return;
        }

        servers.forEach(server => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${server.id}</td>
                <td>${server.name}</td>
                <td>${server.ip_address}</td>
                <td class="${server.rating >= 0 ? 'rating' : 'rating negative'}">
                    ${server.rating >= 0 ? '↑' : '↓'} ${Math.abs(server.rating)}
                </td>
                <td>${new Date(server.created_at).toLocaleDateString()}</td>
                <td>
                    <div class="admin-actions">
                        <button class="admin-btn view" onclick="viewServer(${server.id})">Просмотр</button>
                        <button class="admin-btn edit" onclick="editServer(${server.id})">Редактировать</button>
                        <button class="admin-btn delete" onclick="deleteServer(${server.id})">Удалить</button>
                    </div>
                </td>
            `;
            tbody.appendChild(row);
        });

    } catch (error) {
        console.error('Error loading servers:', error);
        document.getElementById('servers-table-body').innerHTML =
            `<tr><td colspan="6" class="error">Ошибка загрузки серверов: ${error.message}</td></tr>`;
    }
}

async function loadUsers() {
    try {
        const token = localStorage.getItem('authToken');
        const response = await fetch('/api/admin/users', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const users = await response.json();
        const tbody = document.getElementById('users-table-body');

        tbody.innerHTML = '';

        if (users.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center">Пользователи не найдены</td></tr>';
            return;
        }

        users.forEach(user => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${user.id}</td>
                <td>${user.email}</td>
                <td>${user.role}</td>
                <td>${new Date(user.created_at).toLocaleDateString()}</td>
                <td>
                    <div class="admin-actions">
                        <button class="admin-btn edit" onclick="editUser(${user.id})">Редактировать</button>
                        <button class="admin-btn delete" onclick="deleteUser(${user.id})">Удалить</button>
                    </div>
                </td>
            `;
            tbody.appendChild(row);
        });

    } catch (error) {
        console.error('Error loading users:', error);
        document.getElementById('users-table-body').innerHTML =
            `<tr><td colspan="5" class="error">Ошибка загрузки пользователей: ${error.message}</td></tr>`;
    }
}

function viewServer(serverId) {
    window.location.href = `/server.html?id=${serverId}`;
}

function editServer(serverId) {
    alert(`Редактирование сервера с ID: ${serverId}`);
    // In a real app, you would redirect to an edit page or show a modal
}

function deleteServer(serverId) {
    if (confirm('Вы уверены, что хотите удалить этот сервер?')) {
        // In a real app, you would make an API call to delete the server
        alert(`Сервер с ID ${serverId} будет удален`);
    }
}

function editUser(userId) {
    // Load user data and open modal
    const token = localStorage.getItem('authToken');
    fetch(`/api/admin/users`, {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    })
    .then(response => response.json())
    .then(users => {
        const user = users.find(u => u.id === userId);
        if (user) {
            openUserModal(user);
        }
    })
    .catch(error => {
        console.error('Error loading user:', error);
        alert('Ошибка загрузки данных пользователя');
    });
}

async function deleteUser(userId) {
    if (confirm('Вы уверены, что хотите удалить этого пользователя?')) {
        try {
            const token = localStorage.getItem('authToken');
            const response = await fetch(`/api/admin/users/${userId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            const result = await response.json();
            
            if (response.ok) {
                alert('Пользователь успешно удален');
                loadUsers();
            } else {
                alert(`Ошибка: ${result.error}`);
            }
        } catch (error) {
            console.error('Error deleting user:', error);
            alert('Ошибка удаления пользователя');
        }
    }
}

function saveSettings() {
    const siteTitle = document.getElementById('site-title').value;
    const maxServers = document.getElementById('max-servers-per-page').value;

    // In a real app, you would make an API call to save settings
    alert(`Настройки сохранены:\nНазвание: ${siteTitle}\nСерверов на странице: ${maxServers}`);
}

function openUserModal(user = null) {
    const modal = document.getElementById('user-modal');
    const modalTitle = document.getElementById('modal-title');
    const userId = document.getElementById('user-id');
    const userEmail = document.getElementById('user-email');
    const userRole = document.getElementById('user-role');
    const userPassword = document.getElementById('user-password');
    const passwordGroup = document.getElementById('password-group');
    const passwordHint = document.getElementById('password-hint');

    if (user) {
        // Edit mode
        modalTitle.textContent = 'Редактировать Пользователя';
        userId.value = user.id;
        userEmail.value = user.email;
        userRole.value = user.role;
        userPassword.required = false;
        userPassword.value = '';
        passwordHint.textContent = 'Оставьте пустым если не хотите менять пароль';
    } else {
        // Add mode
        modalTitle.textContent = 'Добавить Пользователя';
        userId.value = '';
        userEmail.value = '';
        userRole.value = 'user';
        userPassword.required = true;
        userPassword.value = '';
        passwordHint.textContent = '';
    }

    modal.style.display = 'block';
}

function closeUserModal() {
    const modal = document.getElementById('user-modal');
    modal.style.display = 'none';
    document.getElementById('user-form').reset();
}

async function handleUserSubmit(e) {
    e.preventDefault();
    
    const userId = document.getElementById('user-id').value;
    const userEmail = document.getElementById('user-email').value;
    const userRole = document.getElementById('user-role').value;
    const userPassword = document.getElementById('user-password').value;

    const userData = {
        email: userEmail,
        role: userRole
    };

    // Add password only if provided
    if (userPassword) {
        userData.password = userPassword;
    }

    try {
        const token = localStorage.getItem('authToken');
        const method = userId ? 'PUT' : 'POST';
        const url = userId ? `/api/admin/users/${userId}` : '/api/admin/users';

        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(userData)
        });

        const result = await response.json();
        
        if (response.ok) {
            alert(userId ? 'Пользователь обновлен' : 'Пользователь создан');
            closeUserModal();
            loadUsers();
        } else {
            alert(`Ошибка: ${result.error}`);
        }
    } catch (error) {
        console.error('Error saving user:', error);
        alert('Ошибка сохранения пользователя');
    }
}

// Load users when users tab is clicked
document.addEventListener('click', function(e) {
    if (e.target.dataset.tab === 'users') {
        loadUsers();
    }
});