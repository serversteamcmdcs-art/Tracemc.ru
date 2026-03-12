#!/usr/bin/env node

// Скрипт для удаления всех серверов из базы данных
const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./database.sqlite');

console.log('Удаление всех серверов из базы данных...');

db.serialize(() => {
    // Сначала удаляем связанные данные
    db.run('DELETE FROM online_stats', (err) => {
        if (err) {
            console.error('Ошибка удаления online_stats:', err);
        } else {
            console.log('✓ Удалены записи онлайн-статистики');
        }
    });

    db.run('DELETE FROM ratings', (err) => {
        if (err) {
            console.error('Ошибка удаления ratings:', err);
        } else {
            console.log('✓ Удалены записи рейтингов');
        }
    });

    db.run('DELETE FROM servers', (err) => {
        if (err) {
            console.error('Ошибка удаления servers:', err);
        } else {
            console.log('✓ Удалены все серверы');
        }
    });
});

db.close((err) => {
    if (err) {
        console.error('Ошибка закрытия базы данных:', err);
    } else {
        console.log('\n✅ Все серверы успешно удалены из базы данных');
    }
});