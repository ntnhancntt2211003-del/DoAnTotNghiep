import { apiClient } from './client'

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ApiResponse<T> {
  statusCode: number
  message: string
  data: T
}

export const chatbotApi = {
  // BE bọc response qua TransformInterceptor: { statusCode, message, data: { reply } }
  chat: (message: string, history: ChatMessage[]) =>
    apiClient.post<ApiResponse<{ reply: string }>>('/chatbot/chat', { message, history }),
}
