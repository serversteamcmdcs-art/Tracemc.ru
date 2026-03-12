require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DOMAIN = process.env.DOMAIN || `http://localhost:${PORT}`;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Simple test route
app.get('/', (req, res) => {
  res.json({ message: 'Server is running' });
});

app.get('/api/test', (req, res) => {
  res.json({ message: 'API is working' });
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`Simple server running on ${DOMAIN}`);
  console.log(`Local access: http://localhost:${PORT}`);
  console.log('Press Ctrl+C to stop the server');
});

// Keep the process alive
setInterval(() => {
  console.log(`Server is still running at ${new Date().toISOString()}`);
}, 30000);

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Received SIGINT signal. Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('Received SIGTERM signal. Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});