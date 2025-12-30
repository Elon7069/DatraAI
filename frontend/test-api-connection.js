/**
 * Quick test script to check if frontend can connect to backend
 * Run this in browser console or as a Node script
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

async function testConnection() {
  console.log('🧪 Testing API Connection...');
  console.log('API Base URL:', API_BASE_URL);
  
  // Test 1: Health check
  try {
    console.log('\n[Test 1] Health Check...');
    const healthResponse = await fetch(`${API_BASE_URL}/health`);
    if (healthResponse.ok) {
      const data = await healthResponse.json();
      console.log('✅ Health check passed:', data);
    } else {
      console.log('❌ Health check failed:', healthResponse.status, healthResponse.statusText);
    }
  } catch (error) {
    console.error('❌ Health check error:', error.message);
    console.error('   Make sure backend is running on', API_BASE_URL);
  }
  
  // Test 2: Chat health
  try {
    console.log('\n[Test 2] Chat Health Check...');
    const chatHealthResponse = await fetch(`${API_BASE_URL}/api/chat/health`);
    if (chatHealthResponse.ok) {
      const data = await chatHealthResponse.json();
      console.log('✅ Chat health check passed:', data);
    } else {
      console.log('❌ Chat health check failed:', chatHealthResponse.status, chatHealthResponse.statusText);
    }
  } catch (error) {
    console.error('❌ Chat health check error:', error.message);
  }
  
  // Test 3: Chat endpoint
  try {
    console.log('\n[Test 3] Chat Endpoint Test...');
    const chatResponse = await fetch(`${API_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: 'Hello, this is a test'
      })
    });
    
    if (chatResponse.ok) {
      const data = await chatResponse.json();
      console.log('✅ Chat endpoint works!');
      console.log('Response:', data);
    } else {
      const errorData = await chatResponse.text();
      console.log('❌ Chat endpoint failed:', chatResponse.status, chatResponse.statusText);
      console.log('Error:', errorData);
    }
  } catch (error) {
    console.error('❌ Chat endpoint error:', error.message);
    if (error.message.includes('Failed to fetch') || error.message.includes('ECONNREFUSED')) {
      console.error('   → Backend server is not running or not accessible');
      console.error('   → Start backend with: cd backend && python -m uvicorn main:app --reload');
    }
  }
  
  console.log('\n✅ Connection test complete!');
}

// Run if in browser
if (typeof window !== 'undefined') {
  window.testApiConnection = testConnection;
  console.log('💡 Run testApiConnection() in console to test connection');
}

// Run if in Node
if (typeof module !== 'undefined' && module.exports) {
  module.exports = testConnection;
  testConnection();
}

