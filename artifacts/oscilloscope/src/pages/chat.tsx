import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { 
  useListChatConversations, 
  useCreateChatConversation,
  useGetChatConversation,
  useDeleteChatConversation,
  useGetDashboardStats
} from '@workspace/api-client-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MessageSquare, Plus, Send, Cpu, Trash2, Clock, FlaskConical, Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { useQueryClient } from '@tanstack/react-query';

export default function Chat() {
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Parse ID from URL query params manually since we're not using path params for the layout
  const searchParams = new URLSearchParams(window.location.search);
  const activeIdStr = searchParams.get('id');
  const activeId = activeIdStr ? parseInt(activeIdStr, 10) : null;

  const [inputMessage, setInputMessage] = useState('');
  const [streamingMessage, setStreamingMessage] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Queries
  const { data: conversations, isLoading: isLoadingList } = useListChatConversations();
  const { data: activeConversation, isLoading: isLoadingConvo } = useGetChatConversation(activeId || 0, {
    query: { enabled: !!activeId }
  });
  
  // Mutations
  const createMutation = useCreateChatConversation();
  const deleteMutation = useDeleteChatConversation();

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages, streamingMessage]);

  const handleCreateNew = async () => {
    try {
      const res = await createMutation.mutateAsync({
        data: { title: "New Analysis Session" }
      });
      queryClient.invalidateQueries({ queryKey: ['/api/chat/conversations'] });
      // Update URL without page reload
      window.history.pushState({}, '', `/chat?id=${res.id}`);
      // Force re-render
      setLocation(`/chat?id=${res.id}`, { replace: true });
    } catch (err) {
      toast({ title: "Failed to create session", variant: "destructive" });
    }
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteMutation.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: ['/api/chat/conversations'] });
      if (activeId === id) {
        window.history.pushState({}, '', `/chat`);
        setLocation(`/chat`, { replace: true });
      }
      toast({ title: "Session deleted" });
    } catch (err) {
      toast({ title: "Failed to delete", variant: "destructive" });
    }
  };

  const selectConversation = (id: number) => {
    window.history.pushState({}, '', `/chat?id=${id}`);
    setLocation(`/chat?id=${id}`, { replace: true });
  };

  // Raw fetch implementation for SSE streaming as requested
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !activeId || isStreaming) return;

    const messageToSend = inputMessage;
    setInputMessage('');
    setIsStreaming(true);
    setStreamingMessage('');

    // Optimistically update UI (simplified - relies on refetch after stream)
    
    try {
      const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
      const response = await fetch(`${BASE}/api/chat/conversations/${activeId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: messageToSend, waveformContext: null })
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }
      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.content) {
                  setStreamingMessage(prev => prev + data.content);
                }
                if (data.error) {
                  toast({ title: "AI Error", description: data.error, variant: "destructive" });
                }
              } catch (_parseErr) {
                // Skip malformed SSE lines
              }
            }
          }
        }
      } finally {
        // Always reset streaming state and refetch, regardless of how the stream ended
        setIsStreaming(false);
        setStreamingMessage('');
        queryClient.invalidateQueries({ queryKey: [`/api/chat/conversations/${activeId}`] });
        queryClient.invalidateQueries({ queryKey: ['/api/chat/conversations'] });
      }
    } catch (err) {
      console.error("Chat error", err);
      toast({ title: "Communication Error", description: "Lost connection to AI core.", variant: "destructive" });
      setIsStreaming(false);
      setStreamingMessage('');
    }
  };

  return (
    <div className="flex h-full overflow-hidden">
      
      {/* Sidebar - Conversation List */}
      <div className="w-80 border-r border-border bg-card flex flex-col shrink-0">
        <div className="p-4 border-b border-border">
          <Button 
            className="w-full font-mono bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={handleCreateNew}
            disabled={createMutation.isPending}
          >
            <Plus className="w-4 h-4 mr-2" /> NEW SESSION
          </Button>
        </div>
        
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {isLoadingList ? (
              Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-md" />
              ))
            ) : conversations?.length === 0 ? (
              <div className="text-center p-4 text-muted-foreground font-mono text-sm">
                No active sessions.
              </div>
            ) : (
              conversations?.map((conv) => (
                <div 
                  key={conv.id}
                  onClick={() => selectConversation(conv.id)}
                  className={cn(
                    "p-3 rounded-md cursor-pointer transition-colors border group relative",
                    activeId === conv.id 
                      ? "bg-primary/10 border-primary/30 text-primary" 
                      : "bg-background border-transparent text-foreground hover:bg-secondary/50"
                  )}
                >
                  <div className="font-mono text-sm font-medium truncate pr-6">{conv.title}</div>
                  <div className="flex items-center text-xs text-muted-foreground mt-1 font-mono gap-3">
                    <span className="flex items-center"><Clock className="w-3 h-3 mr-1"/> {new Date(conv.createdAt).toLocaleDateString()}</span>
                    <span>{conv.messageCount || 0} msgs</span>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="absolute right-2 top-2 h-6 w-6 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={(e) => handleDelete(conv.id, e)}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-background relative">
        
        {!activeId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-8">
            <Cpu className="w-16 h-16 mb-4 opacity-20" />
            <h2 className="text-xl font-mono text-foreground mb-2">AI LAB ASSISTANT</h2>
            <p className="text-center max-w-md font-mono text-sm">
              Select or create a session to begin. The assistant can help diagnose circuit issues, explain DSP concepts, and analyze waveform data.
            </p>
          </div>
        ) : isLoadingConvo ? (
          <div className="flex-1 flex items-center justify-center">
            <span className="font-mono text-primary animate-pulse">CONNECTING TO CORE...</span>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="h-14 border-b border-border bg-card flex items-center px-6 justify-between shrink-0 crt-border">
              <div className="flex items-center gap-3">
                <Cpu className="w-5 h-5 text-primary" />
                <h2 className="font-mono font-bold text-foreground">{activeConversation?.title}</h2>
              </div>
              <div className="text-xs font-mono text-primary flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                LINK ACTIVE
              </div>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-6">
              <div className="max-w-3xl mx-auto space-y-6">
                
                {activeConversation?.messages.length === 0 && (
                  <div className="p-8 bg-secondary/20 border border-border rounded-lg border-dashed space-y-4">
                    <p className="font-mono text-muted-foreground text-sm text-center">Session initialized. Try one of these or type your own query below.</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {[
                        "Why does my square wave have rounded edges at 1 MHz?",
                        "Explain Total Harmonic Distortion (THD) and why it matters.",
                        "I see a 50 Hz hum on my signal. What could cause this?",
                        "What's the difference between RMS voltage and peak-to-peak voltage?",
                        "How does aliasing occur when sampling at too low a rate?",
                        "My amplifier output is clipping. How do I fix it?",
                        "Explain the Fourier transform and how FFT works.",
                        "What does SNR tell me about my measurement quality?",
                      ].map(suggestion => (
                        <button
                          key={suggestion}
                          onClick={() => setInputMessage(suggestion)}
                          className="text-left px-3 py-2 rounded border border-border/60 bg-background hover:border-primary hover:bg-primary/5 transition-colors font-mono text-xs text-muted-foreground hover:text-foreground flex items-start gap-2"
                        >
                          <Lightbulb className="w-3 h-3 mt-0.5 shrink-0 text-primary/50" />
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeConversation?.messages.map((msg, idx) => (
                  <div key={msg.id || idx} className={cn("flex w-full", msg.role === 'user' ? "justify-end" : "justify-start")}>
                    <div className={cn(
                      "max-w-[80%] rounded-lg p-4 font-mono text-sm leading-relaxed",
                      msg.role === 'user' 
                        ? "bg-primary text-primary-foreground" 
                        : "bg-card border border-border crt-border text-foreground"
                    )}>
                      {msg.role === 'assistant' && <Cpu className="w-4 h-4 mb-2 text-primary opacity-50" />}
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    </div>
                  </div>
                ))}
                
                {/* Streaming Message Placeholder */}
                {isStreaming && (
                  <div className="flex w-full justify-start">
                    <div className="max-w-[80%] rounded-lg p-4 font-mono text-sm leading-relaxed bg-card border border-border crt-border text-foreground">
                      <Cpu className="w-4 h-4 mb-2 text-primary opacity-50 animate-pulse" />
                      <div className="whitespace-pre-wrap">{streamingMessage}</div>
                      <span className="inline-block w-2 h-4 bg-primary ml-1 animate-pulse align-middle"></span>
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Input Area */}
            <div className="p-4 bg-card border-t border-border shrink-0">
              <form onSubmit={handleSendMessage} className="max-w-3xl mx-auto flex gap-3 relative">
                <div className="absolute left-3 top-3 text-primary pointer-events-none font-mono font-bold">
                  {'>'}
                </div>
                <Input
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Query lab assistant..."
                  className="flex-1 font-mono bg-background border-border pl-8 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary focus-visible:border-primary"
                  disabled={isStreaming}
                />
                <Button 
                  type="submit" 
                  disabled={!inputMessage.trim() || isStreaming}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 font-mono"
                >
                  <Send className="w-4 h-4 mr-2" /> SEND
                </Button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
