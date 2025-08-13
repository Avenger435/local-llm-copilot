import * as vscode from 'vscode';
import { getWebviewContent } from './webviewContent';

// Ensure the webview content is properly imported
// If you have a separate file for webview content, ensure the path is correct
// import { getWebviewContent } from './webviewContent'; // Uncomment if using a different file

export class CopilotWebviewViewProvider implements vscode.WebviewViewProvider {
    constructor(private readonly context: vscode.ExtensionContext) {}

    resolveWebviewView(
        webviewView: vscode.WebviewView,
        context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken
    ) {
        webviewView.webview.options = {
            enableScripts: true
        };

        webviewView.webview.html = getWebviewContent();

        webviewView.webview.onDidReceiveMessage(async message => {
            if (message.command === 'testConnection') {
                let status = false;
                let models: string[] = [];
                try {
                    const res = await fetch(message.url, { method: 'GET' });
                    status = res.ok;
                    // If connection is successful, fetch models from /api/tags
                    if (status) {
                        const tagsRes = await fetch(message.url.replace(/\/+$/, '') + '/api/tags', { method: 'GET' });
                        if (tagsRes.ok) {
                            const tagsData = await tagsRes.json();
                            if (typeof tagsData === 'object' && tagsData !== null && 'models' in tagsData && Array.isArray((tagsData as any).models)) {
                                models = ((tagsData as any).models).map((m: any) => m.name);
                            }
                        }
                    }
                    webviewView.webview.postMessage({
                        command: 'testResult',
                        success: status,
                        models
                    });
                } catch (error) {
                    webviewView.webview.postMessage({
                        command: 'testResult',
                        success: false,
                        error: typeof error === 'object' && error !== null && 'message' in error ? (error as any).message : String(error),
                        models: []
                    });
                }
                // Update status for this URL
                let urls: any[] = this.context.globalState.get('llmApiUrls', []);
                let idx = urls.findIndex((item: any) => item.url === message.url);
                if (idx !== -1) {
                    urls[idx].status = status ? 'Success' : 'Failure';
                } else {
                    urls.push({ url: message.url, status: status ? 'Success' : 'Failure' });
                }
                await this.context.globalState.update('llmApiUrls', urls);
                webviewView.webview.postMessage({
                    command: 'apiUrls',
                    urls
                });
            }
            if (message.command === 'saveApiUrl') {
                let urls: any[] = this.context.globalState.get('llmApiUrls', []);
                let idx = urls.findIndex((item: any) => item.url === message.url);
                if (idx === -1) {
                    urls.push({ url: message.url, status: 'Unknown' });
                    await this.context.globalState.update('llmApiUrls', urls);
                }
                webviewView.webview.postMessage({
                    command: 'saveResult',
                    success: true,
                    urls
                });
            }
            if (message.command === 'getApiUrls') {
                const urls: any[] = this.context.globalState.get('llmApiUrls', []);
                webviewView.webview.postMessage({
                    command: 'apiUrls',
                    urls
                });
            }
            if (message.command === 'chat') {
                const llmUrl = (message.modelUrl || '').replace(/\/+$/, '');
                const endpoint = llmUrl + '/api/chat';
                const model = message.model || "llama3";
                const messages = message.history || [
                    { role: 'user', content: message.message }
                ];
                try {
                    const res = await fetch(endpoint, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            model,
                            messages
                        })
                    });
                    const raw = await res.text();
                    // Split by lines, parse each line, and collect assistant content
                    let reply = '';
                    raw.split('\n').forEach(line => {
                        line = line.trim();
                        if (!line) return;
                        try {
                            const obj = JSON.parse(line);
                            if (obj.message && obj.message.role === 'assistant' && obj.message.content) {
                                reply += obj.message.content;
                            }
                        } catch { /* ignore parse errors for non-JSON lines */ }
                    });
                    webviewView.webview.postMessage({
                        command: 'chatResponse',
                        response: reply || 'No response from LLM.'
                    });
                } catch (err: any) {
                    webviewView.webview.postMessage({
                        command: 'chatResponse',
                        response: 'Error: ' + (err.message || err.toString())
                    });
                }
            }
        });
    }
}
// This class provides a webview view for the Local Copilot extension
// It handles communication with the webview, including testing API connections,
// saving API URLs, and sending chat messages to the LLM API.   