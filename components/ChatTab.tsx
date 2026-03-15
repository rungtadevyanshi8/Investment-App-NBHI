import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader2, Paperclip, FileSpreadsheet } from 'lucide-react';
import { streamChat } from '../services/geminiService';
import { ChatMessage } from '../types';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { read, utils } from 'xlsx';

interface ChatTabProps {
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onAnalyzeIssuer: (issuer: string) => void;
}

export const ChatTab: React.FC<ChatTabProps> = ({ messages, setMessages, onAnalyzeIssuer }) => {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const processMessage = async (messageText: string) => {
    if (isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: messageText,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      // Create history from existing messages
      const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));

      const stream = streamChat(userMsg.text, history);
      
      const modelMsgId = (Date.now() + 1).toString();
      setMessages(prev => [...prev, {
        id: modelMsgId,
        role: 'model',
        text: '',
        timestamp: Date.now()
      }]);

      let fullText = '';
      for await (const chunk of stream) {
        fullText += chunk;
        setMessages(prev => prev.map(m => m.id === modelMsgId ? { ...m, text: fullText } : m));
      }

      // Check for Action Tag
      const deepDiveMatch = fullText.match(/\[\[ACTION_DEEP_DIVE:(.+?)\]\]/);
      if (deepDiveMatch) {
        const issuerName = deepDiveMatch[1].trim();
        const cleanText = fullText.replace(/\[\[ACTION_DEEP_DIVE:.+?\]\]/, '').trim();
        setMessages(prev => prev.map(m => m.id === modelMsgId ? { ...m, text: cleanText } : m));
        setTimeout(() => {
          onAnalyzeIssuer(issuerName);
        }, 800);
      }

    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'model',
        text: "I encountered an error processing your request. Please try again.",
        timestamp: Date.now()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = () => {
    if (!input.trim()) return;
    processMessage(input);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = read(data, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert to array of arrays to find the list of NCDs
        // We assume the first column contains the names
        const json: any[][] = utils.sheet_to_json(worksheet, { header: 1 });
        
        let issuers: string[] = [];
        if (json.length > 0) {
            // Flatten first column, filter out empty/non-string
            issuers = json
                .map(row => row[0])
                .filter(cell => typeof cell === 'string' && cell.trim().length > 0 && cell.toLowerCase() !== 'issuer name' && cell.toLowerCase() !== 'name');
        }

        if (issuers.length > 0) {
            // Take top 20 to avoid context limits
            const issuerList = issuers.slice(0, 20).join(', ');
            const prompt = `I have uploaded a file containing these NCD issuers: ${issuerList}. Please analyze them as Agent 1 (Market Explorer) and provide the standard details table for these specific issuers.`;
            await processMessage(prompt);
        } else {
            alert("Could not find any issuer names in the first column of the file.");
        }
      } catch (err) {
        console.error("File parsing failed", err);
        alert("Failed to read the file. Please upload a valid Excel or CSV.");
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsBinaryString(file);
  };

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
              msg.role === 'model' ? 'bg-nbhi-100 text-nbhi-600' : 'bg-slate-100 text-slate-600'
            }`}>
              {msg.role === 'model' ? <Bot size={20} /> : <User size={20} />}
            </div>
            <div className={`max-w-[85%] rounded-2xl px-5 py-4 text-sm leading-relaxed shadow-sm ${
              msg.role === 'model' 
                ? 'bg-white border border-slate-100 text-slate-800' 
                : 'bg-nbhi-600 text-white'
            }`}>
              <ReactMarkdown 
                remarkPlugins={[remarkGfm]}
                components={{
                  table: ({node, ...props}) => (
                    <div className="overflow-x-auto my-4 rounded-lg border border-slate-200">
                      <table className="min-w-full divide-y divide-slate-200" {...props} />
                    </div>
                  ),
                  thead: ({node, ...props}) => <thead className="bg-slate-50" {...props} />,
                  tbody: ({node, ...props}) => <tbody className="bg-white divide-y divide-slate-200" {...props} />,
                  tr: ({node, ...props}) => <tr className="hover:bg-slate-50 transition-colors" {...props} />,
                  th: ({node, ...props}) => (
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider whitespace-nowrap" {...props} />
                  ),
                  td: ({node, ...props}) => (
                    <td className="px-4 py-3 text-sm text-slate-600 border-t border-slate-100 whitespace-normal" {...props} />
                  ),
                  p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />,
                  ul: ({node, ...props}) => <ul className="list-disc ml-4 mb-2 space-y-1" {...props} />,
                  ol: ({node, ...props}) => <ol className="list-decimal ml-4 mb-2 space-y-1" {...props} />,
                  li: ({node, ...props}) => <li className="pl-1" {...props} />,
                  strong: ({node, ...props}) => <span className="font-bold text-slate-900" {...props} />
                }}
              >
                {msg.text}
              </ReactMarkdown>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex items-start gap-4">
             <div className="w-10 h-10 rounded-full bg-nbhi-100 text-nbhi-600 flex items-center justify-center flex-shrink-0">
               <Bot size={20} />
             </div>
             <div className="bg-white border border-slate-100 rounded-2xl px-5 py-4 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-nbhi-500" />
                <span className="text-sm text-slate-500">Analyzing market data...</span>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-slate-50 border-t border-slate-200">
        <div className="max-w-4xl mx-auto flex gap-3 relative">
          <input
            type="file"
            accept=".csv, .xlsx, .xls"
            onChange={handleFileUpload}
            ref={fileInputRef}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            className="p-3 text-slate-400 hover:text-nbhi-600 hover:bg-nbhi-50 rounded-xl transition-colors"
            title="Upload NCD List (Excel/CSV)"
          >
            <Paperclip size={20} />
          </button>
          
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about NCDs or upload a list for analysis..."
            className="flex-1 px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-nbhi-500 focus:border-transparent shadow-sm"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="bg-nbhi-600 text-white p-3 rounded-xl hover:bg-nbhi-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            <Send size={20} />
          </button>
        </div>
        <p className="text-center text-xs text-slate-400 mt-2">
          AI Agent uses live search. Verify critical data before investment execution.
        </p>
      </div>
    </div>
  );
};