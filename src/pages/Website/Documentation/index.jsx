import React, { useState, useEffect } from 'react';
import './documentation.css'; // Make sure to import the CSS file

const ApiDocumentation = () => {
  const [activeSection, setActiveSection] = useState('intro');

  useEffect(() => {
    const handleScroll = () => {
      const anchors = document.querySelectorAll('.anchor');
      let currentId = '';

      // Loop backwards to find the first anchor above the scroll line
      for (let i = anchors.length - 1; i >= 0; i--) {
        if (window.scrollY + 100 >= anchors[i].offsetTop) {
          currentId = anchors[i].id;
          break;
        }
      }

      // If we are at the top, activate the first one
      if (window.scrollY < 100 && anchors.length > 0) {
        currentId = anchors[0].id;
      }

      setActiveSection(currentId);
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll(); // Trigger once on mount to set initial state

    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <>
      {/* SIDEBAR */}
      <div className="sidebar">
        <div className="logo-area">
          <h2>Tedrick Bairn</h2>
          <p className='para'>API v1.0 Documentation</p>
        </div>

        <ul className="nav-links">
          <li className="nav-header">Introduction</li>
          <li><a href="#intro" className={`nav-link ${activeSection === 'intro' ? 'active' : ''}`}>Overview</a></li>
          <li><a href="#auth-headers" className={`nav-link ${activeSection === 'auth-headers' ? 'active' : ''}`}>Authentication</a></li>
          <li><a href="#status-codes" className={`nav-link ${activeSection === 'status-codes' ? 'active' : ''}`}>Status Codes</a></li>

          <li className="nav-header">User Module</li>
          <li><a href="#register" className={`nav-link ${activeSection === 'register' ? 'active' : ''}`}>Register</a></li>
          <li><a href="#login" className={`nav-link ${activeSection === 'login' ? 'active' : ''}`}>Login</a></li>
          <li><a href="#get-profile" className={`nav-link ${activeSection === 'get-profile' ? 'active' : ''}`}>Get Profile</a></li>
          <li><a href="#update-profile" className={`nav-link ${activeSection === 'update-profile' ? 'active' : ''}`}>Update Profile</a></li>

          <li className="nav-header">Chat & AI Module</li>
          <li><a href="#create-chat" className={`nav-link ${activeSection === 'create-chat' ? 'active' : ''}`}>Create Chat</a></li>
          <li><a href="#stream-message" className={`nav-link ${activeSection === 'stream-message' ? 'active' : ''}`}>Stream Message (SSE)</a></li>
          <li><a href="#upload-rag" className={`nav-link ${activeSection === 'upload-rag' ? 'active' : ''}`}>Upload Document (RAG)</a></li>

          <li className="nav-header">Translation Orchestrator</li>
          <li><a href="#ws-translate" className={`nav-link ${activeSection === 'ws-translate' ? 'active' : ''}`}>WebSocket Streaming</a></li>
          <li><a href="#upload-file-trans" className={`nav-link ${activeSection === 'upload-file-trans' ? 'active' : ''}`}>Upload File</a></li>

          <li className="nav-header">Internal GPU Server</li>
          <li><a href="#gpu-overview" className={`nav-link ${activeSection === 'gpu-overview' ? 'active' : ''}`}>Overview</a></li>
          <li><a href="#gpu-translate" className={`nav-link ${activeSection === 'gpu-translate' ? 'active' : ''}`}>POST /translate</a></li>

          <li><a href="#gpu-detect-ai" className={`nav-link ${activeSection === 'gpu-detect-ai' ? 'active' : ''}`}>POST /v1/detect-ai</a></li>
          <li><a href="#gpu-chat-completions" className={`nav-link ${activeSection === 'gpu-chat-completions' ? 'active' : ''}`}>POST /v1/chat/completions</a></li>
        </ul>
      </div>

      {/* MAIN CONTENT WRAPPER */}
      <div className="main-content">
        {/* CONTENT CONTAINER */}
        <div className="content-container">
          
          {/* INTRO */}
          <a id="intro" className="anchor"></a>
          <h1 className='upperh'>API Introduction</h1>
          <p className='para' >Welcome to the API documentation for the Omni AI Translator & Chatbot system. This API allows you to manage users, conduct AI chat sessions with RAG (Retrieval Augmented Generation), and perform high-performance document translation.</p>
          <p className='para' ><strong>Base URL:</strong> <code>http://your-server-ip:8000</code></p>

          <a id="auth-headers" className="anchor"></a>
          <h2 className='midh2'>Authentication</h2>
          <p className='para' >The API uses two types of authentication:</p>
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Header Key</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Bearer Token</strong></td>
                <td><code>Authorization: Bearer &lt;token&gt;</code></td>
                <td>Used for client-facing endpoints (Login, Chat, Profile). Obtained via <code>/api/login</code>.</td>
              </tr>
              <tr>
                <td><strong>Internal API Key</strong></td>
                <td><code>X-Internal-API-Key</code></td>
                <td>Used strictly for the <strong>GPU Translation Server</strong> communication.</td>
              </tr>
            </tbody>
          </table>

          <a id="status-codes" className="anchor"></a>
          <h2 className='midh2'>Status Codes</h2>
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Status</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>200</td>
                <td>OK</td>
                <td>Request was successful.</td>
              </tr>
              <tr>
                <td>201</td>
                <td>Created</td>
                <td>Resource was successfully created.</td>
              </tr>
              <tr>
                <td>400</td>
                <td>Bad Request</td>
                <td>Invalid parameters or missing fields.</td>
              </tr>
              <tr>
                <td>401</td>
                <td>Unauthorized</td>
                <td>Missing or invalid authentication token.</td>
              </tr>
              <tr>
                <td>403</td>
                <td>Forbidden</td>
                <td>You do not have permission to access this resource (e.g., Banned user).</td>
              </tr>
              <tr>
                <td>503</td>
                <td>Service Unavailable</td>
                <td>Database or GPU Model is not loaded/connected.</td>
              </tr>
            </tbody>
          </table>

          <hr style={{ border: 0, borderTop: '1px solid #eee', margin: '40px 0' }} />

          {/* USER MODULE */}
          <a id="register" className="anchor"></a>
          <h2 className='midh2'>User Authentication</h2>

          <h3 className='lowh3'><span className="badge post">POST</span> /api/register</h3>
          <p className='para' >Register a new user account.</p>
          <pre>
{`{
    "fullName": "John Doe",
    "email": "john@example.com",
    "password": "securepassword123",
    "phoneNo": "1234567890",
    "country": "USA",
    "status": "active"  
}`}
          </pre>

          <a id="login" className="anchor"></a>
          <h3 className='lowh3'><span className="badge post">POST</span> /api/login</h3>
          <p className='para'>Authenticate a user and receive a JWT Bearer token.</p>
          <pre>
{`{
    "email": "john@example.com",
    "password": "securepassword123"
}`}
          </pre>
          <strong>Response:</strong>
          <pre>
{`{
    "message": "Login successful!",
    "token": "eyJhbGciOiJIUzI1NiIsIn...",
    "role": "user"
}`}
          </pre>

          <a id="get-profile" className="anchor"></a>
          <h3 className='lowh3'><span className="badge get">GET</span> /api/user/profile</h3>
          <p className='para' >Retrieve details of the currently logged-in user.</p>
          <p className='para' ><strong>Headers:</strong> <code>Authorization: Bearer &lt;token&gt;</code></p>

          <a id="update-profile" className="anchor"></a>
          <h3 className='lowh3'><span className="badge patch">PATCH</span> /api/user/profile</h3>
          <p className='para' >Update user details. All fields are optional.</p>
          <pre>
{`{
    "fullName": "John Updated",
    "phoneNo": "9876543210"
}`}
          </pre>

          <hr style={{ border: 0, borderTop: '1px solid #eee', margin: '40px 0' }} />

          {/* CHAT MODULE */}
          <a id="create-chat" className="anchor"></a>
          <h2 className='midh2'>Chat & AI Module</h2>

          <h3 className='lowh3'><span className="badge post">POST</span> /api/chats</h3>
          <p className='para' >Start a new chat session.</p>
          <pre>
{`{
    "title": "Project Discussion"
}`}
          </pre>

          <a id="stream-message" className="anchor"></a>
          <h3 className='lowh3'><span className="badge post">POST</span> /api/chats/{`{chat_id}`}/messages/stream</h3>
          <p className='para' >Send a message to the AI and receive a streamed response using <strong>Server-Sent Events (SSE)</strong>.</p>
          <div className="warning-box">
            <strong>Note:</strong> This endpoint returns <code>Content-Type: text/event-stream</code>. The client must listen for data chunks.
          </div>
          <p className='para' ><strong>Parameters:</strong></p>
          <ul>
            <li><code>chat_id</code> (Path Parameter): The ID of the chat.</li>
          </ul>
          <pre>
{`{
    "content": "Analyze the attached PDF file and summarize it."
}`}
          </pre>
          <strong>Stream Data Format:</strong>
          <pre>
{`data: {"type": "text", "data": "Sure, I can help..."}

data: {"type": "text", "data": " with that summary."}`}
          </pre>

          <a id="upload-rag" className="anchor"></a>
          <h3 className='lowh3'><span className="badge post">POST</span> /api/chats/{`{chat_id}`}/upload</h3>
          <p className='para' >Upload a document (PDF, TXT, DOCX) to the chat context (RAG).</p>
          <p className='para' ><strong>Content-Type:</strong> <code>multipart/form-data</code></p>
          <table>
            <thead>
              <tr>
                <th>Key</th>
                <th>Type</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>file</td>
                <td>File</td>
                <td>The document file to be analyzed.</td>
              </tr>
            </tbody>
          </table>

          <hr style={{ border: 0, borderTop: '1px solid #eee', margin: '40px 0' }} />

          {/* TRANSLATION ORCHESTRATOR */}
          <a id="ws-translate" className="anchor"></a>
          <h2 className='midh2'>Translation Orchestrator (WebSocket)</h2>
          <p className='para' >The translation process is handled via WebSocket for real-time progress updates.</p>

          <h3 className='lowh3'><span className="badge ws">WS</span> /ws/translate?token={`{jwt_token}`}</h3>
          <p className='para' ><strong>Connection:</strong> Connect to this endpoint with the user's JWT token in the query parameter.</p>

          <h4>1. Request: Start File Translation</h4>
          <pre>
{`{
    "type": "start_file_translation",
    "target_languages": ["Spanish", "French"],
    "output_format": "pdf",
    "gcs_path": "translation_staging/user_id/file.docx",
    "content_type": "application/vnd.openxmlformats..."
}`}
          </pre>

          <h4>2. Request: Real-time Text Translation</h4>
          <pre>
{`{
    "type": "realtime_text",
    "content": "Hello world",
    "target_languages": ["Hindi"],
    "source_language": "auto"
}`}
          </pre>

          <h4>Response Events</h4>
          <p className='para' >The server sends JSON objects with a <code>type</code> field:</p>
          <ul>
            <li><code>{`{"type": "status", "message": "..."}`}</code> - General status updates.</li>
            <li><code>{`{"type": "progress", "value": 0.5, "message": "..."}`}</code> - Progress bar (0.0 to 1.0).</li>
            <li><code>{`{"type": "download_ready", "url": "..."}`}</code> - Final file download URL.</li>
            <li><code>{`{"type": "text_chunk", "text": "...", "target_lang": "..."}`}</code> - For real-time text mode.</li>
          </ul>

          <a id="upload-file-trans" className="anchor"></a>
          <h3 className='lowh3'><span className="badge post">POST</span> /api/translate/upload</h3>
          <p className='para' >Stage a file for translation before sending the WebSocket command.</p>
          <p className='para' ><strong>Returns:</strong> A <code>gcs_path</code> to be used in the WebSocket request.</p>

          <hr style={{ border: 0, borderTop: '1px solid #eee', margin: '40px 0' }} />

          {/* GPU SERVER MODULE */}
          <a id="gpu-overview" className="anchor"></a>
          <h2 className='midh2' style={{ borderTop: '4px solid var(--accent-color)', paddingTop: '20px' }}>Internal GPU Translation Server</h2>
          <div className="warning-box">
            This section documents the separate GPU-based microservice acting as a <strong>Multi-Model Switchboard</strong>. It dynamically routes translation requests (MADLAD-400 & NLLB-200), performs AI text detection (DeBERTa), and acts as a secure proxy to a local LLM instance (Ollama). This service is internal and requires an API Key.
          </div>
          
          <p className='para' ><strong>Technology Stack:</strong> Python, FastAPI, PyTorch, Transformers.</p>
          <p className='para' ><strong>Hardware Requirement:</strong> NVIDIA GPU (CUDA).</p>

          <a id="gpu-translate" className="anchor"></a>
          <h3 className='lowh3'><span className="badge post">POST</span> /translate</h3>
          <p className='para' >Perform a direct synchronous translation. The server automatically cleans and maps the provided language codes to route the request to the most optimal model ( NLLB for supported African/global dialects, and MADLAD for general fallbacks/forced requests).</p>


          <p className='para' ><strong>Authentication:</strong></p>
          <p className='para' >Header: <code>X-Internal-API-Key: {`{your_env_api_key}`}</code></p>

          <p className='para' ><strong>Request Body (JSON):</strong></p>
          <table>
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Type</th>
                <th>Required</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>text</code></td>
                <td>string</td>
                <td>Yes</td>
                <td>The raw text to translate. Max length restricted to 1024 tokens.</td>
              </tr>
              <tr>
                <td><code>target_language_code</code></td>
                <td>string</td>
                <td>Yes</td>
                <td>The target language code. Accepts standard ISO codes (e.g., <code>hi</code>), FLORES-200 codes (e.g., <code>hin_Deva</code>), or explicit MADLAD tags (e.g., <code>&lt;2fr&gt;</code>).</td>
              </tr>
              <tr>
                <td><code>source_language_code</code></td>
                <td>string</td>
                <td>No</td>
                <td>The source language code. Accepts standard ISO or FLORES-200 codes. (Default: <code>en</code>).</td>
              </tr>
            </tbody>
          </table>

          <p className='para' ><strong>Example Request:</strong></p>
          <pre>
{`POST /translate
Headers:
  Content-Type: application/json
  X-Internal-API-Key: my_secret_key

Body:
{
    "text": "Hello, how are you?",
    "target_language_code": "hi",
    "source_language_code": "en"
}`}
          </pre>

          <p className='para' ><strong>Example Response (200 OK):</strong></p>
          <pre>
{`{
    "translated_text": "नमस्ते, आप कैसे हैं?"
}`}
          </pre>

          <p className='para' ><strong>Error Responses:</strong></p>
          <ul>
            <li><code>401 Unauthorized</code>: Invalid or missing API Key.</li>
            <li><code>400 Bad Request</code>: Missing text payload, invalid model routing ("No model found for language code"), or a processing crash (returns <code>Server Error: ...</code> details).</li>
          </ul>

{/* ========================================== */}
          {/* NEW ENDPOINT: AI DETECT                      */}
          {/* ========================================== */}
          <hr style={{ border: 0, borderTop: '1px dashed #eee', margin: '30px 0' }} />
          
          <a id="gpu-detect-ai" className="anchor"></a>
          <h3 className='lowh3'><span className="badge post">POST</span> /v1/detect-ai</h3>
          <p className='para'>Scores text chunks for AI-generation probability using a high-accuracy, local DeBERTa-v3-large model.</p>

          <p className='para'><strong>Authentication:</strong></p>
          <p className='para'>Header: <code>X-Internal-API-Key: {`{your_env_api_key}`}</code></p>

          <p className='para'><strong>Request Body (JSON):</strong></p>
          <table>
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Type</th>
                <th>Required</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>text</code></td>
                <td>string</td>
                <td>Yes</td>
                <td>The raw text to analyze for AI-generation probability. Cannot be empty.</td>
              </tr>
            </tbody>
          </table>

          <p className='para'><strong>Example Request:</strong></p>
          <pre>
{`POST /v1/detect-ai
Headers:
  Content-Type: application/json
  X-Internal-API-Key: my_secret_key

Body:
{
    "text": "In today's fast-paced digital world, leveraging AI is paramount for synergy."
}`}
          </pre>

          <p className='para'><strong>Example Response (200 OK):</strong></p>
          <pre>
{`{
    "status": "success",
    "result": [
        {
            "label": "LABEL_1",
            "score": 0.985
        }
    ]
}`}
          </pre>
          
          <div className="warning-box" style={{ marginTop: '15px', backgroundColor: '#f8f9fa', borderLeft: '4px solid #6c757d', padding: '10px' }}>
            <strong>Label Mapping Guide:</strong><br/>
            Because this endpoint uses a raw fine-tuned ML model, it returns standard machine labels. Please map these in the frontend:<br/>
            • <code>LABEL_0</code> = Human-written text.<br/>
            • <code>LABEL_1</code> = AI-generated text.
          </div>


          {/* ========================================== */}
          {/* NEW ENDPOINT: LLM PASSTHROUGH                */}
          {/* ========================================== */}
          <hr style={{ border: 0, borderTop: '1px dashed #eee', margin: '30px 0' }} />

          <a id="gpu-chat-completions" className="anchor"></a>
          <h3 className='lowh3'><span className="badge post">POST</span> /v1/chat/completions</h3>
          <p className='para'>A secure passthrough to the local Ollama instance for handling LLM inference without exposing the Ollama port directly.</p>

          <p className='para'><strong>Authentication:</strong></p>
          <p className='para'>Header: <code>X-Internal-API-Key: {`{your_env_api_key}`}</code></p>

          <p className='para'><strong>Request Body (JSON):</strong></p>
          <p className='para'>Accepts a standard OpenAI-compatible Chat Completions payload. If the <code>model</code> parameter is omitted, the server will automatically default to <code>llama3.3:70b</code>.</p>
          
          <p className='para'><strong>Example Request:</strong></p>
          <pre>
{`POST /v1/chat/completions
Headers:
  Content-Type: application/json
  X-Internal-API-Key: my_secret_key

Body:
{
    "model": "llama3.3:70b",
    "messages": [
        { "role": "system", "content": "You are a helpful assistant." },
        { "role": "user", "content": "Explain quantum computing in one sentence." }
    ],
    "stream": false
}`}
          </pre>

          <p className='para'><strong>Example Response (200 OK):</strong></p>
          <pre>
{`{
    "model": "llama3.3:70b",
    "created_at": "2026-03-23T15:18:49.123Z",
    "message": {
        "role": "assistant",
        "content": "Quantum computing utilizes the principles of quantum mechanics to process information in ways that traditional computers cannot."
    },
    "done": true,
    "total_duration": 4503211,
    "prompt_eval_count": 24,
    "eval_count": 22
}`}
          </pre>
          
          <p className='para'><strong>Additional Errors for GPU Endpoints:</strong></p>
          <ul>
            <li><code>500 Internal Server Error</code>: Failure to connect to local Ollama instance or model loading failure.</li>
            <li><code>502/503/etc</code>: Ollama-specific errors passed directly back to the client.</li>
          </ul>

        </div>

        {/* FOOTER */}
        <footer>
          &copy; 2026 Corp Marvel Infotech.
        </footer>
      </div>
    </>
  );
};

export default ApiDocumentation;