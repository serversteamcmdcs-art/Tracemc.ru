#!/usr/bin/env node

// Unified server that combines all functionality
// Includes: server.js, simple-server.js, test-api.js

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
const querystring = require('querystring');
const multer = require('multer');
const fs = require('fs');
const net = require('net');

// Configuration
const app = express();
const PORT = process.env.PORT || 3000;
const DOMAIN = process.env.DOMAIN || `http://localhost:${PORT}`;
const IS_TEST_MODE = process.argv.includes('--test');

// Configure multer for banner uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, 'public', 'banners');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    // Generate unique filename with timestamp
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, 'banner-' + uniqueSuffix + ext);
  }
});

const fileFilter = (req, file, cb) => {
  // Accept only image files
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

// Middleware
app.use(cors());
app.use(express.json());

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

    // Admins table
    db.run(`
      CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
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
        version TEXT,
        banner_url TEXT,
        owner_id INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        emerald_status BOOLEAN DEFAULT 0,
        diamond_status BOOLEAN DEFAULT 0,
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
    console.log('Login attempt for email:', email);

    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
      if (err) {
        console.error('Database error during login:', err);
        return res.status(500).json({ error: 'Login failed' });
      }
      
      if (!user) {
        console.log('User not found for email:', email);
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      console.log('User found:', user.email);
      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        console.log('Invalid password for user:', email);
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET);
      console.log('Login successful for user:', email);
      res.json({ token });
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Admin login route
app.post('/api/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    console.log('Admin login attempt for email:', email);

    db.get('SELECT * FROM admins WHERE email = ?', [email], async (err, admin) => {
      if (err) {
        console.error('Database error during admin login:', err);
        return res.status(500).json({ error: 'Login failed' });
      }
      
      if (!admin) {
        console.log('Admin not found for email:', email);
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      console.log('Admin found:', admin.email);
      const validPassword = await bcrypt.compare(password, admin.password);
      if (!validPassword) {
        console.log('Invalid password for admin:', email);
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = jwt.sign({ id: admin.id, email: admin.email, role: 'admin' }, process.env.JWT_SECRET);
      console.log('Admin login successful for email:', email);
      res.json({ token });
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Admin registration route
app.post('/api/admin/register', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Check if admin already exists
    db.get('SELECT * FROM admins WHERE email = ?', [email], async (err, existingAdmin) => {
      if (existingAdmin) {
        return res.status(400).json({ error: 'Admin already exists' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      db.run('INSERT INTO admins (email, password) VALUES (?, ?)', [email, hashedPassword], function(err) {
        if (err) {
          return res.status(400).json({ error: 'Failed to create admin' });
        }

        const token = jwt.sign({ id: this.lastID, email, role: 'admin' }, process.env.JWT_SECRET);
        res.json({ token });
      });
    });
  } catch (error) {
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Banner upload endpoint
app.post('/api/upload-banner', authenticateToken, upload.single('banner'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    // Return the file path that can be stored in database
    const bannerUrl = `/banners/${req.file.filename}`;
    res.json({ 
      success: true, 
      bannerUrl: bannerUrl,
      filename: req.file.filename
    });
  } catch (error) {
    console.error('Error uploading banner:', error);
    res.status(500).json({ error: 'Failed to upload banner' });
  }
});

// Server routes
app.post('/api/servers', authenticateToken, (req, res) => {
  const { name, description, ip_address, domain, version, banner_url, boost_type } = req.body;

  // Validate required fields
  if (!name || typeof name !== 'string' || name.trim() === '') {
    return res.status(400).json({ error: 'Name is required and must be a string' });
  }

  // Validate domain if provided
  if (domain && typeof domain !== 'string') {
    return res.status(400).json({ error: 'Domain must be a string' });
  }

  // Validate IP address if provided
  if (ip_address && typeof ip_address !== 'string') {
    return res.status(400).json({ error: 'IP address must be a string' });
  }

  // Validate version if provided
  if (version && typeof version !== 'string') {
    return res.status(400).json({ error: 'Version must be a string' });
  }

  // Validate boost type if provided
  if (boost_type && typeof boost_type !== 'string') {
    return res.status(400).json({ error: 'Boost type must be a string' });
  }

  // Either domain or IP address must be provided
  if ((!domain || domain.trim() === '') && (!ip_address || ip_address.trim() === '')) {
    return res.status(400).json({ error: 'Either domain or IP address must be provided' });
  }

  db.run(
    'INSERT INTO servers (name, description, ip_address, domain, version, banner_url, owner_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [name, description, ip_address, domain, version, banner_url, req.user.id],
    function(err) {
      if (err) {
        console.error('Database error:', err);
        return res.status(400).json({ error: 'Failed to create server' });
      }
      
      const serverId = this.lastID;
      
      // If boost type is specified, create a boost record
      if (boost_type) {
        // Determine boost price based on boost type
        let boostPrice = 0;
        switch(boost_type) {
          case 'premium':
            boostPrice = 500;
            break;
          case 'vip':
            boostPrice = 1000;
            break;
          case 'top_position':
            boostPrice = 2000;
            break;
          case 'extra_slots':
            boostPrice = 300;
            break;
          case 'special_tag':
            boostPrice = 150;
            break;
          default:
            boostPrice = 0;
        }
        
        // Create boost record
        db.run(
          'INSERT INTO boosts (server_id, user_id, boost_type, amount, created_at, expires_at) VALUES (?, ?, ?, ?, datetime("now"), datetime("now", "+30 days"))',
          [serverId, req.user.id, boost_type, boostPrice],
          (err) => {
            if (err) {
              console.error('Error creating boost:', err);
              // Don't return an error here as the server was already created successfully
            } else {
              // Apply the boost effect to the server
              applyBoostEffect(serverId, boost_type);
            }
          }
        );
      }
      
      res.json({ id: serverId, name, description, ip_address, domain, version, banner_url, boost_type });
    }
  );
});

// Function to apply boost effect to a server
function applyBoostEffect(serverId, boostType) {
  switch(boostType) {
    case 'premium':
      // Premium boost could add special features to the server
      db.run(
        'INSERT INTO premium_features (server_id, feature_type, value, created_at, expires_at) VALUES (?, ?, ?, datetime("now"), datetime("now", "+30 days"))',
        [serverId, 'premium', 'active', new Date().toISOString(), new Date(Date.now() + 30*24*60*60*1000).toISOString()],
        (err) => {
          if (err) {
            console.error(`Error applying premium boost to server ${serverId}:`, err);
          }
        }
      );
      break;
    case 'vip':
      // VIP boost could add special features to the server
      db.run(
        'INSERT INTO premium_features (server_id, feature_type, value, created_at, expires_at) VALUES (?, ?, ?, datetime("now"), datetime("now", "+30 days"))',
        [serverId, 'vip', 'active', new Date().toISOString(), new Date(Date.now() + 30*24*60*60*1000).toISOString()],
        (err) => {
          if (err) {
            console.error(`Error applying VIP boost to server ${serverId}:`, err);
          }
        }
      );
      break;
    case 'top_position':
      // Top position boost could temporarily increase server rating or visibility
      db.run(
        'INSERT INTO premium_features (server_id, feature_type, value, created_at, expires_at) VALUES (?, ?, ?, datetime("now"), datetime("now", "+30 days"))',
        [serverId, 'top_position', 'active', new Date().toISOString(), new Date(Date.now() + 30*24*60*60*1000).toISOString()],
        (err) => {
          if (err) {
            console.error(`Error applying top position boost to server ${serverId}:`, err);
          }
        }
      );
      break;
    case 'extra_slots':
      // Extra slots boost could increase the displayed max players
      db.run(
        'INSERT INTO premium_features (server_id, feature_type, value, created_at, expires_at) VALUES (?, ?, ?, datetime("now"), datetime("now", "+30 days"))',
        [serverId, 'extra_slots', 'active', new Date().toISOString(), new Date(Date.now() + 30*24*60*60*1000).toISOString()],
        (err) => {
          if (err) {
            console.error(`Error applying extra slots boost to server ${serverId}:`, err);
          }
        }
      );
      break;
    case 'special_tag':
      // Special tag boost could add a special tag to the server
      db.run(
        'INSERT INTO premium_features (server_id, feature_type, value, created_at, expires_at) VALUES (?, ?, ?, datetime("now"), datetime("now", "+30 days"))',
        [serverId, 'special_tag', 'active', new Date().toISOString(), new Date(Date.now() + 30*24*60*60*1000).toISOString()],
        (err) => {
          if (err) {
            console.error(`Error applying special tag boost to server ${serverId}:`, err);
          }
        }
      );
      break;
    default:
      console.log(`Unknown boost type: ${boostType}`);
  }
}

app.get('/api/servers', (req, res) => {
  // Get all servers with rating and current online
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

  db.all(query, [], async (err, servers) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch servers' });
    }

    // Add current online for each server
    for (let server of servers) {
      const onlineResult = await new Promise((resolve) => {
        db.get(`
          SELECT online_players 
          FROM online_stats 
          WHERE server_id = ? 
          ORDER BY timestamp DESC 
          LIMIT 1
        `, [server.id], (err, result) => {
          resolve(err ? null : result);
        });
      });
      
      server.current_online = onlineResult ? onlineResult.online_players : 0;
    }
    
    // Add tags to servers
    const taggedServers = addServerTags(servers);
    res.json(taggedServers);
  });
});

// Function to add tags to servers based on their properties
function addServerTags(servers) {
  const now = new Date();
  const oneDay = 24 * 60 * 60 * 1000; // milliseconds in a day
  
  return servers.map(server => {
    const tags = [];
    const serverAge = now - new Date(server.created_at);
    
    // Add "New" tag for servers created in the last 24 hours
    if (serverAge < oneDay) {
      tags.push('Новый');
    }
    
    // Add "Popular" tag for servers with rating > 10
    if (server.rating > 10) {
      tags.push('Популярный');
    }
    
    // Add "Gold" tag for servers with gold likes > 3
    if (server.gold_likes > 3) {
      tags.push('Золотой сервер');
    }
    
    // Add "Most Liked" tag for servers with likes > 20
    if (server.likes > 20) {
      tags.push('Самый залайкованный');
    }
    
    return {
      ...server,
      tags
    };
  });
}

app.get('/api/servers/new', (req, res) => {
  // Get servers created in the last 24 hours
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  db.all(`
    SELECT s.*, COALESCE(SUM(CASE WHEN r.rating_type = 'like' THEN 1
                                   WHEN r.rating_type = 'dislike' THEN -1
                                   WHEN r.rating_type = 'gold_like' THEN 5
                                   ELSE 0 END), 0) as rating
    FROM servers s
    LEFT JOIN ratings r ON s.id = r.server_id
    WHERE s.created_at >= ?
    GROUP BY s.id
    ORDER BY s.created_at DESC
  `, [twentyFourHoursAgo], (err, servers) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch new servers' });
    }
    res.json(servers);
  });
});



// Server status endpoint
app.get('/api/servers/:id/status', async (req, res) => {
  const serverId = req.params.id;
  
  try {
    // Get server info from database
    db.get('SELECT * FROM servers WHERE id = ?', [serverId], async (err, server) => {
      if (err || !server) {
        return res.status(404).json({ error: 'Server not found' });
      }

      const address = getServerAddress(server);
      if (!address) {
        return res.status(400).json({ error: 'Invalid server address' });
      }

      const port = getServerPort(server);
      const status = await pingMinecraftServer(address, port);
      
      // Update online stats in database if server is online
      if (status.online) {
        db.run(
          'INSERT INTO online_stats (server_id, online_players) VALUES (?, ?)',
          [serverId, status.players],
          (err) => {
            if (err) {
              console.error('Error updating online stats:', err);
            }
          }
        );
      }

      res.json({
        server_id: serverId,
        address: `${address}:${port}`,
        ...status
      });
    });
  } catch (error) {
    console.error('Error checking server status:', error);
    res.status(500).json({ error: 'Failed to check server status' });
  }
});

// ============================================
// REMOVED PLAYER CHECK ENDPOINTS
// ============================================

app.get('/api/servers/:id', (req, res) => {
  const serverId = req.params.id;

  db.get('SELECT * FROM servers WHERE id = ?', [serverId], (err, server) => {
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

      // Get current online players
      db.get(`
        SELECT online_players 
        FROM online_stats 
        WHERE server_id = ? 
        ORDER BY timestamp DESC 
        LIMIT 1
      `, [serverId], (err, currentOnlineResult) => {
        server.current_online = currentOnlineResult ? currentOnlineResult.online_players : 0;

        // Get online stats for the last 24 hours
        db.all(`
          SELECT online_players, timestamp
          FROM online_stats
          WHERE server_id = ? AND timestamp >= datetime('now', '-24 hours')
          ORDER BY timestamp
        `, [serverId], (err, onlineStats) => {
          server.online_stats = onlineStats || [];
          res.json(server);
        });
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

// Admin middleware - check if user is admin
function requireAdmin(req, res, next) {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }
    next();
}

// Admin routes
app.get('/api/admin/users', authenticateToken, requireAdmin, (req, res) => {
    db.all('SELECT id, email, role, created_at FROM users ORDER BY created_at DESC', [], (err, users) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to fetch users' });
        }
        res.json(users);
    });
});

// Edit user
app.put('/api/admin/users/:id', authenticateToken, requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { email, role, password } = req.body;
    
    try {
        let query, params;
        
        if (password) {
            // Update with new password
            const hashedPassword = await bcrypt.hash(password, 10);
            query = 'UPDATE users SET email = ?, role = ?, password = ? WHERE id = ?';
            params = [email, role, hashedPassword, id];
        } else {
            // Update without password
            query = 'UPDATE users SET email = ?, role = ? WHERE id = ?';
            params = [email, role, id];
        }
        
        db.run(query, params, function(err) {
            if (err) {
                if (err.code === 'UNIQUE_CONSTRAINT') {
                    return res.status(400).json({ error: 'Email already exists' });
                }
                return res.status(500).json({ error: 'Failed to update user' });
            }
            
            if (this.changes === 0) {
                return res.status(404).json({ error: 'User not found' });
            }
            
            res.json({ success: true, message: 'User updated successfully' });
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update user' });
    }
});

// Delete user
app.delete('/api/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {
    const { id } = req.params;
    
    // Prevent admin from deleting themselves
    if (parseInt(id) === req.user.id) {
        return res.status(400).json({ error: 'Cannot delete yourself' });
    }
    
    db.run('DELETE FROM users WHERE id = ?', [id], function(err) {
        if (err) {
            return res.status(500).json({ error: 'Failed to delete user' });
        }
        
        if (this.changes === 0) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        res.json({ success: true, message: 'User deleted successfully' });
    });
});

// Create user
app.post('/api/admin/users', authenticateToken, requireAdmin, async (req, res) => {
    const { email, password, role = 'user' } = req.body;
    
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        
        db.run('INSERT INTO users (email, password, role) VALUES (?, ?, ?)', 
               [email, hashedPassword, role], 
               function(err) {
            if (err) {
                if (err.code === 'UNIQUE_CONSTRAINT') {
                    return res.status(400).json({ error: 'Email already exists' });
                }
                return res.status(500).json({ error: 'Failed to create user' });
            }
            
            res.json({ 
                success: true, 
                message: 'User created successfully',
                user: { id: this.lastID, email, role }
            });
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create user' });
    }
});

// Rating routes
app.post('/api/servers/:id/rate', authenticateToken, (req, res) => {
  const serverId = req.params.id;
  const { rating_type } = req.body;
  const userId = req.user.id;

  // Check if user already rated this server
  db.get('SELECT * FROM ratings WHERE server_id = ? AND user_id = ?', [serverId, userId], (err, existingRating) => {
    if (existingRating) {
      // If user already rated this server, remove the rating (allowing them to change their vote)
      db.run('DELETE FROM ratings WHERE server_id = ? AND user_id = ?', [serverId, userId], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Failed to remove rating' });
        }
        // If this was the same rating type, consider it a removal and don't insert a new one
        if (existingRating.rating_type === rating_type) {
          return res.json({ success: true, removed: true });
        }
        // Continue to insert new rating
        insertRating(serverId, userId, rating_type, res);
      });
    } else {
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
    }
  });
});

// Function to update server status after rating
function updateServerStatusAfterRating(serverId) {
  // Calculate total likes for the server
  db.get(`
    SELECT 
      COALESCE(SUM(CASE WHEN rating_type = 'like' THEN 1 ELSE 0 END), 0) as total_likes
    FROM ratings
    WHERE server_id = ?
  `, [serverId], (err, result) => {
    if (err) {
      console.error('Error calculating server likes:', err);
      return;
    }
    
    const totalLikes = result ? result.total_likes : 0;
    
    // Determine server status based on likes
    let emeraldStatus = 0;
    let diamondStatus = 0;
    
    if (totalLikes >= 10000) {
      diamondStatus = 1;
      emeraldStatus = 0; // Remove emerald status if diamond is achieved
    } else if (totalLikes >= 5000) {
      emeraldStatus = 1;
    }
    
    // Update server status in database
    db.run(
      'UPDATE servers SET emerald_status = ?, diamond_status = ? WHERE id = ?',
      [emeraldStatus, diamondStatus, serverId],
      (err) => {
        if (err) {
          console.error('Error updating server status:', err);
        }
      }
    );
  });
}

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

// Helper function to get server address (domain or IP)
function getServerAddress(server) {
  if (server.domain && server.domain.trim() !== '') {
    // Remove port from domain if present
    const domain = server.domain.trim();
    if (domain.includes(':')) {
      return domain.split(':')[0];
    }
    return domain;
  }
  if (server.ip_address && server.ip_address.trim() !== '') {
    // Remove port from IP if present
    const ip = server.ip_address.trim();
    if (ip.includes(':')) {
      return ip.split(':')[0];
    }
    return ip;
  }
  return null;
}

// Helper function to get server port from address
function getServerPort(server) {
  // Check if port is specified in domain
  if (server.domain && server.domain.includes(':')) {
    const port = parseInt(server.domain.split(':')[1]);
    if (!isNaN(port)) return port;
  }
  // Check if port is specified in IP
  if (server.ip_address && server.ip_address.includes(':')) {
    const port = parseInt(server.ip_address.split(':')[1]);
    if (!isNaN(port)) return port;
  }
  // Default Minecraft port
  return 25565;
}

// Function to write VarInt (used in Minecraft protocol)
function writeVarInt(buffer, value, offset) {
  let i = offset;
  do {
    let temp = value & 0x7F;
    value >>>= 7;
    if (value !== 0) {
      temp |= 0x80;
    }
    buffer[i++] = temp;
  } while (value !== 0);
  return i - offset;
}

// Function to read VarInt from buffer
function readVarInt(buffer, offset) {
  let value = 0;
  let position = 0;
  let currentByte;
  let i = offset;
  
  do {
    currentByte = buffer[i++];
    value |= (currentByte & 0x7F) << position;
    position += 7;
  } while ((currentByte & 0x80) !== 0);
  
  return { value: value, length: i - offset };
}

// Function to read string from buffer
function readString(buffer, offset) {
  const varInt = readVarInt(buffer, offset);
  const stringLength = varInt.value;
  const stringBytes = buffer.slice(offset + varInt.length, offset + varInt.length + stringLength);
  return { 
    string: stringBytes.toString('utf8'), 
    length: varInt.length + stringLength 
  };
}

// Function to ping a Minecraft server and get its status using mcsrvstat.us API
async function pingMinecraftServer(host, port = 25565) {
  try {
    // Construct the API URL
    const apiUrl = `https://api.mcsrvstat.us/3/${host}:${port}`;
    
    // Make request to the API
    const response = await fetch(apiUrl);
    const data = await response.json();
    
    if (!data || !data.online) {
      return {
        online: false,
        players: 0,
        max_players: 0,
        player_list: [],
        version: 'Unknown',
        protocol: 'Unknown',
        description: 'Server is offline or unreachable',
        favicon: null,
        latency: -1
      };
    }
    
    // Extract server information from API response
    const players = data.players || {};
    const versionInfo = data.version || {};
    const motd = data.motd || {};
    
    return {
      online: true,
      players: players.online || 0,
      max_players: players.max || 0,
      player_list: players.list || [], // List of players currently online
      version: versionInfo.name || 'Unknown',
      protocol: versionInfo.protocol || 'Unknown',
      description: motd.clean || motd.raw || 'No description',
      favicon: data.icon || null,
      latency: data.ping || -1 // API might not always provide latency
    };
  } catch (error) {
    console.error('Error checking server status with mcsrvstat.us API:', error);
    // Return offline status if API request fails
    return {
      online: false,
      players: 0,
      max_players: 0,
      player_list: [],
      version: 'Unknown',
      protocol: 'Unknown',
      description: error.message,
      favicon: null,
      latency: -1
    };
  }
}





// Endpoint to get status of all servers at once
app.get('/api/servers/status/all', async (req, res) => {
  try {
    db.all('SELECT id, domain, ip_address FROM servers', [], async (err, servers) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch servers' });
      }

      const serverStatuses = [];
      
      for (const server of servers) {
        try {
          const address = getServerAddress(server);
          if (!address) continue;

          const port = getServerPort(server);
          const status = await pingMinecraftServer(address, port);
          
          // Update online stats if server is online
          if (status.online) {
            db.run(
              'INSERT INTO online_stats (server_id, online_players) VALUES (?, ?)',
              [server.id, status.players],
              (err) => {
                if (err) {
                  console.error(`Error updating stats for server ${server.id}:`, err);
                }
              }
            );
          }
          
          serverStatuses.push({
            server_id: server.id,
            address: `${address}:${port}`,
            ...status
          });
        } catch (error) {
          console.error(`Error checking server ${server.id}:`, error);
          serverStatuses.push({
            server_id: server.id,
            online: false,
            error: error.message,
            players: 0
          });
        }
      }
      
      res.json(serverStatuses);
    });
  } catch (error) {
    console.error('Error checking server statuses:', error);
    res.status(500).json({ error: 'Failed to check server statuses' });
  }
});



app.get('/api/test', (req, res) => {
  res.json({ 
    message: 'API is working correctly',
    timestamp: new Date().toISOString(),
    test_mode: IS_TEST_MODE
  });
});

// Alternative server status endpoint
app.get('/api/server-status/:id', async (req, res) => {
  const serverId = req.params.id;
  
  try {
    // Get server info from database
    db.get('SELECT * FROM servers WHERE id = ?', [serverId], async (err, server) => {
      if (err || !server) {
        return res.status(404).json({ error: 'Server not found' });
      }

      const address = getServerAddress(server);
      if (!address) {
        return res.status(400).json({ error: 'Invalid server address' });
      }

      const port = getServerPort(server);
      const status = await pingMinecraftServer(address, port);
      
      res.json({
        server_id: serverId,
        address: `${address}:${port}`,
        ...status
      });
    });
  } catch (error) {
    console.error('Error checking server status:', error);
    res.status(500).json({ error: 'Failed to check server status' });
  }
});

// Debug endpoint
app.get('/api/debug/routes', (req, res) => {
  const routes = [];
  app._router.stack.forEach(middleware => {
    if (middleware.route) {
      routes.push({
        path: middleware.route.path,
        methods: Object.keys(middleware.route.methods)
      });
    }
  });
  res.json(routes);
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



// Serve static files (CSS, JS, images)
app.use('/css', express.static(path.join(__dirname, 'public', 'css')));
app.use('/js', express.static(path.join(__dirname, 'public', 'js')));
app.use('/banners', express.static(path.join(__dirname, 'public', 'banners')));

// Serve static files with automatic index.html
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html'],
  index: 'index.html'
}));

// Explicit HTML page routes (fixes Express 5 compatibility for extensionless URLs)
const htmlPages = ['login', 'register', 'profile', 'add-server', 'server', 'admin-panel', 'new', 'index2'];
htmlPages.forEach(page => {
  app.get(`/${page}`, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', `${page}.html`));
  });
});

// Root route - serve main page (last resort)
app.get('/', (req, res) => {
  console.log('Root route accessed');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`Unified Minecraft Server Monitoring running on ${DOMAIN}`);
  console.log(`Local access: http://localhost:${PORT}`);
  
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

// Graceful shutdown
let isShuttingDown = false;

function gracefulShutdown() {
  if (isShuttingDown) {
    console.log('Shutdown already in progress');
    return;
  }
  
  isShuttingDown = true;
  console.log('Shutting down gracefully...');
  
  // Close server
  server.close(() => {
    console.log('Server closed.');
    
    // Close database
    db.close((err) => {
      if (err) {
        console.error('Error closing database:', err);
      } else {
        console.log('Database connection closed.');
      }
      process.exit(0);
    });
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