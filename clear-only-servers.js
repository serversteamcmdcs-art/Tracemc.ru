#!/usr/bin/env node

// Скрипт для удаления только серверов (оставляет пользователей)
const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./database.sqlite');

console.log('Удаление серверов...');

// Удаляем только серверы и связанные с ними данные
db.serialize(() => {
    db.run('DELETE FROM online_stats', (err) => {
        if (err) {
            console.error('Ошибка удаления online_stats:', err);
        } else {
            console.log('✓ Удалена статистика онлайна');
        }
    });

    db.run('DELETE FROM ratings', (err) => {
        if (err) {
            console.error('Ошибка удаления ratings:', err);
        } else {
            console.log('✓ Удалены рейтинги');
        }
    });

    db.run('DELETE FROM servers', (err) => {
        if (err) {
            console.error('Ошибка удаления servers:', err);
        } else {
            console.log('✓ Удалены серверы');
        }
    });
});

db.close(() => {
    console.log('\n✅ Серверы удалены, пользователи и админы остались');
});