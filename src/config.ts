import * as vscode from 'vscode';

export class Config {
    private static readonly CONFIG_SECTION = 'localLlmCopilot';
    private static apiUrl: string = 'http://localhost:11434'; // Default Ollama URL

    static isEnabled(): boolean {
        return vscode.workspace.getConfiguration(this.CONFIG_SECTION).get('enabled', true);
    }

    static setEnabled(enabled: boolean): void {
        vscode.workspace.getConfiguration(this.CONFIG_SECTION).update('enabled', enabled, vscode.ConfigurationTarget.Global);
    }

    static getLLMEndpoint(): string {
        return vscode.workspace.getConfiguration(this.CONFIG_SECTION).get('llmEndpoint', 'http://localhost:11434');
    }

    static setLLMEndpoint(endpoint: string): void {
        vscode.workspace.getConfiguration(this.CONFIG_SECTION).update('llmEndpoint', endpoint, vscode.ConfigurationTarget.Global);
    }

    static getLLMModel(): string {
        return vscode.workspace.getConfiguration(this.CONFIG_SECTION).get('llmModel', 'codellama:7b');
    }

    static setLLMModel(model: string): void {
        vscode.workspace.getConfiguration(this.CONFIG_SECTION).update('llmModel', model, vscode.ConfigurationTarget.Global);
    }

    static getMaxTokens(): number {
        return vscode.workspace.getConfiguration(this.CONFIG_SECTION).get('maxTokens', 100);
    }

    static getTemperature(): number {
        return vscode.workspace.getConfiguration(this.CONFIG_SECTION).get('temperature', 0.2);
    }

    static getContextLines(): number {
        return vscode.workspace.getConfiguration(this.CONFIG_SECTION).get('contextLines', 50);
    }

    static getDebounceMs(): number {
        return vscode.workspace.getConfiguration(this.CONFIG_SECTION).get('debounceMs', 300);
    }

    static getStreamingEnabled(): boolean {
        return vscode.workspace.getConfiguration(this.CONFIG_SECTION).get('streaming', true);
    }

    static getTerminalContextEnabled(): boolean {
        return vscode.workspace.getConfiguration(this.CONFIG_SECTION).get('includeTerminalContext', false);
    }

    static getBatchSize(): number {
        return vscode.workspace.getConfiguration(this.CONFIG_SECTION).get('batchSize', 64);
    }


    static getApiUrl(): string {
        return this.apiUrl;
    }

    static setApiUrl(url: string): void {
        this.apiUrl = url;
    }

}

