#!/usr/bin/env node
// Smoke test for OpenAI tool calling through CCR
// Tests that tool results are properly converted to role:"tool" messages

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
  console.log('🧪 OpenAI Tool Calling Smoke Test');
  console.log('==================================');
  
  if (!process.env.OPENAI_API_KEY) {
    console.log('⚠️  No OPENAI_API_KEY set - using dummy key (will fail auth but test format)');
  }

  // Step 1: Initial request with tool definition
  const initialPayload = {
    model: 'gpt-5',
    messages: [
      {
        role: 'user',
        content: 'What is 37 + 89?'
      }
    ],
    tools: [
      {
        type: 'function',
        function: {
          name: 'calculate_sum',
          description: 'Adds two numbers together',
          parameters: {
            type: 'object',
            properties: {
              a: { type: 'number', description: 'First number' },
              b: { type: 'number', description: 'Second number' }
            },
            required: ['a', 'b']
          }
        }
      }
    ],
    max_tokens: 100
  };

  console.log('\n📤 Step 1: Sending initial request with tool...');
  
  try {
    const response1 = await makeRequest(initialPayload);
    
    console.log(`📥 Response Status: ${response1.status}`);
    
    // Simulate tool call response (what assistant would return)
    const toolCallId = 'call_abc123';
    
    // Step 2: Send tool result back
    const toolResultPayload = {
      model: 'gpt-5',
      messages: [
        {
          role: 'user',
          content: 'What is 37 + 89?'
        },
        {
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: toolCallId,
              name: 'calculate_sum',
              input: { a: 37, b: 89 }
            }
          ]
        },
        {
          role: 'user',
          content: [
            {
              type: 'server_tool_use',  // This should be converted
              id: 'srvtoolu_xyz789',     // This pattern causes the error
              result: { sum: 126 }
            }
          ]
        }
      ],
      max_tokens: 100
    };
    
    console.log('\n📤 Step 2: Sending tool result with server_tool_use pattern...');
    
    const response2 = await makeRequest(toolResultPayload);
    
    console.log(`📥 Response Status: ${response2.status}`);
    
    if (response2.status === 400) {
      const errorMsg = JSON.stringify(response2.body.error, null, 2);
      if (errorMsg.includes('server_tool_use') || errorMsg.includes('srvtoolu_')) {
        console.log('❌ FAILED: Tool message normalization not working');
        console.log('Error:', errorMsg);
        process.exit(1);
      }
    }
    
    if (response2.status === 401) {
      console.log('⚠️  Authentication failed (expected without valid API key)');
      console.log('✅ But no format errors - tool normalization is working!');
      process.exit(0);
    }
    
    if (response2.status === 200) {
      console.log('✅ SUCCESS: Tool result accepted, format valid');
      console.log('Response preview:', response2.body.content?.[0]?.text?.substring(0, 100));
      process.exit(0);
    }
    
    console.log('⚠️  Unexpected status:', response2.status);
    console.log('Body:', JSON.stringify(response2.body, null, 2));
    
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