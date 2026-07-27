import React, { useEffect, useRef, useState } from 'react'
import { Bot, Send, X, Minimize2, Loader2 } from 'lucide-react'
import { aiApi, type ChatMessage } from '@/api/ai'
import { useAuthStore } from '@/store/authStore'
import { getApiErrorMessage } from '@/lib/utils'

const INITIAL_MESSAGE: ChatMessage = {
  role: 'assistant',
  content: 'Xin chào! Tôi là trợ lý AI của phòng HR. Bạn có thể hỏi tôi về:\n• Tài khoản đang chờ duyệt\n• Kiến nghị / khiếu nại mới\n• Thống kê nhân viên theo phòng ban',
}

const AiChatWidget: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const role = user?.roleName || user?.role?.roleName
  if (role !== 'ADMIN' && role !== 'HR') return null

  const scrollToBottom = () => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })

  useEffect(() => {
    if (open) scrollToBottom()
  }, [messages, open])

  const sendMessage = async () => {
    const text = input.trim()
    if (!text || loading) return

    const userMsg: ChatMessage = { role: 'user', content: text }
    const history = messages.filter((m) => m !== INITIAL_MESSAGE)
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await aiApi.chat(text, history)
      const reply = (res.data as any)?.data?.reply ?? (res.data as any)?.reply ?? 'Không có phản hồi.'
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }])
    } catch (e) {
      setMessages((prev) => [...prev, { role: 'assistant', content: `Lỗi: ${getApiErrorMessage(e)}` }])
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 h-14 w-14 rounded-full bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] shadow-lg hover:opacity-90 transition-opacity flex items-center justify-center"
          title="Trợ lý AI HR" aria-label="Trợ lý AI HR"
        >
          <Bot className="h-6 w-6" />
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col w-80 sm:w-96 h-[520px] rounded-2xl shadow-2xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              <div>
                <p className="text-sm font-semibold">Trợ lý AI HR</p>
                <p className="text-xs opacity-70">UMC Electronics</p>
              </div>
            </div>
            <div className="flex gap-1">
              <button onClick={() => setOpen(false)} className="p-1.5 rounded hover:bg-white/20 transition-colors" title="Thu nhỏ" aria-label="Thu nhỏ">
                <Minimize2 className="h-4 w-4" />
              </button>
              <button onClick={() => { setOpen(false); setMessages([INITIAL_MESSAGE]) }} className="p-1.5 rounded hover:bg-white/20 transition-colors" title="Đóng" aria-label="Đóng">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && (
                  <div className="h-7 w-7 rounded-full bg-[hsl(var(--primary)/0.15)] flex items-center justify-center shrink-0 mr-2 mt-0.5">
                    <Bot className="h-4 w-4 text-[hsl(var(--primary))]" />
                  </div>
                )}
                <div
                  className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] rounded-br-sm'
                      : 'bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))] rounded-bl-sm'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="h-7 w-7 rounded-full bg-[hsl(var(--primary)/0.15)] flex items-center justify-center shrink-0 mr-2">
                  <Bot className="h-4 w-4 text-[hsl(var(--primary))]" />
                </div>
                <div className="bg-[hsl(var(--secondary))] rounded-2xl rounded-bl-sm px-3 py-2">
                  <Loader2 className="h-4 w-4 animate-spin text-[hsl(var(--muted-foreground))]" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="px-3 py-3 border-t border-[hsl(var(--border))] flex gap-2">
            <textarea
              rows={1}
              className="flex-1 resize-none rounded-xl border border-[hsl(var(--input))] bg-[hsl(var(--secondary))] px-3 py-2 text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))] max-h-24 overflow-y-auto"
              placeholder="Nhập câu hỏi... (Enter để gửi)"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              disabled={loading}
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || loading}
              className="h-9 w-9 shrink-0 rounded-xl bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-opacity self-end"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  )
}

export default AiChatWidget
