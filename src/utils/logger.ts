
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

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
    private logToConsole: boolean = true;

    constructor(context: vscode.ExtensionContext) {
        // Load .env if present
        const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (workspaceFolder) {
            dotenv.config({ path: path.join(workspaceFolder, '.env') });
        }

        // Get log level from env or VS Code config
        const envLevel = process.env.LOG_LEVEL as LogLevel | undefined;
        const configLevel = vscode.workspace.getConfiguration('local-llm-copilot').get<string>('logLevel');
        this.logLevel = (envLevel as LogLevel) || (configLevel as LogLevel) || LogLevel.INFO;

        // Get log file path from env or default to workspace logs
        let logFilePath = process.env.LOG_FILE_PATH;
        if (!logFilePath && workspaceFolder) {
            const logsDir = path.join(workspaceFolder, 'logs');
            if (!fs.existsSync(logsDir)) {
                fs.mkdirSync(logsDir, { recursive: true });
            }
            const today = new Date().toISOString().split('T')[0];
            logFilePath = path.join(logsDir, `copilot_${today}.log`);
        }
        this.logFilePath = logFilePath || 'copilot.log';

        // Log to console?
        if (typeof process.env.LOG_TO_CONSOLE === 'string') {
            this.logToConsole = process.env.LOG_TO_CONSOLE === 'true';
        } else {
            this.logToConsole = true;
        }

        // Ensure log file exists
        try {
            const logDir = path.dirname(this.logFilePath);
            if (!fs.existsSync(logDir)) {
                fs.mkdirSync(logDir, { recursive: true });
            }
            if (!fs.existsSync(this.logFilePath)) {
                fs.writeFileSync(this.logFilePath, '');
            }
        } catch (err) {
            if (this.logToConsole) {
                // eslint-disable-next-line no-console
                console.warn('Logger: Could not create log file or directory:', err);
            }
        }

        // Output channel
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
            if (this.logToConsole) {
                // eslint-disable-next-line no-console
                console.error('Failed to write to log file:', error);
            }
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
        if (this.logToConsole) {
            if (level === LogLevel.ERROR) {
                // eslint-disable-next-line no-console
                console.error(formattedMessage);
            } else if (level === LogLevel.WARN) {
                // eslint-disable-next-line no-console
                console.warn(formattedMessage);
            } else {
                // eslint-disable-next-line no-console
                console.log(formattedMessage);
            }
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
