// Simple API test without external dependencies
const https = require('https');
const http = require('http');
const querystring = require('querystring');

// Configuration
const HOST = 'localhost';
const PORT = 3000;
const BASE_URL = `http://${HOST}:${PORT}`;

// Test data
const testUser = {
  email: 'test@example.com',
  password: 'testpassword'
};

const testServer = {
  name: 'Test Server',
  description: 'This is a test server',
  ip_address: '127.0.0.1',
  domain: 'test.example.com',
  banner_url: ''
};

// Simple HTTP client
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

// Test functions
async function testAPI() {
  console.log('Testing API endpoints...');
  
  try {
    // Test root endpoint
    console.log('\n1. Testing root endpoint...');
    const rootResponse = await makeRequest({
      hostname: HOST,
      port: PORT,
      path: '/',
      method: 'GET'
    });
    console.log('Root endpoint status:', rootResponse.statusCode);
    console.log('Root endpoint data:', rootResponse.data);
    
    // Test API test endpoint
    console.log('\n2. Testing API test endpoint...');
    const apiTestResponse = await makeRequest({
      hostname: HOST,
      port: PORT,
      path: '/api/test',
      method: 'GET'
    });
    console.log('API test endpoint status:', apiTestResponse.statusCode);
    console.log('API test endpoint data:', apiTestResponse.data);
    
    console.log('\nAPI tests completed.');
  } catch (error) {
    console.error('Error during API tests:', error.message);
  }
}

// Run the tests
testAPI();