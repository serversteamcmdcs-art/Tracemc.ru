const { exec } = require('child_process');
const path = require('path');

// Set environment variables
process.env.NODE_ENV = 'development';

// Start the server
const serverProcess = exec('node server.js', {
  cwd: __dirname,
  env: process.env
});

serverProcess.stdout.on('data', (data) => {
  console.log(`Server: ${data}`);
});

serverProcess.stderr.on('data', (data) => {
  console.error(`Server Error: ${data}`);
});

serverProcess.on('close', (code) => {
  console.log(`Server process exited with code ${code}`);
});

// Handle process termination
process.on('SIGINT', () => {
  console.log('Shutting down server...');
  serverProcess.kill();
  process.exit();
});

console.log('Starting Minecraft Server Monitoring...');
console.log('Server will be available at http://localhost:3000');