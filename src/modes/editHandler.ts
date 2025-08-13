import * as vscode from 'vscode';
import { InteractionHandler } from './baseHandler';
import { InteractionMode, EditSuggestion, ConversationContext } from '../types/interfaces';

export class EditHandler extends InteractionHandler {
    private suggestions: EditSuggestion[] = [];
    private decorationType: vscode.TextEditorDecorationType;

    constructor(context: vscode.ExtensionContext) {
        super(context);
        this.decorationType = vscode.window.createTextEditorDecorationType({
            backgroundColor: new vscode.ThemeColor('editor.wordHighlightBackground'),
            border: '1px dashed',
            borderColor: new vscode.ThemeColor('editor.wordHighlightBorder')
        });
    }

    async handle(mode: InteractionMode): Promise<void> {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('No active editor');
            return;
        }

        const context = this.getContext();
        
        // Get edit description from user
        const description = await vscode.window.showInputBox({
            prompt: 'Describe the changes you want to make',
            placeHolder: 'e.g., Convert this function to use async/await'
        });

        if (!description) return;

        try {
            // Get edit suggestions
            this.suggestions = await this.getEditSuggestions(description, context);

            // Show preview
            await this.showPreview();

            // Apply if user confirms
            const shouldApply = await vscode.window.showQuickPick(['Yes', 'No'], {
                placeHolder: 'Apply these changes?'
            });

            if (shouldApply === 'Yes') {
                await this.applyChanges();
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Error: ${error}`);
        } finally {
            this.cleanup();
        }
    }

    private getContext(): ConversationContext {
        const editor = vscode.window.activeTextEditor;
        const openFiles = vscode.workspace.textDocuments.map(doc => doc.fileName);
        const selectedCode = editor?.document.getText(editor.selection);
        
        return {
            openFiles,
            selectedCode,
            mode: InteractionMode.EDIT
        };
    }

    private async getEditSuggestions(description: string, context: ConversationContext): Promise<EditSuggestion[]> {
        // TODO: Implement LLM-based edit suggestion generation
        return [];
    }

    private async showPreview(): Promise<void> {
        if (!this.suggestions.length) {
            vscode.window.showInformationMessage('No changes suggested');
            return;
        }

        // Show preview in diff editor
        for (const suggestion of this.suggestions) {
            const uri = vscode.Uri.file(suggestion.file);
            const document = await vscode.workspace.openTextDocument(uri);
            
            const edit = new vscode.WorkspaceEdit();
            edit.replace(
                uri,
                new vscode.Range(
                    suggestion.range.start.line,
                    suggestion.range.start.character,
                    suggestion.range.end.line,
                    suggestion.range.end.character
                ),
                suggestion.newText
            );

            // Show diff
            const diffUri = uri.with({ scheme: 'git' });
            await vscode.commands.executeCommand('vscode.diff',
                diffUri,
                uri,
                `Local Copilot Edit Preview - ${suggestion.file}`
            );
        }
    }

    private async applyChanges(): Promise<void> {
        for (const suggestion of this.suggestions) {
            const uri = vscode.Uri.file(suggestion.file);
            const edit = new vscode.WorkspaceEdit();
            edit.replace(
                uri,
                new vscode.Range(
                    suggestion.range.start.line,
                    suggestion.range.start.character,
                    suggestion.range.end.line,
                    suggestion.range.end.character
                ),
                suggestion.newText
            );
            await vscode.workspace.applyEdit(edit);
        }
    }

    cleanup(): void {
        this.suggestions = [];
        if (vscode.window.activeTextEditor) {
            vscode.window.activeTextEditor.setDecorations(this.decorationType, []);
        }
    }
}
