# Minecraft Server Monitoring System

Система мониторинга Minecraft серверов с рейтингом, аутентификацией и административным интерфейсом.

## Особенности

- 🎮 Просмотр топовых и новых Minecraft серверов
- 👍 Система рейтинга с лайками, дизлайками и золотыми лайками
- 🔒 Аутентификация пользователей через email/пароль
- 📊 Графики онлайна серверов
- 🎨 Темный дизайн с фиолетовыми акцентами
- 📱 Адаптивный интерфейс
- 👑 Административная панель для управления

## Технический стек

- **Backend**: Node.js + Express
- **Database**: SQLite (с возможностью миграции на MySQL)
- **Frontend**: HTML5, CSS3, JavaScript
- **Authentication**: JWT (JSON Web Tokens)
- **Charts**: Chart.js

## Установка

1. Клонируйте репозиторий или скачайте архив
2. Перейдите в директорию проекта:
   ```bash
   cd mc-monitoring
   ```
3. Установите зависимости:
   ```bash
   npm install
   ```
4. Создайте файл `.env` (если его нет) и настройте переменные окружения:
   ```env
   JWT_SECRET=your_very_strong_secret_key_here_change_in_production
   PORT=3000
   ```

## Запуск

### Разработка
```bash
npm run dev
```
(Требуется установка nodemon: `npm install -g nodemon`)

### Продакшн
```bash
npm start
```

### Тестовый сервер
```bash
npm run test-server
```

### Прямой запуск сервера
```bash
npm run direct
```

Приложение будет доступно по адресу: `http://localhost:3000`

### Настройка домена

Для использования домена `https://tracemc.ru/` в продакшн среде:
1. Настройте ваш веб-сервер (nginx, Apache, etc.) для проксирования запросов к приложению
2. Убедитесь, что SSL-сертификат установлен для домена
3. Обновите конфигурацию в `.env` файле при необходимости

### Установка и настройка nginx

#### Ubuntu/Debian:
```bash
# Установка nginx
sudo apt update
sudo apt install nginx

# Запуск и включение nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

#### CentOS/RHEL/Rocky Linux:
```bash
# Установка nginx
sudo yum install epel-release
sudo yum install nginx

# Или с помощью dnf (для более новых версий)
sudo dnf install nginx

# Запуск и включение nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

### Установка и настройка Apache

#### Ubuntu/Debian:
```bash
# Установка Apache
sudo apt update
sudo apt install apache2

# Включение необходимых модулей
sudo a2enmod proxy
sudo a2enmod proxy_http
sudo a2enmod rewrite
sudo a2enmod ssl
sudo a2enmod headers

# Запуск и включение Apache
sudo systemctl start apache2
sudo systemctl enable apache2
```

#### CentOS/RHEL/Rocky Linux:
```bash
# Установка Apache
sudo yum install httpd mod_ssl

# Или с помощью dnf (для более новых версий)
sudo dnf install httpd mod_ssl

# Запуск и включение Apache
sudo systemctl start httpd
sudo systemctl enable httpd
```

### Развертывание с Apache

Конфигурационные файлы для Apache находятся в директории `deploy/`:
- `tracemc.ru.apache.conf` - конфигурация виртуального хоста с SSL
- `tracemc.ru.apache.test.conf` - тестовая конфигурация виртуального хоста (без SSL)
- `setup-apache.sh` - скрипт автоматической настройки Apache

#### Вариант 1: Ручная настройка

##### Тестовая настройка (без SSL)
1. Установите Apache (см. раздел "Установка и настройка Apache")
2. Скопируйте тестовую конфигурацию виртуального хоста:
   ```bash
   sudo cp deploy/tracemc.ru.apache.test.conf /etc/apache2/sites-available/tracemc.ru.conf
   ```
3. Включите сайт:
   ```bash
   sudo a2ensite tracemc.ru.conf
   ```
4. Перезапустите Apache:
   ```bash
   sudo systemctl restart apache2
   ```

##### Продакшн настройка (с SSL)
1. Установите Apache (см. раздел "Установка и настройка Apache")
2. Получите SSL-сертификаты (например, с помощью Let's Encrypt)
3. Скопируйте конфигурацию виртуального хоста:
   ```bash
   sudo cp deploy/tracemc.ru.apache.conf /etc/apache2/sites-available/tracemc.ru.conf
   ```
4. Обновите пути к SSL-сертификатам в конфигурации
5. Включите сайт:
   ```bash
   sudo a2ensite tracemc.ru.conf
   ```
6. Перезапустите Apache:
   ```bash
   sudo systemctl restart apache2
   ```

#### Вариант 2: Автоматическая настройка (рекомендуется)
Используйте скрипт автоматической настройки Apache:
```bash
# Для тестовой настройки (без SSL)
sudo deploy/setup-apache.sh /path/to/mc-monitoring test

# Для продакшн настройки (с SSL)
sudo deploy/setup-apache.sh /path/to/mc-monitoring
```

Скрипт автоматически:
- Проверит наличие необходимых файлов
- Включит необходимые модули Apache
- Скопирует конфигурационный файл с правильными путями
- Включит сайт
- Проверит синтаксис конфигурации
- Перезапустит Apache

### Настройка брандмауэра

#### Ubuntu/Debian (UFW):
```bash
# Разрешить HTTP и HTTPS
sudo ufw allow 'Nginx Full'
```

#### CentOS/RHEL/Rocky Linux (firewalld):
```bash
# Разрешить HTTP и HTTPS
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

### Установка SSL-сертификата (Let's Encrypt)

```bash
# Установка certbot
sudo apt install certbot python3-certbot-nginx  # Ubuntu/Debian
sudo yum install certbot python3-certbot-nginx    # CentOS/RHEL

# Получение и установка SSL-сертификата
sudo certbot --nginx -d tracemc.ru -d www.tracemc.ru
```

### Развертывание с nginx

Конфигурационные файлы для nginx находятся в директории `deploy/`:
- `nginx.conf` - основная конфигурация nginx
- `tracemc.ru` - конфигурация сайта с SSL
- `tracemc.ru.test` - конфигурация сайта для тестирования (без SSL)
- `setup-nginx.sh` - скрипт автоматической настройки nginx

#### Вариант 1: Ручная настройка
1. Установите nginx (см. раздел "Установка и настройка nginx")
2. Скопируйте `nginx.conf` в `/etc/nginx/nginx.conf`
3. Для тестирования скопируйте `tracemc.ru.test` в `/etc/nginx/sites-available/tracemc.ru`
4. Для продакшн скопируйте `tracemc.ru` в `/etc/nginx/sites-available/tracemc.ru`
5. Создайте символическую ссылку: `ln -s /etc/nginx/sites-available/tracemc.ru /etc/nginx/sites-enabled/`
6. Обновите пути к SSL-сертификатам в конфигурации сайта (для продакшн)
7. Перезапустите nginx: `sudo systemctl restart nginx`

#### Вариант 2: Автоматическая настройка (рекомендуется)
Используйте скрипт автоматической настройки nginx:
```bash
# Запустите скрипт от имени root с указанием пути к проекту
sudo deploy/setup-nginx.sh /path/to/mc-monitoring
```

Скрипт автоматически:
- Проверит наличие необходимых файлов
- Создаст необходимые директории
- Скопирует конфигурационные файлы
- Создаст символическую ссылку
- Проверит синтаксис конфигурации
- Перезапустит nginx

#### Решение проблемы "Job for nginx.service failed"
Если nginx не запускается, проверьте следующее:
1. Убедитесь, что пути к SSL-сертификатам в конфигурации сайта существуют
2. Для тестирования используйте файл `tracemc.ru.test`, который не требует SSL-сертификатов
3. Проверьте, что порт 80 и 443 не занят другими приложениями
4. Убедитесь, что директории для логов существуют: `sudo mkdir -p /var/log/nginx/`
5. Проверьте синтаксис конфигурации: `sudo nginx -t`

#### Решение проблемы с путями в конфигурации
Если вы получаете ошибки о несуществующих путях:
1. Убедитесь, что директория проекта существует и доступна
2. Обновите пути в конфигурации сайта в соответствии с реальным расположением файлов
3. Используйте автоматическую настройку, которая сама обновит пути

### Запуск как системный сервис

#### Вариант 1: Ручная установка
Файл systemd находится в `deploy/tracemc.service`. Для использования:
1. Скопируйте файл в `/etc/systemd/system/tracemc.service`
2. Откройте файл и обновите пути в соответствии с вашей установкой:
   - `WorkingDirectory` - путь к директории с приложением
   - `ExecStart` - путь к node.js (проверьте командой `which node`)
3. Перезагрузите systemd: `sudo systemctl daemon-reload`
4. Включите сервис: `sudo systemctl enable tracemc.service`
5. Запустите сервис: `sudo systemctl start tracemc.service`

#### Вариант 2: Автоматическая установка (рекомендуется)
Используйте скрипт автоматической установки сервиса:
```bash
# Перейдите в директорию deploy
cd deploy

# Запустите скрипт установки
./install-service.sh
```

Скрипт автоматически:
- Проверит наличие необходимых файлов
- Создаст корректный файл сервиса с правильными путями
- Скопирует файл сервиса в системную директорию
- Перезагрузит systemd
- Включит и запустит сервис

#### Решение проблемы "Failed to enable unit: Unit file tracemc.service does not exist"
Если вы получаете эту ошибку, убедитесь что:
1. Файл скопирован в правильную директорию: `sudo cp deploy/tracemc.service /etc/systemd/system/`
2. systemd перезагружен: `sudo systemctl daemon-reload`
3. Название сервиса указано правильно: `sudo systemctl enable tracemc.service` (без .service в конце)

#### Решение проблемы автоматического закрытия приложения
Если приложение автоматически закрывается при запуске как сервис:
1. Убедитесь, что все зависимости установлены: `npm install`
2. Проверьте права доступа к файлам базы данных
3. Используйте скрипт автоматической установки сервиса: `deploy/install-service.sh`

## Использование

### Для пользователей:
1. Зарегистрируйтесь или войдите в систему
2. Просматривайте сервера на главной странице или странице новых серверов
3. Кликните на сервер для просмотра детальной информации
4. Ставьте лайки/дизлайки серверам (золотые лайки ограничены 1 в день)
5. Добавляйте свои сервера (только для авторизованных пользователей)

### Для администраторов:
1. Войдите в систему
2. Перейдите в административную панель: `/admin.html`
3. Управляйте серверами и пользователями
4. Настраивайте параметры системы

## Структура проекта

```
mc-monitoring/
├── public/                  # Frontend файлы
│   ├── css/                 # Стили
│   ├── js/                  # JavaScript
│   ├── images/             # Изображения
│   ├── index.html          # Главная страница
│   ├── new.html             # Новые сервера
│   ├── server.html          # Страница сервера
│   ├── login.html          # Страница входа
│   ├── register.html       # Страница регистрации
│   ├── add-server.html     # Добавление сервера
│   └── admin.html           # Админ панель
├── deploy/                 # Файлы для развертывания
│   ├── nginx.conf           # Основная конфигурация nginx
│   ├── tracemc.ru           # Конфигурация сайта nginx (с SSL)
│   ├── tracemc.ru.test     # Конфигурация сайта nginx (тестовая, без SSL)
│   ├── tracemc.ru.apache.conf    # Конфигурация виртуального хоста Apache (с SSL)
│   ├── tracemc.ru.apache.test.conf # Конфигурация виртуального хоста Apache (тестовая, без SSL)
│   ├── tracemc.service      # Системный сервис
│   ├── install-service.sh  # Скрипт установки сервиса
│   ├── setup-nginx.sh      # Скрипт настройки nginx
│   └── setup-apache.sh     # Скрипт настройки Apache
├── server.js                # Основной сервер
├── direct-server.js        # Прямой запуск сервера
├── test-server.js           # Тестовый скрипт запуска
├── .env                     # Конфигурация
├── package.json             # Зависимости
└── README.md                # Документация
```

## API Эндпоинты

- `POST /api/register` - Регистрация пользователя
- `POST /api/login` - Вход в систему
- `GET /api/servers` - Получение всех серверов
- `GET /api/servers/new` - Получение новых серверов (24 часа)
- `GET /api/servers/:id` - Получение информации о сервере
- `POST /api/servers` - Добавление сервера (требуется аутентификация)
- `POST /api/servers/:id/rate` - Оценка сервера (требуется аутентификация)
- `GET /api/admin/users` - Получение списка пользователей (админ)

## Система рейтинга

- **Обычный лайк**: +1 к рейтингу
- **Дизлайк**: -1 к рейтингу
- **Золотой лайк**: +5 к рейтингу (ограничение: 1 в день на пользователя)

Рейтинг сервера = (лайки - дизлайки + золотые лайки × 5)

## Алгоритм сортировки

1. Новые сервера (созданные в последние 24 часа) показываются первыми
2. Остальные сервера сортируются по рейтингу (по убыванию)

## Будущие улучшения

- [ ] Добавление реального мониторинга онлайна серверов
- [ ] Система комментариев
- [ ] Категории и теги для серверов
- [ ] Поиск и фильтрация
- [ ] Миграция на MySQL
- [ ] Документация API (Swagger)

## Лицензия

ISC