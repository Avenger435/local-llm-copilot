import * as vscode from 'vscode';
import { InteractionHandler } from './baseHandler';
import { InteractionMode, Message, ConversationContext } from '../types/interfaces';
import { LogCategory } from '../utils/logger';

export class AskHandler extends InteractionHandler {
    private messages: Message[] = [];

    async handle(mode: InteractionMode): Promise<void> {
        const context = this.getContext();
        const userInput = await vscode.window.showInputBox({
            prompt: 'Ask a question about your code',
            placeHolder: 'e.g., How do I implement X?'
        });

        if (!userInput) {
            return;
        }

        // Log the prompt request
        this.logger.debug(LogCategory.INTERACTION, 'New user question', {
            mode,
            content: userInput,
            context: {
                openFiles: context.openFiles,
                selectedCode: context.selectedCode,
                fileContent: context.fileContent
            }
        });

        // Add user message
        this.messages.push({
            role: 'user',
            content: userInput
        });

        // Get response
        try {
            const response = await this.getLLMResponse(userInput, context);
            
            // Log the response
            this.logger.debug(LogCategory.LLM, 'Received response', {
                mode,
                content: response,
                messageHistory: this.messages.length,
                status: 'success'
            });

            // Add assistant message
            this.messages.push({
                role: 'assistant',
                content: response
            });

            // Show response in output channel
            this.showResponse(response);
        } catch (error) {
            // Log the error
            this.logger.error(LogCategory.LLM, `Error in ${mode} mode`, error);

            vscode.window.showErrorMessage(`Error: ${error}`);
        }
    }

    private getContext(): ConversationContext {
        const editor = vscode.window.activeTextEditor;
        const openFiles = vscode.workspace.textDocuments.map(doc => doc.fileName);
        const selectedCode = editor?.document.getText(editor.selection);
        
        // Get the content of the active file
        let fileContent: string | undefined;
        if (editor) {
            const visibleRanges = editor.visibleRanges;
            if (visibleRanges.length > 0) {
                fileContent = editor.document.getText(visibleRanges[0]);
            }
        }
        
        return {
            openFiles,
            selectedCode,
            fileContent,
            mode: InteractionMode.ASK,
            cursorPosition: editor?.selection.active,
            fileName: editor?.document.fileName,
            language: editor?.document.languageId
        };
    }

    private async getLLMResponse(question: string, context: ConversationContext): Promise<string> {
        // TODO: Implement LLM call with proper context
        return 'LLM response placeholder';
    }

    private showResponse(response: string): void {
        const channel = vscode.window.createOutputChannel('Local Copilot Ask');
        channel.appendLine(response);
        channel.show();
    }

    cleanup(): void {
        this.messages = [];
    }
}
