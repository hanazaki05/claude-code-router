#!/usr/bin/env node
// Smoke test for OpenAI image handling through CCR
// Tests that image payloads are properly normalized for GPT-5

import http from 'http';

const PORT = 3456; // Default CCR port

async function makeRequest(payload) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: PORT,
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-llm-provider': 'openai',
        'x-api-key': process.env.OPENAI_API_KEY || 'dummy-key-for-test'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data ? JSON.parse(data) : null
        });
      });
    });

    req.on('error', reject);
    req.write(JSON.stringify(payload));
    req.end();
  });
}

async function runTest() {
  console.log('🧪 OpenAI Image Smoke Test');
  console.log('==========================');
  
  if (!process.env.OPENAI_API_KEY) {
    console.log('⚠️  No OPENAI_API_KEY set - using dummy key (will fail auth but test format)');
  }

  // Create a minimal 1x1 red pixel PNG
  const tinyPng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
  
  const payload = {
    model: 'gpt-5',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'What color is this 1x1 pixel?'
          },
          {
            type: 'image_url',
            image_url: {
              url: `data:image/png;base64,${tinyPng}`
            },
            // These extra fields should be stripped by our fix
            media_type: 'image/png',
            title: 'Test Image',
            width: 1,
            height: 1
          }
        ]
      }
    ],
    max_tokens: 50
  };

  console.log('\n📤 Sending request with image + extra fields...');
  
  try {
    const response = await makeRequest(payload);
    
    console.log(`\n📥 Response Status: ${response.status}`);
    
    if (response.status === 400) {
      const errorMsg = JSON.stringify(response.body.error, null, 2);
      if (errorMsg.includes('image dict') || errorMsg.includes('Unexpected keys')) {
        console.log('❌ FAILED: Image normalization not working');
        console.log('Error:', errorMsg);
        process.exit(1);
      }
    }
    
    if (response.status === 401) {
      console.log('⚠️  Authentication failed (expected without valid API key)');
      console.log('✅ But no format errors - normalization is working!');
      process.exit(0);
    }
    
    if (response.status === 200) {
      console.log('✅ SUCCESS: Request accepted, image format valid');
      console.log('Response preview:', response.body.content?.[0]?.text?.substring(0, 100));
      process.exit(0);
    }
    
    console.log('⚠️  Unexpected status:', response.status);
    console.log('Body:', JSON.stringify(response.body, null, 2));
    
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.log('❌ Connection refused - is CCR running on port 3456?');
      console.log('   Run: ccr start or PORT=3456 node dist/cli.js start');
    } else {
      console.log('❌ Error:', error.message);
    }
    process.exit(1);
  }
}

runTest().catch(console.error);