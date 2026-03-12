#!/usr/bin/env node

// SSL-enabled server for Minecraft Server Monitoring System
// Uses the existing unified-server.js functionality but adds HTTPS support

// Load environment variables
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
const https = require('https');
const http = require('http');
const fs = require('fs');
const querystring = require('querystring');

// Configuration
const app = express();
const PORT = process.env.PORT || 3000;
const SSL_PORT = process.env.SSL_PORT || 443;
const DOMAIN = process.env.DOMAIN || `https://localhost:${SSL_PORT}`;
const IS_TEST_MODE = process.argv.includes('--test');

// SSL Configuration
const SSL_CERT_PATH = '/etc/letsencrypt/live/tracemc.ru/fullchain.pem';
const SSL_KEY_PATH = '/etc/letsencrypt/live/tracemc.ru/privkey.pem';

// Middleware
app.use(cors());
app.use(express.json());
// Serve static files without extensions
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html']
}));

// Database setup
const db = new sqlite3.Database('./database.sqlite', (err) => {
  if (err) {
    console.error('Database connection error:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    initializeDatabase();
  }
});

// Initialize database tables
function initializeDatabase() {
  db.serialize(() => {
    // Users table
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Servers table
    db.run(`
      CREATE TABLE IF NOT EXISTS servers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        ip_address TEXT NOT NULL,
        domain TEXT,
        banner_url TEXT,
        owner_id INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (owner_id) REFERENCES users(id)
      )
    `);

    // Ratings table
    db.run(`
      CREATE TABLE IF NOT EXISTS ratings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        rating_type TEXT NOT NULL, -- 'like', 'dislike', 'gold_like'
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (server_id) REFERENCES servers(id),
        FOREIGN KEY (user_id) REFERENCES users(id),
        UNIQUE(server_id, user_id)
      )
    `);

    // Online stats table
    db.run(`
      CREATE TABLE IF NOT EXISTS online_stats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL,
        online_players INTEGER DEFAULT 0,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (server_id) REFERENCES servers(id)
      )
    `);
  });
}

// JWT Authentication Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.sendStatus(401);

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
}

// Routes
app.post('/api/register', async (req, res) => {
  try {
    const { email, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);

    db.run('INSERT INTO users (email, password) VALUES (?, ?)', [email, hashedPassword], function(err) {
      if (err) {
        return res.status(400).json({ error: 'Email already exists' });
      }

      const token = jwt.sign({ id: this.lastID, email, role: 'user' }, process.env.JWT_SECRET);
      res.json({ token });
    });
  } catch (error) {
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
      if (err || !user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET);
      res.json({ token });
    });
  } catch (error) {
    res.status(500).json({ error: 'Login failed' });
  }
});

// Server routes
app.post('/api/servers', authenticateToken, (req, res) => {
  const { name, description, ip_address, domain, banner_url } = req.body;

  // Validate domain if provided
  if (domain && typeof domain !== 'string') {
    return res.status(400).json({ error: 'Domain must be a string' });
  }

  // Validate IP address if provided
  if (ip_address && typeof ip_address !== 'string') {
    return res.status(400).json({ error: 'IP address must be a string' });
  }

  // Either domain or IP address must be provided
  if (!domain && !ip_address) {
    return res.status(400).json({ error: 'Either domain or IP address must be provided' });
  }

  db.run(
    'INSERT INTO servers (name, description, ip_address, domain, banner_url, owner_id) VALUES (?, ?, ?, ?, ?, ?)',
    [name, description, ip_address, domain, banner_url, req.user.id],
    function(err) {
      if (err) {
        return res.status(400).json({ error: 'Failed to create server' });
      }
      res.json({ id: this.lastID, name, description, ip_address, domain, banner_url });
    }
  );
});

app.get('/api/servers', (req, res) => {
  // Get all servers with rating and online stats
  const query = `
    SELECT s.*,
           COALESCE(SUM(CASE WHEN r.rating_type = 'like' THEN 1
                             WHEN r.rating_type = 'dislike' THEN -1
                             WHEN r.rating_type = 'gold_like' THEN 5
                             ELSE 0 END), 0) as rating,
           COALESCE(SUM(CASE WHEN r.rating_type = 'like' THEN 1 ELSE 0 END), 0) as likes,
           COALESCE(SUM(CASE WHEN r.rating_type = 'gold_like' THEN 1 ELSE 0 END), 0) as gold_likes
    FROM servers s
    LEFT JOIN ratings r ON s.id = r.server_id
    GROUP BY s.id
    ORDER BY s.created_at DESC, rating DESC
  `;

  db.all(query, [], (err, servers) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch servers' });
    }
    
    // Add tags to servers
    const taggedServers = addServerTags(servers);
    res.json(taggedServers);
  });
});

app.get('/api/servers/new', (req, res) => {
  // Get servers created in the last 24 hours
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  db.all(`
    SELECT s.*,
           COALESCE(SUM(CASE WHEN r.rating_type = 'like' THEN 1
                             WHEN r.rating_type = 'dislike' THEN -1
                             WHEN r.rating_type = 'gold_like' THEN 5
                             ELSE 0 END), 0) as rating,
           COALESCE(SUM(CASE WHEN r.rating_type = 'like' THEN 1 ELSE 0 END), 0) as likes,
           COALESCE(SUM(CASE WHEN r.rating_type = 'gold_like' THEN 1 ELSE 0 END), 0) as gold_likes
    FROM servers s
    LEFT JOIN ratings r ON s.id = r.server_id
    WHERE s.created_at >= ?
    GROUP BY s.id
    ORDER BY s.created_at DESC
  `, [twentyFourHoursAgo], (err, servers) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch new servers' });
    }
    
    // Add tags to servers
    const taggedServers = addServerTags(servers);
    res.json(taggedServers);
  });
});

app.get('/api/servers/:id', (req, res) => {
  const serverId = req.params.id;

  db.get(`
    SELECT s.*,
           COALESCE(SUM(CASE WHEN r.rating_type = 'like' THEN 1 ELSE 0 END), 0) as likes,
           COALESCE(SUM(CASE WHEN r.rating_type = 'gold_like' THEN 1 ELSE 0 END), 0) as gold_likes
    FROM servers s
    LEFT JOIN ratings r ON s.id = r.server_id
    WHERE s.id = ?
    GROUP BY s.id
  `, [serverId], (err, server) => {
    if (err || !server) {
      return res.status(404).json({ error: 'Server not found' });
    }

    // Get rating
    db.get(`
      SELECT
        COALESCE(SUM(CASE WHEN rating_type = 'like' THEN 1
                           WHEN rating_type = 'dislike' THEN -1
                           WHEN rating_type = 'gold_like' THEN 5
                           ELSE 0 END), 0) as rating
      FROM ratings
      WHERE server_id = ?
    `, [serverId], (err, ratingResult) => {
      server.rating = ratingResult ? ratingResult.rating : 0;

      // Add tags to server
      const taggedServer = addServerTags([server])[0];

      // Get online stats for the last 24 hours
      db.all(`
        SELECT online_players, timestamp
        FROM online_stats
        WHERE server_id = ? AND timestamp >= datetime('now', '-24 hours')
        ORDER BY timestamp
      `, [serverId], (err, onlineStats) => {
        taggedServer.online_stats = onlineStats || [];
        res.json(taggedServer);
      });
    });
  });
});

// Create admin user endpoint (for initial setup)
app.post('/api/create-admin', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Check if admin already exists
        db.get('SELECT * FROM users WHERE role = ?', ['admin'], async (err, existingAdmin) => {
            if (existingAdmin) {
                return res.status(400).json({ error: 'Admin user already exists' });
            }

            const hashedPassword = await bcrypt.hash(password, 10);

            db.run('INSERT INTO users (email, password, role) VALUES (?, ?, ?)', [email, hashedPassword, 'admin'], function(err) {
                if (err) {
                    return res.status(400).json({ error: 'Failed to create admin user' });
                }

                const token = jwt.sign({ id: this.lastID, email, role: 'admin' }, process.env.JWT_SECRET);
                res.json({
                    success: true,
                    message: 'Admin user created successfully',
                    token
                });
            });
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create admin user' });
    }
});

// Admin routes
app.get('/api/admin/users', authenticateToken, (req, res) => {
    // Check if user is admin (in a real app, you would check the role from the token)
    // For this demo, we'll allow any authenticated user to access admin functions

    db.all('SELECT id, email, role, created_at FROM users', [], (err, users) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to fetch users' });
        }
        res.json(users);
    });
});

// Rating routes
app.post('/api/servers/:id/rate', authenticateToken, (req, res) => {
  const serverId = req.params.id;
  const { rating_type } = req.body;
  const userId = req.user.id;

  // Check if user already rated this server
  db.get('SELECT * FROM ratings WHERE server_id = ? AND user_id = ?', [serverId, userId], (err, existingRating) => {
    if (existingRating) {
      return res.status(400).json({ error: 'You have already rated this server' });
    }

    // For gold likes, check daily limit
    if (rating_type === 'gold_like') {
      const today = new Date().toISOString().split('T')[0];
      db.get(`
        SELECT COUNT(*) as count
        FROM ratings
        WHERE user_id = ? AND rating_type = 'gold_like'
        AND date(created_at) = date(?)
      `, [userId, today], (err, result) => {
        if (result && result.count >= 1) {
          return res.status(400).json({ error: 'You can only give one gold like per day' });
        }

        // Insert the rating
        insertRating(serverId, userId, rating_type, res);
      });
    } else {
      insertRating(serverId, userId, rating_type, res);
    }
  });
});

function insertRating(serverId, userId, rating_type, res) {
  db.run(
    'INSERT INTO ratings (server_id, user_id, rating_type) VALUES (?, ?, ?)',
    [serverId, userId, rating_type],
    function(err) {
      if (err) {
        return res.status(400).json({ error: 'Failed to rate server' });
      }
      res.json({ success: true });
    }
  );
}

// Simple test routes
app.get('/', (req, res) => {
  res.json({ 
    message: 'Minecraft Server Monitoring System is running',
    timestamp: new Date().toISOString(),
    test_mode: IS_TEST_MODE
  });
});

app.get('/api/test', (req, res) => {
  res.json({ 
    message: 'API is working correctly',
    timestamp: new Date().toISOString(),
    test_mode: IS_TEST_MODE
  });
});

// Simple HTTP client for testing (from test-api.js)
function makeRequest(options, postData) {
  return new Promise((resolve, reject) => {
    const protocol = options.protocol === 'https:' ? https : http;
    
    const req = protocol.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = data ? JSON.parse(data) : {};
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: jsonData
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: data
          });
        }
      });
    });
    
    req.on('error', (e) => {
      reject(e);
    });
    
    if (postData) {
      req.write(postData);
    }
    
    req.end();
  });
}

// Test API function
async function testAPI() {
  console.log('Testing API endpoints...');
  
  try {
    // Test root endpoint
    console.log('\n1. Testing root endpoint...');
    const rootResponse = await makeRequest({
      hostname: 'localhost',
      port: PORT,
      path: '/',
      method: 'GET'
    });
    console.log('Root endpoint status:', rootResponse.statusCode);
    console.log('Root endpoint data:', rootResponse.data);
    
    // Test API test endpoint
    console.log('\n2. Testing API test endpoint...');
    const apiTestResponse = await makeRequest({
      hostname: 'localhost',
      port: PORT,
      path: '/api/test',
      method: 'GET'
    });
    console.log('API test endpoint status:', apiTestResponse.statusCode);
    console.log('API test endpoint data:', apiTestResponse.data);
    
    console.log('\nAPI tests completed.');
    return true;
  } catch (error) {
    console.error('Error during API tests:', error.message);
    return false;
  }
}

// Start HTTP server (redirects to HTTPS)
let httpServer;
try {
  httpServer = http.createServer((req, res) => {
    res.writeHead(301, { "Location": "https://" + req.headers['host'] + req.url });
    res.end();
  }).listen(PORT, () => {
    console.log(`HTTP redirect server running on port ${PORT}`);
  });
} catch (error) {
  console.error('Failed to start HTTP redirect server:', error.message);
}

// Start HTTPS server
let httpsServer;
try {
  const sslOptions = {
    cert: fs.readFileSync(SSL_CERT_PATH),
    key: fs.readFileSync(SSL_KEY_PATH)
  };

  httpsServer = https.createServer(sslOptions, app).listen(SSL_PORT, () => {
    console.log(`Unified Minecraft Server Monitoring running on ${DOMAIN}`);
    console.log(`SSL access: https://localhost:${SSL_PORT}`);
    
    if (IS_TEST_MODE) {
      console.log('Running in test mode');
      // Run API tests after a short delay
      setTimeout(() => {
        testAPI().then(success => {
          if (success) {
            console.log('All tests passed successfully!');
          } else {
            console.log('Some tests failed.');
          }
        });
      }, 2000);
    } else {
      console.log('Press Ctrl+C to stop the server');
      // Keep the process alive with periodic messages
      setInterval(() => {
        console.log(`Server is still running at ${new Date().toISOString()}`);
      }, 60000); // Every minute
    }
  });
} catch (error) {
  console.error('Failed to start HTTPS server:', error.message);
  console.log('Starting HTTP server only...');
  
  const httpServerOnly = http.createServer(app).listen(PORT, () => {
    console.log(`Unified Minecraft Server Monitoring running on http://localhost:${PORT}`);
    
    if (IS_TEST_MODE) {
      console.log('Running in test mode');
      // Run API tests after a short delay
      setTimeout(() => {
        testAPI().then(success => {
          if (success) {
            console.log('All tests passed successfully!');
          } else {
            console.log('Some tests failed.');
          }
        });
      }, 2000);
    } else {
      console.log('Press Ctrl+C to stop the server');
      // Keep the process alive with periodic messages
      setInterval(() => {
        console.log(`Server is still running at ${new Date().toISOString()}`);
      }, 60000); // Every minute
    }
  });
}

// Graceful shutdown
let isShuttingDown = false;

function gracefulShutdown() {
  if (isShuttingDown) {
    console.log('Shutdown already in progress');
    return;
  }
  
  isShuttingDown = true;
  console.log('Shutting down gracefully...');
  
  // Close servers
  if (httpServer) {
    httpServer.close();
  }
  if (httpsServer) {
    httpsServer.close();
  }
  
  // Close database
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err);
    } else {
      console.log('Database connection closed.');
    }
    process.exit(0);
  });
  
  // Force close after 10 seconds
  setTimeout(() => {
    console.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 10000);
}

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);
process.on('SIGUSR2', gracefulShutdown); // Nodemon restart

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Export for testing
module.exports = {
  app,
  db,
  testAPI,
  makeRequest
};