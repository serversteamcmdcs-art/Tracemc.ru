// proxy.js - Прокси-сервер для маршрутизации между главным сайтом и админкой
const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const https = require('https');
const http = require('http');
const fs = require('fs');

const app = express();
const PORT = 80;
const SSL_PORT = 443;

// SSL Configuration (adjust paths to your actual certificate locations)
const SSL_CERT_PATH = '/etc/letsencrypt/live/tracemc.ru/fullchain.pem';
const SSL_KEY_PATH = '/etc/letsencrypt/live/tracemc.ru/privkey.pem';

// Check if SSL certificates exist
const sslExists = fs.existsSync(SSL_CERT_PATH) && fs.existsSync(SSL_KEY_PATH);

// Прокси для главного сайта (tracemc.ru)
const proxyOptions = {
    target: 'http://localhost:3000',
    changeOrigin: true,
    router: {
        'tracemc.ru': 'http://localhost:3000',
        'www.tracemc.ru': 'http://localhost:3000',
    },
};

app.use('/', createProxyMiddleware(proxyOptions));

// Graceful shutdown
let isShuttingDown = false;
let httpServer, httpsServer;

function gracefulShutdown() {
  if (isShuttingDown) {
    console.log('Shutdown already in progress');
    return;
  }
  
  isShuttingDown = true;
  console.log('Shutting down proxy server gracefully...');
  
  // Close servers
  if (httpServer) {
    httpServer.close(() => {
      console.log('HTTP server closed.');
    });
  }
  
  if (httpsServer) {
    httpsServer.close(() => {
      console.log('HTTPS server closed.');
    });
  }
  
  // Force close after 5 seconds
  setTimeout(() => {
    console.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 5000);
}

// Start HTTP server (redirects to HTTPS)
httpServer = http.createServer((req, res) => {
  res.writeHead(301, { "Location": "https://" + req.headers['host'] + req.url });
  res.end();
}).listen(PORT, () => {
  console.log(`HTTP redirect server running on port ${PORT}`);
});

// Start HTTPS server with SSL (only if certificates exist)
if (sslExists) {
  try {
    const sslOptions = {
      cert: fs.readFileSync(SSL_CERT_PATH),
      key: fs.readFileSync(SSL_KEY_PATH)
    };

    httpsServer = https.createServer(sslOptions, app).listen(SSL_PORT, () => {
      console.log(`Proxy server with SSL running on port ${SSL_PORT}`);
      console.log(`Main site: https://tracemc.ru`);
    });
  } catch (error) {
    console.error('Failed to start HTTPS server:', error.message);
    console.log('Starting HTTP server only...');
    
    httpServer = http.createServer(app).listen(PORT, () => {
      console.log(`Proxy server running on port ${PORT}`);
      console.log(`Main site: http://tracemc.ru`);
    });
  }
} else {
  console.log('SSL certificates not found. Starting HTTP server only...');
  
  httpServer = http.createServer(app).listen(PORT, () => {
    console.log(`Proxy server running on port ${PORT}`);
    console.log(`Main site: http://tracemc.ru`);
  });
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