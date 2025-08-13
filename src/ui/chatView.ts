import * as vscode from 'vscode';
import { InteractionMode } from '../types/interfaces';

import { Logger } from '../utils/logger';

export class ChatViewProvider implements vscode.WebviewViewProvider {
    private _view?: vscode.WebviewView;
    private _isConnected: boolean = false;
    private _currentContext?: string;
    private _logger: Logger;

    public get isConnected(): boolean {
        return this._isConnected;
    }

    constructor(
        private readonly _extensionUri: vscode.Uri,
        private readonly onModeSelect: (mode: InteractionMode) => void,
        context: vscode.ExtensionContext
    ) {
        this._logger = new Logger(context);
    }

    public updateConnectionStatus(isConnected: boolean) {
        this._isConnected = isConnected;
        if (this._view) {
            this._view.webview.postMessage({ 
                type: 'connectionStatus', 
                isConnected 
            });
        }
    }

    public resolveWebviewView(
        webviewView: vscode.WebviewView,
        _context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken,
    ) {
        this._view = webviewView;
        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri]
        };

        webviewView.webview.html = this._getHtmlForWebview();

        webviewView.webview.onDidReceiveMessage(data => {
            switch (data.type) {
                case 'modeSelected':
                    this.onModeSelect(data.mode as InteractionMode);
                    break;
                case 'sendMessage':
                    this.handleMessage(data.message, data.mode as InteractionMode);
                    break;
            }
        });
    }

    public updateContext(context: string) {
        this._currentContext = context;
        if (this._view) {
            this._view.webview.postMessage({ 
                type: 'updateContext', 
                context 
            });
        }
    }

    private async handleMessage(message: string, mode: InteractionMode) {
        if (!this._view) {
            return;
        }

        try {
            // Log the user's prompt
            await this._logger.logPrompt(mode, message, {
                fileContext: this._currentContext
            });

            // Call the appropriate handler based on mode
            this.onModeSelect(mode);

            const response = `Processing your request in ${mode} mode: ${message}`;

            // Log the system's response
            await this._logger.logResponse(mode, response, {
                fileContext: this._currentContext
            });

            // Send response to webview
            this._view.webview.postMessage({
                type: 'response',
                content: response
            });
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
            
            // Log the error response
            await this._logger.logResponse(mode, `Error: ${errorMessage}`, {
                fileContext: this._currentContext
            });

            this._view.webview.postMessage({
                type: 'response',
                content: `Error: ${errorMessage}`
            });
        }
    }

    private _getHtmlForWebview() {
        return `<!DOCTYPE html>
        <html>
        <head>
            <style>
                body { 
                    margin: 0;
                    padding: 0;
                    height: 100vh;
                    font-family: var(--vscode-font-family);
                    display: flex;
                    flex-direction: column;
                    overflow: hidden;
                }
                .context {
                    padding: 10px;
                    background: var(--vscode-editor-background);
                    border-bottom: 1px solid var(--vscode-panel-border);
                    max-height: 30vh;
                    overflow: auto;
                }
                .context-title {
                    font-size: 12px;
                    color: var(--vscode-descriptionForeground);
                    margin-bottom: 5px;
                }
                .context-content {
                    font-family: var(--vscode-editor-font-family);
                    font-size: var(--vscode-editor-font-size);
                    white-space: pre-wrap;
                    overflow-x: auto;
                }
                .chat-container {
                    flex: 1;
                    overflow-y: auto;
                    padding: 10px;
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                .chat-message {
                    margin-bottom: 8px;
                    padding: 8px;
                    border-radius: 4px;
                    max-width: 85%;
                }
                .user-message {
                    background: var(--vscode-button-background);
                    color: var(--vscode-button-foreground);
                    align-self: flex-end;
                }
                .assistant-message {
                    background: var(--vscode-editor-background);
                    border: 1px solid var(--vscode-panel-border);
                    align-self: flex-start;
                }
                .input-container {
                    padding: 10px;
                    background: var(--vscode-editor-background);
                    border-top: 1px solid var(--vscode-panel-border);
                    display: flex;
                    gap: 8px;
                    align-items: center;
                    position: relative;
                }
                .connection-status {
                    position: absolute;
                    top: -30px;
                    left: 0;
                    right: 0;
                    padding: 6px 10px;
                    background: var(--vscode-inputValidation-errorBackground);
                    color: var(--vscode-inputValidation-errorForeground);
                    font-size: 12px;
                    display: none;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    border: 1px solid var(--vscode-inputValidation-errorBorder);
                }
                .connection-status.show {
                    display: flex;
                }
                .connection-status .codicon {
                    font-family: codicon;
                    font-size: 14px;
                }
                .chat-input {
                    flex: 1;
                    padding: 8px;
                    background: var(--vscode-input-background);
                    color: var(--vscode-input-foreground);
                    border: 1px solid var(--vscode-input-border);
                    border-radius: 4px;
                    min-height: 20px;
                    resize: none;
                }
                .chat-input:disabled,
                .mode-select:disabled,
                .send-button:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                }
                .mode-select {
                    padding: 6px 8px;
                    background: var(--vscode-dropdown-background);
                    color: var(--vscode-dropdown-foreground);
                    border: 1px solid var(--vscode-dropdown-border);
                    border-radius: 2px;
                    cursor: pointer;
                }
                .mode-select:focus {
                    outline: 1px solid var(--vscode-focusBorder);
                }
                .send-button {
                    padding: 8px 12px;
                    background: var(--vscode-button-background);
                    color: var(--vscode-button-foreground);
                    border: none;
                    border-radius: 2px;
                    cursor: pointer;
                    white-space: nowrap;
                }
                .send-button:hover {
                    background: var(--vscode-button-hoverBackground);
                }
                /* Scrollbar styling */
                ::-webkit-scrollbar {
                    width: 10px;
                }
                ::-webkit-scrollbar-thumb {
                    background: var(--vscode-scrollbarSlider-background);
                    border-radius: 5px;
                }
                ::-webkit-scrollbar-thumb:hover {
                    background: var(--vscode-scrollbarSlider-hoverBackground);
                }
            </style>
        </head>
        <body>
            <div class="context">
                <div class="context-title">Current File Context</div>
                <div class="context-content" id="context">No file open</div>
            </div>
            <div class="chat-container" id="chatContainer">
                <!-- Chat messages will be inserted here -->
            </div>
            <div class="input-container">
                <div class="connection-status" id="connectionStatus">
                    <span class="codicon">⚠️</span>
                    Connection lost. Please check your LLM server and reconnect.
                </div>
                <select class="mode-select" id="modeSelect" onchange="selectMode(this.value)">
                    <option value="ASK">Ask</option>
                    <option value="AGENT">Agent</option>
                    <option value="EDIT">Edit</option>
                </select>
                <textarea class="chat-input" id="chatInput" 
                    placeholder="Type your message..." 
                    rows="1" 
                    onkeydown="handleKeyDown(event)"></textarea>
                <button class="send-button" id="sendButton" onclick="sendMessage()">Send</button>
            </div>
            <script>
                const vscode = acquireVsCodeApi();
                const chatInput = document.getElementById('chatInput');
                const chatContainer = document.getElementById('chatContainer');
                const modeSelect = document.getElementById('modeSelect');
                const sendButton = document.getElementById('sendButton');
                const connectionStatus = document.getElementById('connectionStatus');
                let currentMode = 'ASK';
                let isConnected = true;
                
                // Initialize state
                const state = vscode.getState() || { messages: [] };

                function selectMode(mode) {
                    currentMode = mode;
                    vscode.postMessage({ type: 'modeSelected', mode });
                }

                function addMessage(content, isUser = true) {
                    const messageDiv = document.createElement('div');
                    messageDiv.className = \`chat-message \${isUser ? 'user-message' : 'assistant-message'}\`;
                    messageDiv.textContent = content;
                    chatContainer.appendChild(messageDiv);
                    chatContainer.scrollTop = chatContainer.scrollHeight;
                    
                    // Update state
                    state.messages.push({ content, isUser });
                    vscode.setState(state);
                }

                function sendMessage() {
                    const content = chatInput.value.trim();
                    if (!content) return;
                    
                    addMessage(content, true);
                    chatInput.value = '';
                    adjustTextareaHeight();

                    // Send to extension
                    vscode.postMessage({ 
                        type: 'sendMessage',
                        message: content,
                        mode: currentMode
                    });
                }

                function handleKeyDown(event) {
                    if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        sendMessage();
                    }
                    adjustTextareaHeight();
                }

                function adjustTextareaHeight() {
                    chatInput.style.height = 'auto';
                    chatInput.style.height = Math.min(chatInput.scrollHeight, 100) + 'px';
                }

                // Restore chat history
                if (state.messages) {
                    state.messages.forEach(msg => addMessage(msg.content, msg.isUser));
                }

                function updateConnectionState(connected) {
                    isConnected = connected;
                    connectionStatus.classList.toggle('show', !connected);
                    chatInput.disabled = !connected;
                    modeSelect.disabled = !connected;
                    sendButton.disabled = !connected;

                    if (!connected) {
                        addMessage('Connection to LLM server was lost. Messages cannot be sent until connection is restored.', false);
                    }
                }

                window.addEventListener('message', event => {
                    const message = event.data;
                    switch (message.type) {
                        case 'updateContext':
                            document.getElementById('context').textContent = message.context;
                            break;
                        case 'response':
                            addMessage(message.content, false);
                            break;
                        case 'connectionStatus':
                            updateConnectionState(message.isConnected);
                            break;
                    }
                });
            </script>
        </body>
        </html>`;
    }
}
