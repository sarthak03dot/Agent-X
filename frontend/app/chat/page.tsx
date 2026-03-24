'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Usage {
  chat_count: number;
  voice_count: number;
  chat_limit: number;
  voice_limit: number;
  remaining_chat: number;
  remaining_voice: number;
  is_authenticated: boolean;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatHistoryItem {
  id: string;
  title: string;
  messages: ChatMessage[];
  timestamp: string;
}

const extractCodeBlocks = (text: string) => {
  const regex = /```(\w+)?\n([\s\S]*?)```/g;
  const blocks = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    blocks.push({
      language: match[1] || 'plaintext',
      code: match[2].trim()
    });
  }
  return blocks;
};

export default function ChatPage() {
  const [message, setMessage] = useState('');
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [history, setHistory] = useState<ChatHistoryItem[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [canvasCode, setCanvasCode] = useState<{language: string, code: string} | null>(null);
  const [isCanvasOpen, setIsCanvasOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const chatRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);
  const synthesisRef = useRef<SpeechSynthesis | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchUsage();
    fetchHistory();
    initSpeech();
    return () => {
      if (synthesisRef.current) {
        synthesisRef.current.cancel();
      }
    };
  }, []);

  const initSpeech = () => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.lang = 'en-US';

        recognitionRef.current.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setMessage(transcript);
          setIsRecording(false);
          // Auto-send voice message
          handleVoiceMessage(transcript);
        };

        recognitionRef.current.onerror = (event: any) => {
          console.error('Speech recognition error', event.error);
          setIsRecording(false);
        };

        recognitionRef.current.onend = () => {
          setIsRecording(false);
        };
      }
      synthesisRef.current = window.speechSynthesis;
    }
  };

  const startRecording = () => {
    if (recognitionRef.current) {
      if (isSpeaking) stopSpeaking();
      setIsRecording(true);
      recognitionRef.current.start();
    } else {
      alert('Speech recognition is not supported in this browser.');
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
    }
  };

  const speak = (text: string) => {
    if (synthesisRef.current) {
      synthesisRef.current.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      synthesisRef.current.speak(utterance);
    }
  };

  const stopSpeaking = () => {
    if (synthesisRef.current) {
      synthesisRef.current.cancel();
      setIsSpeaking(false);
    }
  };

  useEffect(() => {
    chatRef.current?.scrollTo({
      top: chatRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [chat]);

  const fetchUsage = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/usage', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setUsage(data);
      }
    } catch (err) {
      console.error('Failed to fetch usage', err);
    }
  };

  const fetchHistory = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch('http://localhost:8000/history', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.error('Failed to fetch history', err);
    }
  };

  const saveToHistory = async (messages: ChatMessage[]) => {
    try {
      const token = localStorage.getItem('token');
      if (!token || messages.length < 2) return;
      
      const title = messages[0].content.substring(0, 30) + (messages[0].content.length > 30 ? '...' : '');
      const res = await fetch('http://localhost:8000/history', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ title, messages }),
      });
      if (res.ok) fetchHistory();
    } catch (err) {
      console.error('Failed to save history', err);
    }
  };

  const sendMessage = async () => {
    if (!message.trim() || isLoading) return;
    await handleSendMessage(message);
  };

  const handleVoiceMessage = async (voiceText: string) => {
    if (!voiceText.trim() || isLoading) return;
    await handleSendMessage(voiceText, true);
  };

  const handleSendMessage = async (text: string, isVoice: boolean = false) => {
    const userMessage: ChatMessage = { role: 'user', content: text };
    const newChat = [...chat, userMessage];
    
    setChat(newChat);
    setMessage('');
    setIsLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const token = localStorage.getItem('token');
      const endpoint = isVoice ? 'http://localhost:8000/voice-chat' : 'http://localhost:8000/chat-stream';
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message: text }),
        signal: controller.signal,
      });

      if (!response.ok) {
        if (response.status === 403) {
          const errorData = await response.json();
          throw new Error(errorData.detail || 'Daily limit reached');
        }
        if (response.status === 401 && isVoice) {
          throw new Error('Voice chat requires login');
        }
        throw new Error('Failed to get response');
      }

      const assistantMessage: ChatMessage = { role: 'assistant', content: '' };

      if (isVoice) {
        const data = await response.json();
        assistantMessage.content = data.response;
        setChat(prev => [...prev, assistantMessage]);
        speak(data.response);
      } else {
        const reader = response.body?.getReader();
        if (!reader) throw new Error('No reader available');

        setChat(prev => [...prev, assistantMessage]);

        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          assistantMessage.content += chunk;
          
          setChat(prev => {
            const updatedChat = [...prev];
            updatedChat[updatedChat.length - 1] = { ...assistantMessage };
            return updatedChat;
          });
        }
      }

      saveToHistory([...newChat, assistantMessage]);
      fetchUsage();
    } catch (err: any) {
      if (err.name === 'AbortError') {
        console.log('Request aborted');
      } else {
        console.error('Failed to send message', err);
        setChat(prev => [...prev, { 
          role: 'assistant', 
          content: err.message === 'Daily chat limit reached' || err.message === 'Daily voice limit reached'
            ? "You've reached your daily limit. Please sign in or wait until tomorrow." 
            : err.message === 'Voice chat requires login'
            ? "Voice chat is a premium feature. Please sign in to use it."
            : 'Sorry, I encountered an error. Please try again.' 
        }]);
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const loadHistoryItem = (item: ChatHistoryItem) => {
    setChat(item.messages);
    if (window.innerWidth < 1024) setIsHistoryOpen(false);
  };

  const startNewChat = () => {
    if (chat.length > 0) saveToHistory(chat);
    setChat([]);
    setIsCanvasOpen(false);
  };

  const stopResponse = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsLoading(false);
      saveToHistory(chat);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 3000);
  };

  const renderMessageContent = (content: string, msgIndex: number) => {
    const parts = content.split(/(```[\s\S]*?```)/g);
    return parts.map((part, i) => {
      if (part.startsWith('```')) {
        const match = part.match(/```(\w+)?\n([\s\S]*?)```/);
        const lang = match?.[1] || 'code';
        const code = match?.[2] || '';
        const blockId = `code-${msgIndex}-${i}`;
        return (
          <div key={i} className="my-4 rounded-xl overflow-hidden glass border border-white/10 group">
            <div className="flex justify-between items-center px-4 py-2 bg-white/5 border-b border-white/10">
              <span className="text-xs font-mono text-gray-400 capitalize">{lang}</span>
              <button 
                onClick={() => copyToClipboard(code, blockId)}
                className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 min-w-[65px] justify-end"
              >
                {copiedId === blockId ? (
                  <span className="text-green-400 flex items-center gap-1 font-bold animate-pulse">Copied</span>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 text-sm overflow-x-auto font-mono text-blue-100">
              <code>{code}</code>
            </pre>
          </div>
        );
      }
      return <p key={i} className="whitespace-pre-wrap mb-2 text-[15px] leading-relaxed" dangerouslySetInnerHTML={{ 
        __html: part.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') 
      }} />;
    });
  };

  return (
    <div className="flex h-[calc(100vh-80px)] overflow-hidden bg-[#020202] text-gray-200">
      {/* Background Orbs */}
      <div className="fixed inset-0 pointer-events-none -z-10">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px]" />
      </div>

      {/* Main Column */}
      <div className="flex-1 flex flex-col relative overflow-hidden transition-all duration-300">
        
        {/* Header */}
        <header className="flex items-center justify-between px-4 md:px-6 py-3 md:py-4 border-b border-white/5 bg-black/20 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-3 md:gap-4">
            <button 
              onClick={() => setIsHistoryOpen(!isHistoryOpen)}
              className={`p-1.5 md:p-2 rounded-lg transition-colors ${isHistoryOpen ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-white'}`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-5 md:h-5"><path d="M3 12h18"/><path d="M3 6h18"/><path d="M3 18h18"/></svg>
            </button>
            <div className="min-w-0">
              <p className="text-[8px] md:text-[10px] font-bold text-gray-500 uppercase tracking-widest leading-none mb-0.5 md:mb-1 truncate">AgentX Agent</p>
              <h1 className="text-xs md:text-sm font-bold text-gray-200 truncate">Qwen 2.5 Coder</h1>
            </div>
          </div>
          
          <div className="flex items-center gap-2 md:gap-3 glass px-2 md:px-3 py-1 md:py-1.5 rounded-full border-white/5">
             <div className="h-1 w-1 md:h-1.5 md:w-1.5 rounded-full bg-green-500 animate-pulse" />
             <span className="text-[8px] md:text-[10px] font-bold text-gray-400 uppercase tracking-widest whitespace-nowrap">Active</span>
          </div>
        </header>

        {/* Scrollable Chat */}
        <div 
          ref={chatRef}
          className="flex-1 overflow-y-auto px-3 md:px-4 py-6 md:py-8 custom-scrollbar"
        >
          <div className={`mx-auto transition-all duration-500 w-full ${isCanvasOpen || isHistoryOpen ? 'max-w-2xl' : 'max-w-4xl'}`}>
            {chat.length === 0 ? (
              <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
                <div className="w-12 h-12 md:w-16 md:h-16 rounded-2xl bg-blue-600/20 flex items-center justify-center text-blue-500 mb-6 border border-blue-500/20">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-8 md:h-8"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </div>
                <h2 className="text-2xl md:text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-500 mb-4">Hello, Sarthak!</h2>
                <p className="text-xs md:text-sm text-gray-500 max-w-sm mx-auto mb-8 md:mb-10">I'm ready to help you with your next big project. What's on your mind?</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3 max-w-lg mx-auto w-full">
                  {['Write a Python script', 'Help me debug this code', 'Explain recursion', 'Best practices for React'].map(tag => (
                    <button 
                      key={tag}
                      onClick={() => setMessage(tag)}
                      className="text-left glass px-3 md:px-4 py-2.5 md:py-3 rounded-xl md:rounded-2xl text-[10px] md:text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-all border border-white/5 active:scale-95"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6 md:space-y-8">
                {chat.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-slide-up group`}>
                    <div className={`max-w-[90%] md:max-w-[85%] relative px-4 md:px-6 py-3 md:py-4 rounded-2xl md:rounded-3xl shadow-xl ${
                      msg.role === 'user' 
                        ? 'bg-blue-600 text-white rounded-br-none' 
                        : 'glass border border-white/10 text-gray-100 rounded-bl-none'
                    }`}>
                      <div className="text-sm md:text-[15px] leading-relaxed">
                        {renderMessageContent(msg.content, i)}
                      </div>
                      {msg.role === 'assistant' && (
                        <div className="absolute -bottom-6 left-0 opacity-0 group-hover:opacity-100 transition-opacity flex gap-4">
                          <button onClick={() => copyToClipboard(msg.content, `msg-${i}`)} className="text-[10px] font-bold uppercase text-gray-500 hover:text-white transition-colors">
                            {copiedId === `msg-${i}` ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex justify-start animate-fade-in">
                    <div className="glass px-3 md:px-4 py-2 md:py-3 rounded-2xl rounded-bl-none border border-white/10 flex gap-1 md:gap-1.5">
                      <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
                      <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
                      <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Input Dock */}
        <div className="px-3 md:px-6 py-4 md:py-8 border-t border-white/5 bg-black/20 backdrop-blur-md">
          <div className={`mx-auto transition-all duration-500 w-full ${isCanvasOpen || isHistoryOpen ? 'max-w-2xl' : 'max-w-4xl'}`}>
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-[28px] blur-xl opacity-10 group-focus-within:opacity-30 transition duration-500" />
              <div className="relative glass border border-white/10 rounded-2xl md:rounded-[24px] p-1.5 md:p-2 flex items-center shadow-2xl">
                <button onClick={startNewChat} className="p-2 md:p-3 text-gray-500 hover:text-white transition-colors">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-5.5 md:h-5.5"><path d="M12 5v14M5 12h14"/></svg>
                </button>
                <input 
                  className="flex-1 bg-transparent px-2 md:px-4 py-1.5 md:py-2 text-sm md:text-base text-white placeholder-gray-500 focus:outline-none"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !isLoading && sendMessage()}
                  placeholder={isRecording ? "Listening..." : "Ask me anything..."}
                />
                <div className="flex items-center gap-1.5 md:gap-2 pr-0.5 md:pr-1">
                  <button 
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`p-2 md:p-3 rounded-xl md:rounded-2xl transition-all ${
                      isRecording 
                        ? 'bg-red-500/20 text-red-500 animate-pulse' 
                        : isSpeaking
                        ? 'bg-blue-600/20 text-blue-500'
                        : 'text-gray-500 hover:text-white hover:bg-white/5'
                    }`}
                    title={isRecording ? "Stop recording" : "Start voice chat"}
                  >
                    {isSpeaking ? (
                      <div onClick={(e) => { e.stopPropagation(); stopSpeaking(); }} className="relative">
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-5.5 md:h-5.5"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/><line x1="23" y1="1" x2="1" y2="23"/></svg>
                      </div>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-5.5 md:h-5.5"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>
                    )}
                  </button>
                  {isLoading ? (
                    <button onClick={stopResponse} className="bg-red-500/20 text-red-500 p-2 md:p-3 rounded-xl md:rounded-2xl hover:bg-red-500/30 transition-all">
                      <div className="w-3 h-3 md:w-3.5 md:h-3.5 bg-red-500 rounded-sm" />
                    </button>
                  ) : (
                    <button 
                      onClick={sendMessage}
                      disabled={!message}
                      className="bg-blue-600 text-white p-2 md:p-3 rounded-xl md:rounded-2xl shadow-lg hover:scale-105 active:scale-95 disabled:opacity-20 transition-all"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-5.5 md:h-5.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-3 md:mt-4 flex flex-col md:flex-row justify-between items-center gap-3 md:px-4">
              <div className="flex flex-wrap items-center justify-center gap-4 md:gap-6">
                <div className="flex items-center gap-2">
                  <div className="h-1 w-16 md:w-20 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 transition-all duration-500" style={{ width: `${(usage?.remaining_chat || 0) / (usage?.chat_limit || 1) * 100}%` }} />
                  </div>
                  <span className="text-[8px] md:text-[10px] uppercase font-bold text-gray-600 tracking-widest">{usage?.remaining_chat}/{usage?.chat_limit} CHATS</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-1 w-16 md:w-20 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 transition-all duration-500" style={{ width: `${(usage?.remaining_voice || 0) / (usage?.voice_limit || 1) * 100}%` }} />
                  </div>
                  <span className="text-[8px] md:text-[10px] uppercase font-bold text-gray-600 tracking-widest">{usage?.remaining_voice}/{usage?.voice_limit} VOICE</span>
                </div>
              </div>
              <p className="text-[8px] md:text-[10px] font-bold text-gray-700 tracking-widest uppercase">AgentX Pro v2.5</p>
            </div>
          </div>
        </div>
      </div>

      {/* History Sidebar */}
      {isHistoryOpen && (
        <>
          {/* Mobile Backdrop */}
          <div 
            className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 animate-fade-in"
            onClick={() => setIsHistoryOpen(false)}
          />
          <aside className="fixed lg:relative right-0 top-0 bottom-0 w-72 md:w-80 h-full border-l border-white/5 glass flex flex-col z-50 animate-slide-in-right">
            <div className="p-4 md:p-6 border-b border-white/5 flex items-center justify-between sticky top-0 bg-black/20 backdrop-blur-md z-10">
              <h3 className="font-bold text-sm md:text-base text-white flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-[18px] md:h-[18px]"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>
                Recent Tasks
              </h3>
              <div className="flex items-center gap-2">
                <button onClick={startNewChat} className="p-1 px-2 text-[8px] md:text-[10px] font-bold text-blue-400 bg-blue-400/10 rounded-md uppercase tracking-widest hover:bg-blue-400/20 transition-colors">New</button>
                <button onClick={() => setIsHistoryOpen(false)} className="lg:hidden p-1 text-gray-500 hover:text-white transition-colors">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-2 custom-scrollbar">
              {history.length === 0 ? (
                <div className="mt-20 text-center opacity-20 px-6 md:px-8">
                  <p className="text-xs md:text-sm font-medium">Your activity will appear here.</p>
                </div>
              ) : (
                history.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => loadHistoryItem(item)}
                    className="w-full text-left p-3 md:p-4 rounded-xl md:rounded-2xl hover:bg-white/5 transition-all group border border-transparent hover:border-white/5 relative"
                  >
                    <p className="text-xs md:text-sm text-gray-400 group-hover:text-blue-400 truncate font-semibold transition-colors mb-1">{item.title}</p>
                    <span className="text-[8px] md:text-[9px] font-bold text-gray-600 uppercase tracking-widest">{new Date(item.timestamp).toLocaleDateString()}</span>
                  </button>
                ))
              )}
            </div>
          </aside>
        </>
      )}

      {/* Canvas Sidebar */}
      {isCanvasOpen && canvasCode && (
        <aside className="fixed inset-0 lg:inset-y-0 lg:right-0 w-full lg:w-1/2 bg-black/95 backdrop-blur-2xl border-l border-white/10 z-[60] flex flex-col shadow-[-50px_0_100px_rgba(0,0,0,0.8)] animate-slide-in-right">
          <div className="flex items-center justify-between p-4 md:p-8 border-b border-white/10">
            <div className="flex items-center gap-3 md:gap-4 overflow-hidden">
               <div className="shrink-0 p-2 md:p-3 bg-blue-600/20 rounded-xl md:rounded-2xl text-blue-500 border border-blue-500/20">
                 <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-[24px] md:h-[24px]"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
               </div>
               <div className="min-w-0">
                 <h2 className="font-bold text-lg md:text-xl text-white truncate">Code Canvas</h2>
                 <p className="text-[8px] md:text-[10px] uppercase font-bold text-gray-500 tracking-[0.2em] truncate">{canvasCode.language}</p>
               </div>
            </div>
            <div className="flex items-center gap-2 md:gap-4 shrink-0">
              <button 
                onClick={() => copyToClipboard(canvasCode.code, 'canvas')}
                className="glass px-3 md:px-6 py-1.5 md:py-2.5 rounded-lg md:rounded-xl text-[10px] md:text-xs font-bold text-blue-400 hover:bg-white/5 transition-all min-w-[80px] md:min-w-[120px]"
              >
                {copiedId === 'canvas' ? 'Copied!' : 'Copy'}
              </button>
              <button onClick={() => setIsCanvasOpen(false)} className="p-1.5 md:p-2 text-gray-500 hover:text-white transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-[28px] md:h-[28px]"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto p-6 md:p-12 bg-[#050505]">
            <pre className="font-mono text-xs md:text-[14px] leading-relaxed text-blue-200 overflow-x-auto whitespace-pre-wrap">
              <code>{canvasCode.code}</code>
            </pre>
          </div>
        </aside>
      )}

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.05); border-radius: 10px; }
        .glass { background: rgba(255, 255, 255, 0.03); backdrop-filter: blur(20px); }
        @keyframes slide-up { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        .animate-slide-up { animation: slide-up 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes slide-in-right { from { transform: translateX(100%); } to { transform: translateX(0); } }
        .animate-slide-in-right { animation: slide-in-right 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>
    </div>
  );
}