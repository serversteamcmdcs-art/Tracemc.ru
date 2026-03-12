const axios = require('axios');
const fs = require('fs');

// Read the .env file to get the JWT secret
require('dotenv').config();

// Function to create a test server
async function createTestServer() {
  try {
    // First, let's register a test user
    console.log('Registering test user...');
    const registerResponse = await axios.post('http://localhost:3000/api/register', {
      email: 'test@example.com',
      password: 'testpassword'
    });
    
    console.log('Registration response:', registerResponse.data);
    const token = registerResponse.data.token;
    
    // Now let's create a test server
    console.log('Creating test server...');
    const serverResponse = await axios.post('http://localhost:3000/api/servers', {
      name: 'Test Server',
      description: 'This is a test server',
      ip_address: '127.0.0.1',
      domain: 'test.example.com',
      banner_url: ''
    }, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log('Server creation response:', serverResponse.data);
    
    // Let's also test getting the server
    console.log('Getting server list...');
    const serversResponse = await axios.get('http://localhost:3000/api/servers');
    console.log('Server list:', serversResponse.data);
    
  } catch (error) {
    console.error('Error:', error.response ? error.response.data : error.message);
  }
}

// Run the test
createTestServer();