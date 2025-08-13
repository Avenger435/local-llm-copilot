export function getWebviewContent(): string {
    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Local LLM Copilot</title>
        <style>
            :root {
                --border-radius: 8px;
                --transition-speed: 0.2s;
                --shadow-small: 0 2px 6px rgba(0, 0, 0, 0.15);
                --shadow-medium: 0 4px 12px rgba(0, 0, 0, 0.2);
                --shadow-large: 0 8px 24px rgba(0, 0, 0, 0.25);
                --accent-color: var(--vscode-button-background, #0e639c);
                --accent-hover: var(--vscode-button-hoverBackground, #1177bb);
                --border-color: var(--vscode-editorWidget-border, #333);
                --surface-color: var(--vscode-sideBar-background, #252526);
                --surface-hover: var(--vscode-list-hoverBackground, #2a2d2e);
                --text-primary: var(--vscode-editor-foreground, #d4d4d4);
                --text-secondary: var(--vscode-descriptionForeground, #cccccc);
                --spacing-xs: 4px;
                --spacing-sm: 8px;
                --spacing-md: 16px;
                --spacing-lg: 24px;
                --spacing-xl: 32px;
            }

            * {
                box-sizing: border-box;
                transition: all var(--transition-speed) ease-in-out;
            }

            body {
                font-family: var(--vscode, -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif);
                background: var(--vscode-editor-background, #1e1e1e);
                color: var(--text-primary);
                margin: 0;
                padding: 0;
                height: 100vh;
                width: 100vw;
                display: flex;
                flex-direction: row;
                line-height: 1.6;
                font-size: 14px;
            }

            .right-pane {
                width: 100%;
                height: 100vh;
                background: var(--surface-color);
                display: flex;
                flex-direction: column;
                position: relative;
            }

            .pane-header {
                font-size: 1.1em;
                font-weight: 600;
                padding: var(--spacing-md) var(--spacing-lg);
                border-bottom: 1px solid var(--border-color);
                color: var(--vscode-titleBar-activeForeground, #fff);
                background: var(--surface-color);
                position: sticky;
                top: 0;
                z-index: 10;
                display: flex;
                align-items: center;
                gap: var(--spacing-sm);
            }

            .pane-header::before {
                content: '';
                width: 4px;
                height: 16px;
                background: var(--accent-color);
                border-radius: 2px;
                margin-right: var(--spacing-sm);
            }

            .pane-section {
                padding: var(--spacing-md);
                animation: fadeIn 0.3s ease-out;
                max-width: 100%;
                overflow-x: hidden;
            }

            #chatContainer {
                flex: 1;
                display: flex;
                flex-direction: column;
                padding: var(--spacing-sm);
                gap: var(--spacing-sm);
                max-height: calc(100vh - 180px);
            }

            #chatHistory {
                border: 1px solid var(--border-color);
                border-radius: var(--border-radius);
                padding: var(--spacing-lg);
                height: calc(100vh - 280px);
                overflow-y: auto;
                background: var(--vscode-editor-background, #1e1e1e);
                margin-bottom: var(--spacing-md);
                scroll-behavior: smooth;
            }

            .chat-message {
                margin-bottom: var(--spacing-md);
                padding: var(--spacing-md);
                border-radius: var(--border-radius);
                animation: messageSlide 0.3s ease-out;
                max-width: 85%;
                line-height: 1.6;
                position: relative;
                overflow: hidden;
            }

            .chat-message::before {
                content: '';
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                height: 1px;
                background: linear-gradient(90deg, transparent, var(--accent-color), transparent);
                opacity: 0.3;
            }

            .chat-user {
                background: rgba(55, 148, 255, 0.1);
                border-left: 3px solid var(--accent-color);
                margin-right: auto;
            }

            .chat-bot {
                background: rgba(255, 255, 255, 0.05);
                border-right: 3px solid var(--text-secondary);
                margin-left: auto;
            }

            .input-group {
                display: flex;
                gap: var(--spacing-sm);
                align-items: center;
                background: var(--surface-color);
                padding: var(--spacing-sm);
                border-radius: var(--border-radius);
            }

            input[type="text"], select {
                flex: 1;
                padding: 10px 14px;
                border-radius: var(--border-radius);
                border: 1px solid var(--border-color);
                background: var(--vscode-input-background, #252526);
                color: var(--text-primary);
                font-size: 0.95em;
                outline: none;
            }

            input[type="text"]:focus, select:focus {
                border-color: var(--accent-color);
                box-shadow: 0 0 0 2px rgba(14, 99, 156, 0.25);
            }

            button {
                padding: 8px 16px;
                border-radius: var(--border-radius);
                border: none;
                background: var(--accent-color);
                color: #fff;
                font-weight: 500;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: var(--spacing-sm);
                font-size: 0.95em;
                box-shadow: var(--shadow-small);
                position: relative;
                overflow: hidden;
            }

            button::after {
                content: '';
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: linear-gradient(rgba(255,255,255,0.1), transparent);
                opacity: 0;
                transition: opacity 0.2s;
            }

            button:hover::after {
                opacity: 1;
            }

            button:active {
                transform: translateY(1px);
            }

            #pastConnections {
                margin: var(--spacing-xl) 0;
                padding: var(--spacing-lg);
                background: rgba(255, 255, 255, 0.03);
                border-radius: var(--border-radius);
                border: 1px solid var(--border-color);
            }

            #connectionsList {
                margin: var(--spacing-md) 0 0;
                padding-left: 0;
                list-style: none;
            }

            #connectionsList li {
                padding: var(--spacing-md);
                margin-bottom: var(--spacing-sm);
                border-radius: var(--border-radius);
                background: rgba(255, 255, 255, 0.02);
                display: flex;
                justify-content: space-between;
                align-items: center;
                border: 1px solid var(--border-color);
            }

            #connectionsList li:hover {
                background: var(--surface-hover);
            }

            .status-message {
                font-size: 0.9em;
                padding: var(--spacing-sm);
                margin-top: var(--spacing-xs);
                text-align: center;
            }

            .status-success { color: #4caf50; }
            .status-failure { color: #f44336; }
            .status-unknown { color: var(--text-secondary); }

            /* Compact layout adjustments */
            .model-select-row {
                display: grid;
                grid-template-columns: auto 1fr auto;
                gap: var(--spacing-sm);
                align-items: center;
                margin: var(--spacing-md) 0;
            }

            .model-select-row label {
                white-space: nowrap;
            }

            #modelSelect {
                min-width: 0;
            }

            #chatLanding {
                padding: var(--spacing-md);
            }

            #chatLanding h2 {
                font-size: 1.1em;
                margin: 0 0 var(--spacing-sm) 0;
            }

            #chatLanding p {
                font-size: 0.9em;
                margin-bottom: var(--spacing-md);
            }

            @keyframes fadeIn {
                from { opacity: 0; transform: translateY(10px); }
                to { opacity: 1; transform: translateY(0); }
            }

            @keyframes messageSlide {
                from { opacity: 0; transform: translateX(-10px); }
                to { opacity: 1; transform: translateX(0); }
            }

            /* Scrollbar styling */
            ::-webkit-scrollbar {
                width: 8px;
                height: 8px;
            }

            ::-webkit-scrollbar-track {
                background: transparent;
            }

            ::-webkit-scrollbar-thumb {
                background: var(--border-color);
                border-radius: 4px;
            }

            ::-webkit-scrollbar-thumb:hover {
                background: var(--accent-color);
            }
        </style>
    </head>
    <body>
        <div style="flex:1"></div>
        <div class="right-pane">
            <div class="pane-header">Local LLM Copilot</div>
            <div id="connectionSection" class="pane-section">
                <div class="input-group">
                    <label for="llmUrl">URL:</label>
                    <input type="text" id="llmUrl" placeholder="http://localhost:11434" />
                    <button type="button" id="testBtn">Test</button>
                </div>
                <div id="result" class="status-message"></div>
                <div class="model-select-row">
                    <label for="modelSelect">Model:</label>
                    <select id="modelSelect">
                        <option value="">Select a model</option>
                    </select>
                    <button type="button" id="saveBtn">Save</button>
                </div>
                <div id="pastConnections">
                    <strong>Past Connections:</strong>
                    <ul id="connectionsList"></ul>
                </div>
            </div>
            <div id="chatLanding" style="display:none; flex:1;">
                <div style="margin-top:40px;">
                    <h2>Welcome to Local LLM Copilot</h2>
                    <p style="color:var(--vscode-descriptionForeground, #cccccc);margin-bottom:24px;">
                        Start chatting with your local LLM!
                    </p>
                    <div id="chatContainer">
                        <div id="chatHistory"></div>
                        <div style="display: flex; align-items: center;">
                            <input type="text" id="chatInput" placeholder="Type your message..." autocomplete="off" style="flex: 1; margin-right: 8px;" />
                            <button id="sendBtn">Send</button>
                        </div>
                        <div id="chatStatus" style="margin-top:8px; min-height:20px; color:var(--vscode-descriptionForeground, #cccccc); font-size:0.98em;"></div>
                    </div>
                    <button id="changeConnBtn">Change Connection</button>
                </div>
            </div>
        </div>
        <script>
            const vscode = acquireVsCodeApi();

            // --- Connection & Model Logic ---
            function renderConnections(urls) {
                const list = document.getElementById('connectionsList');
                list.innerHTML = '';
                if (!urls || urls.length === 0) {
                    list.innerHTML = '<li>No past connections.</li>';
                } else {
                    urls.forEach(item => {
                        const li = document.createElement('li');
                        li.innerHTML = \`
                            <span style="cursor:pointer;text-decoration:underline">\${item.url}</span>
                            <span class="status-\${item.status ? item.status.toLowerCase() : 'unknown'}" style="margin-left:10px;">
                                [Last connection status: \${item.status || 'Unknown'}]
                            </span>
                        \`;
                        li.querySelector('span').onclick = () => {
                            document.getElementById('llmUrl').value = item.url;
                        };
                        list.appendChild(li);
                    });
                }
            }

            function updateModelDropdown(models) {
                const select = document.getElementById('modelSelect');
                select.innerHTML = '<option value="">Select a model</option>';
                if (models && models.length) {
                    models.forEach(model => {
                        const opt = document.createElement('option');
                        opt.value = model;
                        opt.textContent = model;
                        select.appendChild(opt);
                    });
                }
            }

            document.getElementById('testBtn').addEventListener('click', () => {
                const url = document.getElementById('llmUrl').value;
                vscode.postMessage({ command: 'testConnection', url });
                document.getElementById('result').textContent = 'Testing...';
            });

            document.getElementById('saveBtn').addEventListener('click', () => {
                const url = document.getElementById('llmUrl').value;
                vscode.postMessage({ command: 'saveApiUrl', url });
                document.getElementById('result').textContent = 'Saving...';
            });

            document.getElementById('changeConnBtn').addEventListener('click', () => {
                document.getElementById('chatLanding').style.display = 'none';
                document.getElementById('connectionSection').style.display = '';
            });

            window.addEventListener('message', event => {
                const message = event.data;
                if (message.command === 'testResult') {
                    document.getElementById('result').textContent = message.success
                        ? 'Connection successful!'
                        : 'Connection failed: ' + (message.error || 'Unknown error');
                    if (message.models) {
                        updateModelDropdown(message.models);
                    }
                }
                if (message.command === 'saveResult') {
                    document.getElementById('result').textContent = message.success
                        ? 'API URL saved!'
                        : 'Failed to save: ' + (message.error || 'Unknown error');
                    if (message.urls) {
                        renderConnections(message.urls);
                    }
                    if (message.success) {
                        // Switch to chat landing page
                        document.getElementById('connectionSection').style.display = 'none';
                        document.getElementById('chatLanding').style.display = 'flex';
                    }
                }
                if (message.command === 'apiUrls') {
                    renderConnections(message.urls);
                }
                if (message.command === 'chatResponse') {
                    addChatMessage('bot', message.response);
                    chatHistoryArr.push({ role: 'assistant', content: message.response });
                    document.getElementById('chatStatus').textContent = '';
                }
            });

            // Request past connections on load
            vscode.postMessage({ command: 'getApiUrls' });

            // --- Chat Logic ---
            const chatHistory = document.getElementById('chatHistory');
            const chatInput = document.getElementById('chatInput');
            const sendBtn = document.getElementById('sendBtn');
            const chatHistoryArr = []; // Initialize chat history array

            function addChatMessage(sender, text) {
                const div = document.createElement('div');
                div.className = 'chat-message';
                if (sender === 'user') {
                    div.innerHTML = '<span class="chat-user">You:</span> ' + text;
                } else {
                    div.innerHTML = '<span class="chat-bot">LLM:</span> ' + text;
                }
                chatHistory.appendChild(div);
                chatHistory.scrollTop = chatHistory.scrollHeight;
            }

            sendBtn.onclick = () => {
                const msg = chatInput.value.trim();
                const model = document.getElementById('modelSelect').value;
                const llmUrl = document.getElementById('llmUrl').value;
                if (!msg) return;
                addChatMessage('user', msg);
                chatHistoryArr.push({ role: 'user', content: msg });
                document.getElementById('chatStatus').textContent = 'Waiting for the LLM to respond...';
                vscode.postMessage({ command: 'chat', message: msg, model, modelUrl: llmUrl, history: chatHistoryArr });
                chatInput.value = '';
            };

            chatInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') sendBtn.onclick();
            });
        </script>
    </body>
    </html>
    `;
}
