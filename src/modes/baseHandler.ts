import { InteractionMode, ResponseConfig } from '../types/interfaces';
import * as vscode from 'vscode';
import { Logger, LogCategory } from '../utils/logger';

export abstract class InteractionHandler {
    protected context: vscode.ExtensionContext;
    protected responseConfig: ResponseConfig;
    protected logger: Logger;

    constructor(context: vscode.ExtensionContext) {
        this.context = context;
        this.responseConfig = {
            streaming: true,
            batchSize: 64
        };
        this.logger = new Logger(context);
    }

    abstract handle(mode: InteractionMode): Promise<void>;
    abstract cleanup(): void;
}

export class ResponseCache {
    private static cache = new Map<string, string>();
    private static readonly MAX_ENTRIES = 100;

    static add(key: string, value: string): void {
        if (this.cache.size >= this.MAX_ENTRIES) {
            const firstKey = this.cache.keys().next().value;
            if (firstKey) {
                this.cache.delete(firstKey);
            }
        }
        this.cache.set(key, value);
    }
}
