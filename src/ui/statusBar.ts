import * as vscode from 'vscode';

export class StatusBarManager {
    private statusBarItem: vscode.StatusBarItem;

    constructor(context: vscode.ExtensionContext) {
        this.statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
        this.statusBarItem.text = '$(rocket) Local LLM';
        this.statusBarItem.tooltip = 'Click to show Local LLM Copilot actions';
        this.statusBarItem.command = 'local-llm-copilot.showActions';
        this.statusBarItem.show();

        // Register the quick pick command
        const disposable = vscode.commands.registerCommand('local-llm-copilot.showActions', () => {
            this.showActionQuickPick();
        });

        context.subscriptions.push(this.statusBarItem, disposable);
    }

    private async showActionQuickPick() {
        const actions = [
            { label: '$(comment-discussion) Ask Question', description: 'Ask a question about your code', command: 'localLlmCopilot.ask' },
            { label: '$(gear) Run Agent', description: 'Execute multi-step operations', command: 'localLlmCopilot.agent' },
            { label: '$(edit) Edit Code', description: 'Get code suggestions and edits', command: 'localLlmCopilot.edit' },
            { label: '$(plug) Test Connection', description: 'Test LLM server connection', command: 'localLlmCopilot.testConnection' }
        ];

        const selected = await vscode.window.showQuickPick(actions, {
            placeHolder: 'Select an action'
        });

        if (selected) {
            vscode.commands.executeCommand(selected.command);
        }
    }
}
