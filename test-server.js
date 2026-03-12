const { exec } = require('child_process');
const path = require('path');

// Change to the project directory
const projectDir = path.join(__dirname);

// Start the server
const serverProcess = exec('node server.js', {
  cwd: projectDir,
  env: { ...process.env, NODE_ENV: 'development' }
});

serverProcess.stdout.on('data', (data) => {
  console.log(`Server Output: ${data}`);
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
  serverProcess.kill('SIGINT');
});

process.on('SIGTERM', () => {
  console.log('Shutting down server...');
  serverProcess.kill('SIGTERM');
});

console.log('Starting Minecraft Server Monitoring...');
console.log('Server will be available at http://localhost:3000');
console.log('Press Ctrl+C to stop the server');