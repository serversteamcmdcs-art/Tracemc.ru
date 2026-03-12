#!/usr/bin/env node

/**
 * Тестовый скрипт для проверки функционала поиска игроков
 * 
 * Доступные API endpoints:
 * 
 * 1. GET /api/servers/:id/player/:nickname
 *    - Проверка конкретного игрока на конкретном сервере
 * 
 * 2. GET /api/player/:nickname/search
 *    - Поиск игрока на всех серверах
 * 
 * 3. GET /api/servers/:id/players
 *    - Получение списка всех игроков на сервере
 * 
 * 4. POST /api/servers/:id/players/check
 *    - Массовая проверка нескольких игроков на сервере
 *    - Body: { "nicknames": ["player1", "player2", ...] }
 */

const http = require('http');

const PORT = process.env.PORT || 3000;
const HOST = 'localhost';

// Функция для выполнения HTTP запросов
function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = data ? JSON.parse(data) : {};
          resolve({
            statusCode: res.statusCode,
            data: jsonData
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            data: data
          });
        }
      });
    });
    
    req.on('error', (e) => {
      reject(e);
    });
    
    if (postData) {
      req.write(JSON.stringify(postData));
    }
    
    req.end();
  });
}

// Тестовые функции
async function testPlayerOnServer(serverId, nickname) {
  console.log(`\n=== Тест: Проверка игрока "${nickname}" на сервере ID=${serverId} ===`);
  
  try {
    const result = await makeRequest({
      hostname: HOST,
      port: PORT,
      path: `/api/servers/${serverId}/player/${encodeURIComponent(nickname)}`,
      method: 'GET'
    });
    
    console.log('Статус:', result.statusCode);
    console.log('Результат:', JSON.stringify(result.data, null, 2));
    return result.data;
  } catch (error) {
    console.error('Ошибка:', error.message);
    return null;
  }
}

async function testSearchPlayer(nickname) {
  console.log(`\n=== Тест: Поиск игрока "${nickname}" на всех серверах ===`);
  
  try {
    const result = await makeRequest({
      hostname: HOST,
      port: PORT,
      path: `/api/player/${encodeURIComponent(nickname)}/search`,
      method: 'GET'
    });
    
    console.log('Статус:', result.statusCode);
    console.log('Результат:', JSON.stringify(result.data, null, 2));
    return result.data;
  } catch (error) {
    console.error('Ошибка:', error.message);
    return null;
  }
}

async function testGetPlayers(serverId) {
  console.log(`\n=== Тест: Получение списка игроков на сервере ID=${serverId} ===`);
  
  try {
    const result = await makeRequest({
      hostname: HOST,
      port: PORT,
      path: `/api/servers/${serverId}/players`,
      method: 'GET'
    });
    
    console.log('Статус:', result.statusCode);
    console.log('Результат:', JSON.stringify(result.data, null, 2));
    return result.data;
  } catch (error) {
    console.error('Ошибка:', error.message);
    return null;
  }
}

async function testBatchCheckPlayers(serverId, nicknames) {
  console.log(`\n=== Тест: Массовая проверка игроков на сервере ID=${serverId} ===`);
  console.log('Игроки:', nicknames);
  
  try {
    const result = await makeRequest({
      hostname: HOST,
      port: PORT,
      path: `/api/servers/${serverId}/players/check`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    }, { nicknames });
    
    console.log('Статус:', result.statusCode);
    console.log('Результат:', JSON.stringify(result.data, null, 2));
    return result.data;
  } catch (error) {
    console.error('Ошибка:', error.message);
    return null;
  }
}

async function getServers() {
  console.log('\n=== Получение списка серверов ===');
  
  try {
    const result = await makeRequest({
      hostname: HOST,
      port: PORT,
      path: '/api/servers',
      method: 'GET'
    });
    
    console.log('Статус:', result.statusCode);
    if (result.data && Array.isArray(result.data)) {
      console.log(`Найдено серверов: ${result.data.length}`);
      result.data.forEach(server => {
        console.log(`  - ID: ${server.id}, Name: ${server.name}, Address: ${server.domain || server.ip_address}`);
      });
    }
    return result.data;
  } catch (error) {
    console.error('Ошибка:', error.message);
    return null;
  }
}

// Основная функция тестирования
async function runTests() {
  console.log('========================================');
  console.log('  Тестирование API проверки игроков');
  console.log('========================================');
  console.log(`Сервер: http://${HOST}:${PORT}`);
  
  // Получаем список серверов
  const servers = await getServers();
  
  if (!servers || servers.length === 0) {
    console.log('\nНет серверов для тестирования.');
    console.log('Добавьте сервер через API или админ-панель.');
    return;
  }
  
  const firstServerId = servers[0].id;
  
  // Тест 1: Получение списка игроков
  await testGetPlayers(firstServerId);
  
  // Тест 2: Проверка конкретного игрока
  await testPlayerOnServer(firstServerId, 'Steve');
  
  // Тест 3: Поиск игрока на всех серверах
  await testSearchPlayer('Steve');
  
  // Тест 4: Массовая проверка игроков
  await testBatchCheckPlayers(firstServerId, ['Steve', 'Alex', 'Notch']);
  
  console.log('\n========================================');
  console.log('  Тестирование завершено');
  console.log('========================================');
}

// Запуск тестов
runTests().catch(console.error);
