#!/usr/bin/env node

// Скрипт для создания тестового сервера
const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./database.sqlite');

console.log('Создание тестового сервера...');

db.serialize(() => {
    // Create test server
    db.run(`
        INSERT INTO servers (name, description, ip_address, domain, owner_id) 
        VALUES (?, ?, ?, ?, ?)
    `, [
        'Test Server',
        'Тестовый сервер для проверки мониторинга онлайна',
        'hypixel.net:25565',  // Используем реальный сервер для теста
        null,
        1  // ID первого пользователя
    ], function(err) {
        if (err) {
            console.error('Ошибка создания сервера:', err);
        } else {
            console.log(`✓ Создан тестовый сервер с ID: ${this.lastID}`);
            
            // Добавим тестовые данные онлайна
            const serverId = this.lastID;
            
            // Добавим несколько записей онлайна за последние 24 часа
            const now = new Date();
            const onlineData = [
                { players: 1500, hours: 23 },
                { players: 1800, hours: 20 },
                { players: 2200, hours: 18 },
                { players: 1600, hours: 15 },
                { players: 2000, hours: 12 },
                { players: 2500, hours: 8 },
                { players: 2800, hours: 5 },
                { players: 3200, hours: 2 },
                { players: 2900, hours: 1 },
            ];
            
            onlineData.forEach(data => {
                const timestamp = new Date(now.getTime() - data.hours * 60 * 60 * 1000).toISOString();
                db.run(`
                    INSERT INTO online_stats (server_id, online_players, timestamp) 
                    VALUES (?, ?, ?)
                `, [serverId, data.players, timestamp]);
            });
            
            console.log('✓ Добавлены тестовые данные онлайна');
        }
    });
});

db.close(() => {
    console.log('\n✅ Тестовый сервер создан');
    console.log('Теперь можно проверить мониторинг на http://localhost:3000');
});