import * as vscode from 'vscode';
import { CompletionProvider } from './completion-provider';
import { Config } from './config';
import { AskHandler } from './modes/askHandler';
import { AgentHandler } from './modes/agentHandler';
import { EditHandler } from './modes/editHandler';
import { InteractionMode } from './types/interfaces';
import { ConnectionPanelProvider } from './ui/connectionPanel';
import { ChatViewProvider } from './ui/chatView';
import { StatusBarManager } from './ui/statusBar';
import { Logger, LogCategory } from './utils/logger';

let completionProvider: CompletionProvider;
let completionDisposable: vscode.Disposable | undefined;
let askHandler: AskHandler;
let agentHandler: AgentHandler;
let editHandler: EditHandler;
let statusBarManager: StatusBarManager;
let connectionCheckInterval: NodeJS.Timeout | undefined;
let logger: Logger;

export function activate(context: vscode.ExtensionContext) {
    logger = new Logger(context);
    logger.info(LogCategory.COMMAND, 'Local LLM Copilot extension is now active');

    // Initialize handlers
    askHandler = new AskHandler(context);
    agentHandler = new AgentHandler(context);
    editHandler = new EditHandler(context);

    // Initialize completion provider
    completionProvider = new CompletionProvider(context);

    // Register completion provider if enabled
    updateCompletionProvider();

    // Register commands and initialize panels
    const enableCommand = vscode.commands.registerCommand('localLlmCopilot.enable', () => {
        Config.setEnabled(true);
        updateCompletionProvider();
        vscode.window.showInformationMessage('Local LLM Copilot enabled');
    });

    const disableCommand = vscode.commands.registerCommand('localLlmCopilot.disable', () => {
        Config.setEnabled(false);
        updateCompletionProvider();
        vscode.window.showInformationMessage('Local LLM Copilot disabled');
    });

    const testConnectionCommand = vscode.commands.registerCommand('localLlmCopilot.testConnection', async () => {
        logger.info(LogCategory.CONNECTION, 'Testing LLM connection');
        try {
            await completionProvider.testConnection();
            logger.info(LogCategory.CONNECTION, 'LLM connection successful');
            vscode.window.showInformationMessage('LLM connection successful!');
            vscode.commands.executeCommand('setContext', 'localLLMConnected', true);
            chatViewProvider?.updateConnectionStatus(true);
            vscode.commands.executeCommand('localLLMCopilot.openChatView');
        } catch (error) {
            logger.error(LogCategory.CONNECTION, 'LLM connection failed', error);
            vscode.window.showErrorMessage(`LLM connection failed: ${error}`);
            vscode.commands.executeCommand('setContext', 'localLLMConnected', false);
            chatViewProvider?.updateConnectionStatus(false);
        }
    });

    // Set up periodic connection checking
    const connectionCheckInterval = setInterval(async () => {
        const endpoint = Config.getLLMEndpoint();
        logger.debug(LogCategory.CONNECTION, `Performing periodic connection check to ${endpoint}`);
        try {
            await completionProvider.testConnection();
            logger.debug(LogCategory.CONNECTION, `Periodic connection check successful to ${endpoint}`);
            if (!chatViewProvider?.isConnected) {
                logger.info(LogCategory.CONNECTION, 'Connection restored');
            }
            chatViewProvider?.updateConnectionStatus(true);
        } catch (error) {
            const wasConnected = chatViewProvider?.isConnected;
            chatViewProvider?.updateConnectionStatus(false);
            logger.warn(LogCategory.CONNECTION, `Periodic connection check failed for ${endpoint}`, {
                error: error instanceof Error ? error.message : String(error),
                wasConnected,
                endpoint,
                model: Config.getLLMModel(),
                timestamp: new Date().toISOString()
            });
        }
    }, 30000); // Check every 30 seconds

    const openChatCommand = vscode.commands.registerCommand('localLLMCopilot.openChatView', () => {
        vscode.commands.executeCommand('workbench.view.extension.local-llm-copilot');
    });

    // Watch for configuration changes
    const configChangeListener = vscode.workspace.onDidChangeConfiguration(event => {
        if (event.affectsConfiguration('localLlmCopilot')) {
            logger.info(LogCategory.COMMAND, 'Configuration changed, updating completion provider');
            updateCompletionProvider();
        }
    });

    // Initialize interaction handlers
    askHandler = new AskHandler(context);
    agentHandler = new AgentHandler(context);
    editHandler = new EditHandler(context);

    // Register mode commands
    const askCommand = vscode.commands.registerCommand('localLlmCopilot.ask', () => {
        askHandler.handle(InteractionMode.ASK);
    });

    const agentCommand = vscode.commands.registerCommand('localLlmCopilot.agent', () => {
        agentHandler.handle(InteractionMode.AGENT);
    });

    const editCommand = vscode.commands.registerCommand('localLlmCopilot.edit', () => {
        editHandler.handle(InteractionMode.EDIT);
    });

    context.subscriptions.push(
        enableCommand,
        disableCommand,
        testConnectionCommand,
        openChatCommand,
        configChangeListener,
        askCommand,
        agentCommand,
        editCommand
    );

    // Show welcome message
    vscode.window.showInformationMessage(
        'Local LLM Copilot is ready! Make sure your local LLM server is running.',
        'Test Connection'
    ).then(selection => {
        if (selection === 'Test Connection') {
            vscode.commands.executeCommand('localLlmCopilot.testConnection');
        }
    });

    // Initialize status bar
    statusBarManager = new StatusBarManager(context);

    // Register connection panel provider
    const connectionPanelProvider = new ConnectionPanelProvider(context.extensionUri, context);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(
            'localLLMConnection',
            connectionPanelProvider
        )
    );

    // Register chat view provider
    const chatViewProvider = new ChatViewProvider(
        context.extensionUri,
        (mode: InteractionMode) => {
            switch (mode) {
                case InteractionMode.ASK:
                    askHandler.handle(mode);
                    break;
                case InteractionMode.AGENT:
                    agentHandler.handle(mode);
                    break;
                case InteractionMode.EDIT:
                    editHandler.handle(mode);
                    break;
            }
        },
        context
    );

    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(
            'localLLMChat',
            chatViewProvider
        )
    );

    // Update chat context when active editor changes
    vscode.window.onDidChangeActiveTextEditor(editor => {
        if (editor) {
            const document = editor.document;
            const content = document.getText(new vscode.Range(0, 0, 20, 0)); // Get first 20 lines
            chatViewProvider.updateContext(content);
        }
    });
}

function updateCompletionProvider() {
    logger.debug(LogCategory.COMMAND, 'Updating completion provider');
    // Dispose existing provider
    if (completionDisposable) {
        completionDisposable.dispose();
        completionDisposable = undefined;
        logger.debug(LogCategory.COMMAND, 'Disposed existing completion provider');
    }

    // Register new provider if enabled
    if (Config.isEnabled()) {
        logger.debug(LogCategory.COMMAND, 'Registering new completion provider');
        const supportedLanguages = [
            'typescript', 'javascript', 'python', 'java', 'cpp', 'c',
            'csharp', 'go', 'rust', 'php', 'ruby', 'swift', 'kotlin',
            'html', 'css', 'json', 'yaml', 'xml', 'sql', 'bash', 'powershell'
        ];

        completionDisposable = vscode.languages.registerInlineCompletionItemProvider(
            supportedLanguages.map(lang => ({ language: lang })),
            completionProvider
        );
    }
}

export function deactivate() {
    logger.info(LogCategory.COMMAND, 'Deactivating Local LLM Copilot extension');
    if (completionDisposable) {
        logger.debug(LogCategory.COMMAND, 'Disposing completion provider');
        completionDisposable.dispose();
    }
    if (connectionCheckInterval) {
        logger.debug(LogCategory.CONNECTION, 'Stopping periodic connection checks');
        clearInterval(connectionCheckInterval);
    }
    logger.info(LogCategory.COMMAND, 'Local LLM Copilot extension deactivated');
}