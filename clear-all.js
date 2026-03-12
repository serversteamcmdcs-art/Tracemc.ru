#!/usr/bin/env node

// Скрипт для полной очистки базы данных (кроме структуры)
const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./database.sqlite');

console.log('Полная очистка базы данных...');

db.serialize(() => {
    // Очищаем все таблицы
    db.run('DELETE FROM online_stats');
    db.run('DELETE FROM ratings');
    db.run('DELETE FROM servers');
    db.run('DELETE FROM users');
    db.run('DELETE FROM admins');
});

db.close(() => {
    console.log('\n✅ База данных полностью очищена (структура сохранена)');
});