import * as vscode from 'vscode';

export interface ResponseConfig {
    streaming: boolean;
    batchSize: number;
}

export enum InteractionMode {
    ASK = 'ask',
    AGENT = 'agent',
    EDIT = 'edit'
}

export interface Message {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

export interface ConversationContext {
    openFiles?: string[];
    selectedCode?: string;
    terminalOutput?: string;
    fileContent?: string;
    cursorPosition?: vscode.Position;
    fileName?: string;
    language?: string;
    mode: InteractionMode;
}

export interface AgentAction {
    type: 'edit' | 'execute' | 'info';
    description: string;
    data?: any;
}

export interface EditSuggestion {
    file: string;
    range: {
        start: { line: number; character: number };
        end: { line: number; character: number };
    };
    newText: string;
    preview?: string;
}
