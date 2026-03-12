const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Подключение к базе данных
const db = new sqlite3.Database('./database.sqlite', (err) => {
  if (err) {
    console.error('Ошибка подключения к базе данных:', err.message);
    process.exit(1);
  }
  console.log('Подключение к базе данных успешно установлено.');
  
  // Очистка таблиц
  clearTables();
});

function clearTables() {
  db.serialize(() => {
    // Отключаем проверку внешних ключей временно
    db.run('PRAGMA foreign_keys = OFF');
    
    // Очистка таблиц в правильном порядке
    const tables = ['online_stats', 'ratings', 'servers', 'users'];
    
    tables.forEach((table, index) => {
      db.run(`DELETE FROM ${table}`, function(err) {
        if (err) {
          console.error(`Ошибка при очистке таблицы ${table}:`, err.message);
        } else {
          console.log(`Таблица ${table} успешно очищена. Удалено записей: ${this.changes}`);
        }
        
        // После очистки последней таблицы - включаем обратно внешние ключи и закрываем соединение
        if (index === tables.length - 1) {
          db.run('PRAGMA foreign_keys = ON', () => {
            db.close((err) => {
              if (err) {
                console.error('Ошибка закрытия базы данных:', err.message);
              } else {
                console.log('База данных успешно очищена и соединение закрыто.');
              }
              process.exit(0);
            });
          });
        }
      });
    });
  });
}