import * as vscode from 'vscode';
import axios, { AxiosInstance, AxiosResponse, AxiosError } from 'axios';
import { Config } from './config';
import { CompletionRequest, CompletionResponse } from './types';
import { Logger, LogCategory } from './utils/logger';

export class LLMClient {
    private client: AxiosInstance;
    private logger: Logger;

    constructor(context: vscode.ExtensionContext) {
        this.logger = new Logger(context);
        const apiUrl = Config.getLLMEndpoint();
        this.logger.debug(LogCategory.LLM, `Initializing LLM client for ${apiUrl}`);
        
        this.client = axios.create({
            baseURL: apiUrl,
            timeout: 30000, // 30 seconds
            headers: {
                'Content-Type': 'application/json'
            }
        });

        // Add response interceptor for logging
        this.client.interceptors.response.use(
            response => {
                this.logger.debug(LogCategory.LLM, 'LLM response received', {
                    url: response.config.url,
                    status: response.status,
                    dataSize: JSON.stringify(response.data).length
                });
                return response;
            },
            error => {
                if (axios.isAxiosError(error)) {
                    this.logger.error(LogCategory.LLM, 'LLM request failed', {
                        url: error.config?.url,
                        status: error.response?.status,
                        error: error.message,
                        response: error.response?.data
                    });
                }
                throw error;
            }
        );
    }

    async getCompletion(request: CompletionRequest, signal?: AbortSignal): Promise<CompletionResponse | null> {
        this.logger.debug(LogCategory.LLM, 'getCompletion called', request);
        this.logger.debug(LogCategory.LLM, 'Requesting completion', {
            model: request.model,
            promptLength: request.prompt.length,
            maxTokens: request.maxTokens,
            prompt: request.prompt
        });

        try {
            this.logger.debug(LogCategory.LLM, 'Detecting API type and sending request');
            // Detect API type based on URL and format request accordingly
            const apiUrl = Config.getLLMEndpoint();
            this.logger.debug(LogCategory.LLM, `Using API endpoint: ${apiUrl}`);

            let response: CompletionResponse | null;
            if (apiUrl.includes('ollama') || apiUrl.includes(':11434')) {
                this.logger.debug(LogCategory.LLM, 'Using Ollama API');
                response = await this.getOllamaCompletion(request, signal);
            } else if (apiUrl.includes('lmstudio') || apiUrl.includes(':1234')) {
                this.logger.debug(LogCategory.LLM, 'Using LM Studio API');
                response = await this.getLMStudioCompletion(request, signal);
            } else {
                this.logger.debug(LogCategory.LLM, 'Using OpenAI-compatible API');
                response = await this.getOpenAICompatibleCompletion(request, signal);
            }

            if (!response) {
                this.logger.warn(LogCategory.LLM, 'LLM returned null response');
                return null;
            }
            this.logger.debug(LogCategory.LLM, 'LLM returned response', response);

            this.logger.debug(LogCategory.LLM, 'Completion received', {
                model: response.model,
                responseLength: response.text.length,
                text: response.text
            });
            return response;
        } catch (error) {
            this.logger.error(LogCategory.LLM, 'Error in getCompletion', error);
            if (axios.isAxiosError(error)) {
                this.logger.error(LogCategory.LLM, 'LLM request failed', {
                    error: error.message,
                    status: error.response?.status,
                    data: error.response?.data,
                    config: {
                        url: error.config?.url,
                        method: error.config?.method,
                        headers: error.config?.headers
                    }
                });
            } else {
                this.logger.error(LogCategory.LLM, 'Unexpected LLM error', error);
            }
            throw error; // Let the caller handle the error
        }
    }

    private async getOllamaCompletion(request: CompletionRequest, signal?: AbortSignal): Promise<CompletionResponse | null> {
        const apiUrl = Config.getApiUrl();
        
        const payload = {
            model: request.model,
            prompt: request.prompt,
            stream: false,
            options: {
                num_predict: request.maxTokens,
                temperature: request.temperature,
                stop: ['\n\n', '```', '</code>', '<|endoftext|>']
            }
        };

        const response: AxiosResponse = await this.client.post(`${apiUrl}/api/generate`, payload, {
            signal
        });

        if (response.data && response.data.response) {
            return {
                text: response.data.response,
                model: request.model
            };
        }

        return null;
    }

    private async getLMStudioCompletion(request: CompletionRequest, signal?: AbortSignal): Promise<CompletionResponse | null> {
        const apiUrl = Config.getApiUrl();
        
        const payload = {
            model: request.model,
            messages: [
                {
                    role: 'user',
                    content: request.prompt
                }
            ],
            max_tokens: request.maxTokens,
            temperature: request.temperature,
            stream: false,
            stop: ['\n\n', '```', '</code>', '<|endoftext|>']
        };

        const response: AxiosResponse = await this.client.post(`${apiUrl}/v1/chat/completions`, payload, {
            signal
        });

        if (response.data && response.data.choices && response.data.choices.length > 0) {
            return {
                text: response.data.choices[0].message.content,
                model: request.model
            };
        }

        return null;
    }

    private async getOpenAICompatibleCompletion(request: CompletionRequest, signal?: AbortSignal): Promise<CompletionResponse | null> {
        const apiUrl = Config.getApiUrl();
        
        const payload = {
            model: request.model,
            prompt: request.prompt,
            max_tokens: request.maxTokens,
            temperature: request.temperature,
            stream: false,
            stop: ['\n\n', '```', '</code>', '<|endoftext|>']
        };

        const response: AxiosResponse = await this.client.post(`${apiUrl}/v1/completions`, payload, {
            signal
        });

        if (response.data && response.data.choices && response.data.choices.length > 0) {
            return {
                text: response.data.choices[0].text,
                model: request.model
            };
        }

        return null;
    }
}
