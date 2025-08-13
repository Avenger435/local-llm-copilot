import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export enum LogLevel {
    DEBUG = 'DEBUG',
    INFO = 'INFO',
    WARN = 'WARN',
    ERROR = 'ERROR'
}

export enum LogCategory {
    CHAT = 'Chat',
    CONNECTION = 'Connection',
    INTERACTION = 'Interaction',
    LLM = 'LLM',
    CONTEXT = 'Context',
    COMMAND = 'Command'
}

interface LogEntry {
    timestamp: string;
    level: LogLevel;
    category: LogCategory;
    message: string;
    data?: any;
}

interface ChatLogEntry {
    timestamp: string;
    type: 'prompt' | 'response';
    mode: string;
    content: string;
    metadata?: {
        fileContext?: string;
        cursorPosition?: number;
        selectedText?: string;
    };
}

export class Logger {
    private logFilePath: string;
    private outputChannel: vscode.OutputChannel;
    private logLevel: LogLevel = LogLevel.INFO;

    constructor(context: vscode.ExtensionContext) {
        // Create logs directory in extension storage path
        const logsDir = path.join(context.globalStorageUri.fsPath, 'logs');
        if (!fs.existsSync(logsDir)) {
            fs.mkdirSync(logsDir, { recursive: true });
        }

        // Create a new log file for each day
        const today = new Date().toISOString().split('T')[0];
        this.logFilePath = path.join(logsDir, `chat_${today}.jsonl`);
        
        // Create output channel
        this.outputChannel = vscode.window.createOutputChannel('Local LLM Copilot');
    }

    public setLogLevel(level: LogLevel) {
        this.logLevel = level;
    }

    private shouldLog(level: LogLevel): boolean {
        const levels = {
            [LogLevel.DEBUG]: 0,
            [LogLevel.INFO]: 1,
            [LogLevel.WARN]: 2,
            [LogLevel.ERROR]: 3
        };
        return levels[level] >= levels[this.logLevel];
    }

    private async writeLog(entry: ChatLogEntry): Promise<void> {
        try {
            // Append the log entry as a JSON line
            const logLine = JSON.stringify(entry) + '\n';
            await fs.promises.appendFile(this.logFilePath, logLine, 'utf8');
        } catch (error) {
            console.error('Failed to write to log file:', error);
            this.error(LogCategory.CHAT, 'Failed to write to log file', error);
        }
    }

    public async logPrompt(mode: string, content: string, metadata?: ChatLogEntry['metadata']): Promise<void> {
        const entry: ChatLogEntry = {
            timestamp: new Date().toISOString(),
            type: 'prompt',
            mode,
            content,
            metadata
        };
        await this.writeLog(entry);
        this.debug(LogCategory.CHAT, 'Prompt sent', entry);
    }

    public async logResponse(mode: string, content: string, metadata?: ChatLogEntry['metadata']): Promise<void> {
        const entry: ChatLogEntry = {
            timestamp: new Date().toISOString(),
            type: 'response',
            mode,
            content,
            metadata
        };
        await this.writeLog(entry);
        this.debug(LogCategory.CHAT, 'Response received', entry);
    }

    private formatLogEntry(entry: LogEntry): string {
        const { timestamp, level, category, message, data } = entry;
        let logMessage = `[${timestamp}] ${level} [${category}] ${message}`;
        if (data) {
            logMessage += '\n' + JSON.stringify(data, null, 2);
        }
        return logMessage;
    }

    private log(level: LogLevel, category: LogCategory, message: string, data?: any) {
        if (!this.shouldLog(level)) {
            return;
        }

        const entry: LogEntry = {
            timestamp: new Date().toISOString(),
            level,
            category,
            message,
            data
        };

        const formattedMessage = this.formatLogEntry(entry);
        this.outputChannel.appendLine(formattedMessage);

        // Also log to console for development
        if (level === LogLevel.ERROR) {
            console.error(formattedMessage);
        } else if (level === LogLevel.WARN) {
            console.warn(formattedMessage);
        } else {
            console.log(formattedMessage);
        }
    }

    // Convenience methods
    public debug(category: LogCategory, message: string, data?: any) {
        this.log(LogLevel.DEBUG, category, message, data);
    }

    public info(category: LogCategory, message: string, data?: any) {
        this.log(LogLevel.INFO, category, message, data);
    }

    public warn(category: LogCategory, message: string, data?: any) {
        this.log(LogLevel.WARN, category, message, data);
    }

    public error(category: LogCategory, message: string, error?: any) {
        const errorData = error instanceof Error ? 
            { message: error.message, stack: error.stack } : 
            error;
        this.log(LogLevel.ERROR, category, message, errorData);
    }

    // Connection logging
    public logConnectionAttempt(endpoint: string) {
        this.info(LogCategory.CONNECTION, `Attempting connection to ${endpoint}`);
    }

    public logConnectionSuccess(endpoint: string) {
        this.info(LogCategory.CONNECTION, `Successfully connected to ${endpoint}`);
    }

    public logConnectionFailure(endpoint: string, error: any) {
        this.error(LogCategory.CONNECTION, `Failed to connect to ${endpoint}`, error);
    }

    // Context logging
    public logContextChange(what: string, data?: any) {
        this.debug(LogCategory.CONTEXT, `Context change: ${what}`, data);
    }

    // Command logging
    public logCommandStart(command: string, args?: any) {
        this.debug(LogCategory.COMMAND, `Executing command: ${command}`, args);
    }

    public logCommandEnd(command: string, result?: any) {
        this.debug(LogCategory.COMMAND, `Command completed: ${command}`, result);
    }

    // Output channel controls
    public show() {
        this.outputChannel.show();
    }

    public hide() {
        this.outputChannel.hide();
    }

    public clear() {
        this.outputChannel.clear();
    }

    public getLogFilePath(): string {
        return this.logFilePath;
    }
}
