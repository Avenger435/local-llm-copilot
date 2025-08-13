import * as vscode from 'vscode';
import { Config } from '../config';
import { Logger, LogCategory } from '../utils/logger';

export class ConnectionPanelProvider implements vscode.WebviewViewProvider {
    private _view?: vscode.WebviewView;
    private _logger: Logger;

    constructor(private readonly _extensionUri: vscode.Uri, private readonly _context: vscode.ExtensionContext) {
        this._logger = new Logger(_context);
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

        webviewView.webview.onDidReceiveMessage(async (data) => {
            switch (data.type) {
                case 'saveConnection':
                    try {
                        await Config.setLLMEndpoint(data.endpoint);
                        await Config.setLLMModel(data.model);
                        // Set the context to show chat view
                        await vscode.commands.executeCommand('setContext', 'localLLMConnected', true);
                        // Save successful connection
                        webviewView.webview.postMessage({ 
                            type: 'saveSuccess'
                        });
                        // Open the chat view
                        await vscode.commands.executeCommand('workbench.view.extension.local-llm-copilot');
                    } catch (error) {
                        const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
                        webviewView.webview.postMessage({ 
                            type: 'saveError', 
                            message: errorMessage 
                        });
                    }
                    break;
                case 'testConnection':
                    try {
                        const endpoint = data.endpoint.replace(/\/+$/, '');
                        webviewView.webview.postMessage({ type: 'setConnectionStatus', status: 'testing' });
                        
                        // Test basic connection
                        const response = await fetch(endpoint);
                        if (!response.ok) {
                            throw new Error('Failed to connect to LLM server');
                        }

                        // Fetch available models
                        const modelsResponse = await fetch(`${endpoint}/api/tags`);
                        if (!modelsResponse.ok) {
                            throw new Error('Failed to fetch models');
                        }

                        const modelsData = await modelsResponse.json() as any;
                        const models = Array.isArray(modelsData?.models) 
                            ? modelsData.models.map((m: any) => ({
                                id: m.name,
                                name: m.name,
                                size: m.size,
                                modified: m.modified
                            }))
                            : [];

                        webviewView.webview.postMessage({ 
                            type: 'connectionSuccess',
                            models: models
                        });

                        // Update configuration with successful connection
                        await Config.setLLMEndpoint(endpoint);
                        if (models.length > 0) {
                            await Config.setLLMModel(models[0].id);
                        }
                    } catch (error) {
                        const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
                        webviewView.webview.postMessage({ 
                            type: 'connectionError', 
                            message: errorMessage 
                        });
                    } finally {
                        webviewView.webview.postMessage({ type: 'setConnectionStatus', status: 'idle' });
                    }
                    break;
            }
        });
    }

    private _getHtmlForWebview() {
        return `<!DOCTYPE html>
        <html>
        <head>
            <style>
                body { 
                    padding: 15px;
                    font-family: var(--vscode-font-family);
                }
                .form-group { 
                    margin-bottom: 15px; 
                }
                label { 
                    display: block; 
                    margin-bottom: 5px;
                    color: var(--vscode-foreground);
                }
                input, select { 
                    width: 100%; 
                    padding: 8px;
                    background: var(--vscode-input-background);
                    color: var(--vscode-input-foreground);
                    border: 1px solid var(--vscode-input-border);
                    border-radius: 2px;
                }
                button { 
                    width: 100%; 
                    padding: 8px; 
                    margin-top: 10px; 
                    background: var(--vscode-button-background);
                    color: var(--vscode-button-foreground);
                    border: none;
                    border-radius: 2px;
                    cursor: pointer;
                }
                button:hover {
                    background: var(--vscode-button-hoverBackground);
                }
                button:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                }
                .error {
                    color: var(--vscode-errorForeground);
                    margin-top: 5px;
                    font-size: 12px;
                }
                .success {
                    color: var(--vscode-terminal-ansiGreen);
                    margin-top: 5px;
                    font-size: 12px;
                }
                .models-list {
                    margin-top: 15px;
                    display: none;
                }
                .model-item {
                    padding: 8px;
                    margin-bottom: 5px;
                    background: var(--vscode-input-background);
                    border: 1px solid var(--vscode-input-border);
                    border-radius: 2px;
                    cursor: pointer;
                }
                .model-item:hover {
                    background: var(--vscode-list-hoverBackground);
                }
                .model-item.selected {
                    background: var(--vscode-list-activeSelectionBackground);
                    color: var(--vscode-list-activeSelectionForeground);
                }
                .loading {
                    display: inline-block;
                    width: 16px;
                    height: 16px;
                    border: 2px solid var(--vscode-foreground);
                    border-radius: 50%;
                    border-top-color: transparent;
                    animation: spin 1s linear infinite;
                    margin-right: 8px;
                }
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            </style>
        </head>
        <body>
            <div class="form-group">
                <label>LLM Endpoint:</label>
                <input type="text" id="endpoint" value="${Config.getLLMEndpoint() || 'http://localhost:11434'}" />
            </div>
            <div id="status"></div>
            <button id="testBtn" onclick="testConnection()">Test Connection</button>
            <div class="models-list" id="modelsList">
                <label>Available Models:</label>
                <div id="modelsContainer"></div>
            </div>
            <button id="saveBtn" onclick="saveConnection()" disabled>Save & Continue</button>

            <script>
                const vscode = acquireVsCodeApi();
                let selectedModel = null;
                let modelsData = [];

                function updateStatus(message, type) {
                    const status = document.getElementById('status');
                    status.className = type;
                    status.textContent = message;
                }

                function setLoading(loading) {
                    const testBtn = document.getElementById('testBtn');
                    const saveBtn = document.getElementById('saveBtn');
                    testBtn.disabled = loading;
                    if (loading) {
                        testBtn.innerHTML = '<span class="loading"></span>Testing Connection...';
                    } else {
                        testBtn.textContent = 'Test Connection';
                    }
                }

                function selectModel(modelId) {
                    selectedModel = modelId;
                    document.querySelectorAll('.model-item').forEach(item => {
                        item.classList.toggle('selected', item.dataset.id === modelId);
                    });
                    document.getElementById('saveBtn').disabled = !selectedModel;
                }

                function updateModelsList(models) {
                    modelsData = models;
                    const container = document.getElementById('modelsContainer');
                    container.innerHTML = '';
                    models.forEach(model => {
                        const div = document.createElement('div');
                        div.className = 'model-item';
                        div.dataset.id = model.id;
                        div.onclick = () => selectModel(model.id);
                        div.innerHTML = \`
                            <strong>\${model.name}</strong>
                            \${model.size ? \`<br>Size: \${model.size}\` : ''}
                        \`;
                        container.appendChild(div);
                    });
                    document.getElementById('modelsList').style.display = 'block';
                    if (models.length > 0) {
                        selectModel(models[0].id);
                    }
                }

                function testConnection() {
                    const endpoint = document.getElementById('endpoint').value;
                    setLoading(true);
                    updateStatus('', '');
                    document.getElementById('modelsList').style.display = 'none';
                    document.getElementById('saveBtn').disabled = true;
                    vscode.postMessage({ 
                        type: 'testConnection',
                        endpoint: endpoint
                    });
                }

                function saveConnection() {
                    if (!selectedModel) return;
                    const saveBtn = document.getElementById('saveBtn');
                    saveBtn.disabled = true;
                    saveBtn.innerHTML = '<span class="loading"></span>Saving...';
                    updateStatus('', '');
                    vscode.postMessage({ 
                        type: 'saveConnection',
                        endpoint: document.getElementById('endpoint').value,
                        model: selectedModel
                    });
                }

                window.addEventListener('message', event => {
                    const message = event.data;
                    const saveBtn = document.getElementById('saveBtn');
                    
                    switch (message.type) {
                        case 'setConnectionStatus':
                            setLoading(message.status === 'testing');
                            break;
                        case 'connectionSuccess':
                            updateStatus('Connection successful!', 'success');
                            updateModelsList(message.models);
                            break;
                        case 'connectionError':
                            updateStatus(message.message, 'error');
                            document.getElementById('modelsList').style.display = 'none';
                            saveBtn.disabled = true;
                            break;
                        case 'saveSuccess':
                            updateStatus('Settings saved successfully!', 'success');
                            saveBtn.textContent = 'Save & Continue';
                            // Keep button disabled as we're transitioning to chat view
                            saveBtn.disabled = true;
                            break;
                        case 'saveError':
                            updateStatus(message.message, 'error');
                            saveBtn.textContent = 'Save & Continue';
                            saveBtn.disabled = false;
                            break;
                    }
                });
            </script>
        </body>
        </html>`;
    }
}
