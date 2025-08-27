# GPT-5 Integration Test Checklist

## ✅ Completed Tests
- [x] **Image Handling**: Paste images in Claude Code
  - Fixed: Added data URI prefix for raw base64
  - Fixed: Changed detail from "high" to "auto" for token optimization

- [x] **Subagent Metrics**: Token counts now working with GPT-5
  - ✅ Shows actual metrics: "(4 tool uses • 54.1k tokens • 3m 30.5s)"
  - ✅ Double conversion bug fixed in anthropic.transformer.ts
  - ✅ First time seeing real token counts with GPT-5!

## 🧪 Tests Still Needed

### 1. Parameter Transformations
- [ ] **max_tokens → max_completion_tokens**
  - Test: Send request with `max_tokens: 1000`
  - Expected: Transformed to `max_completion_tokens: 1000`
  
- [ ] **Temperature Restriction**
  - Test: Send request with `temperature: 0.7`
  - Expected: Temperature removed (GPT-5 only accepts 1.0)

### 2. Reasoning Parameters
- [ ] **Inline Token Processing** (`:quick`, `:deep`, `:explain`, `:brief`)
  - Test: Type `:deep` before a prompt
  - Expected: Token stripped, `reasoning_effort: "high"` set
  
- [ ] **Prefix Tokens** (`Quick:`, `Deep:`, `Explain:`, `Brief:`)
  - Test: Start prompt with `Deep: explain this code`
  - Expected: Token stripped, appropriate parameters set

- [ ] **Reasoning Object Conversion**
  - Test: Request with `reasoning: {effort: "high"}`
  - Expected: Converted to `reasoning_effort: "high"`

### 3. Tool Handling
- [ ] **Tool Format Conversion**
  - Test: Use any MCP tool (File search, Web search, etc.)
  - Expected: Anthropic format converted to OpenAI function format
  
- [ ] **Tool Result Messages**
  - Test: Execute a tool and check response format
  - Expected: Proper `tool_call_id` format, not Anthropic's `tool_use_id`

- [ ] **JSON Schema Cleaning**
  - Test: Tools with `$schema` and `additionalProperties`
  - Expected: These fields stripped before sending to OpenAI

### 4. Verbosity Validation
- [ ] **Valid Values**
  - Test: `verbosity: "low"`, `"medium"`, `"high"`
  - Expected: Pass through unchanged
  
- [ ] **Invalid Values**
  - Test: `verbosity: "minimal"` or other invalid values
  - Expected: Parameter removed

### 5. Usage Format Conversion
- [ ] **Subagent Metrics**
  - Test: Launch a subagent task
  - Expected: Should show actual token counts, not "0 tokens"
  - Format: OpenAI's `prompt_tokens/completion_tokens` → Claude's `input_tokens/output_tokens`
  
  **Fix Details:**
  - Fixed double conversion bug in `anthropic.transformer.ts:953-990`
  - Enhanced statusline parser in `statusline.ts:474-491` for backward compatibility
  - Added debug logging in CCR's `index.ts:153,161`
  
  **Testing Steps:**
  1. Start a new subagent request (no restart needed - CCR is external)
  2. Check display format: `(X tool uses • Y tokens • Zm Ss)`
  3. Note: Old sessions may show 0 due to cached transcript data
  
  **Verify with:**
  ```bash
  # Run test script
  node /tmp/test-subagent-usage.mjs
  
  # Check debug logs
  grep "CCR DEBUG" ~/.claude-code-router/claude-code-router.log
  ```

### 6. Reasoning Content Extraction
- [ ] **Reasoning Display**
  - Test: Make a request that triggers reasoning
  - Expected: `reasoning_content` prepended to response as `<reasoning>...</reasoning>`

### 7. Long Context Routing
- [ ] **Large Prompts**
  - Test: Send a very long prompt (>380K tokens)
  - Expected: Routes to configured `longContext` model (now set to `openai,gpt-5`)

### 8. Background Model Routing
- [ ] **Haiku Requests**
  - Test: Request with `claude-3-5-haiku` model
  - Expected: Routes to `background` model (`openai,gpt-5-mini`)

### 9. Error Handling
- [ ] **Token Limit Exceeded**
  - Test: Send request exceeding GPT-5's limits
  - Expected: Clear error message about token limits
  
- [ ] **Invalid Image URL**
  - Test: Malformed image data
  - Expected: Proper error handling

### 10. Streaming Responses
- [ ] **Stream Processing**
  - Test: Streaming response from GPT-5
  - Expected: Proper chunk handling and usage tracking

## 🔧 Test Commands

### Quick Test Suite
```bash
# Test reasoning tokens
echo ":deep What is consciousness?" | ccr code

# Test tool usage
echo "Search for information about GPT-5" | ccr code

# Test image handling (paste an image in Claude Code UI)

# Test subagent metrics
echo "Task(analyze this code)" | ccr code
```

### Verify Configuration
```bash
# Check routing
tail -f ~/.claude-code-router/claude-code-router.log

# Check transformer logs (if enabled)
tail -f /tmp/openai-transformer-debug.log
```

## 📊 Expected Behaviors

### Successful GPT-5 Request
1. Router selects `openai,gpt-5` based on conditions
2. Parameters transformed (max_tokens → max_completion_tokens)
3. Reasoning parameters converted if present
4. Tools converted to OpenAI format
5. Response includes usage in Claude format
6. Reasoning content extracted if present

### Common Issues & Solutions
| Issue | Solution |
|-------|----------|
| "0 tokens" in subagents | Usage format conversion working |
| Images cause 404/400 errors | Image normalization and `detail: "auto"` |
| "invalid_image_url" | Data URI prefix added |
| Context length exceeded | Router configuration for long context |
| Tool errors | Tool format conversion working |

## 🚀 Integration Points to Test

1. **Claude Code → CCR**: Inline reasoning tokens
2. **CCR → LLMS**: Request routing and transformation
3. **LLMS → OpenAI**: Parameter normalization
4. **OpenAI → LLMS**: Response transformation
5. **LLMS → CCR**: Usage format conversion
6. **CCR → Claude Code**: Metrics display

## 📝 Notes

- All fixes are in the `gpt5-complete-integration` branch
- Install script updated to use unified branches
- Both LLMS and CCR repos have the complete integration