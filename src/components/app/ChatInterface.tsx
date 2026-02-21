'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Message, Persona, Provider, RoutingPreferences, StreamChunk } from '@/types/promptpilot';
import { parseSSEStream } from '@/lib/ai/stream';
import { classifyQuery, routePrompt } from '@/lib/ai/router';
import { ChatInput } from './ChatInput';
import { MessageBubble } from './MessageBubble';
import { ModelSelector } from './ModelSelector';
import { Button } from '@/components/ui/button';

interface ChatInterfaceProps {
  initialMessages: Message[];
  conversationId?: string;
  availableProviders: Provider[];
  personas: Persona[];
  routingPreferences: RoutingPreferences;
}

export function ChatInterface({
  initialMessages,
  conversationId: initialConversationId,
  availableProviders,
  personas,
  routingPreferences,
}: ChatInterfaceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>(initialConversationId);
  const [selectedPersona, setSelectedPersona] = useState<string | undefined>(searchParams.get('persona') ?? undefined);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    containerRef.current?.scrollTo({ top: containerRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isStreaming]);

  const promptCards = [
    'Write a blog post outline about AI productivity',
    'Debug this React hook behavior',
    'Analyze this quarterly revenue table',
    'Explain transformers in simple terms',
  ];

  const handleSend = async (content: string) => {
    if (!content.trim()) return;

    const userMessage: Message = {
      id: `temp-${Date.now()}`,
      conversation_id: conversationId ?? 'temp',
      role: 'user',
      content,
      model: selectedModel,
      provider: selectedProvider,
      tokens_input: 0,
      tokens_output: 0,
      cost: 0,
      routing_reason: null,
      rating: null,
      created_at: new Date().toISOString(),
    };

    const assistantMessage: Message = {
      id: `temp-assistant-${Date.now()}`,
      conversation_id: conversationId ?? 'temp',
      role: 'assistant',
      content: '',
      model: selectedModel,
      provider: selectedProvider,
      tokens_input: 0,
      tokens_output: 0,
      cost: 0,
      routing_reason: null,
      rating: null,
      created_at: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMessage, assistantMessage];
    setMessages(nextMessages);
    setIsStreaming(true);

    let model = selectedModel;
    let provider = selectedProvider;
    let routingReason = '';

    if (!model || !provider) {
      if (routingPreferences.auto_route) {
        const category = classifyQuery(content);
        const routed = routePrompt(content, availableProviders, routingPreferences);
        model = routed.model;
        provider = routed.provider;
        routingReason = routed.reason;
      } else {
        model = model ?? null;
        provider = provider ?? null;
      }
    }

    if (!model || !provider) {
      setIsStreaming(false);
      return;
    }

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.filter((m) => m.role !== 'assistant' || m.content.length > 0).map((m) => ({ role: m.role, content: m.content })),
          model,
          provider,
          conversation_id: conversationId,
          persona_id: selectedPersona,
        }),
      });

      if (!response.ok || !response.body) {
        setIsStreaming(false);
        return;
      }

      const newConversationId = response.headers.get('X-Conversation-Id');
      if (!conversationId && newConversationId) {
        setConversationId(newConversationId);
        router.replace(`/app/chat/${newConversationId}`, { scroll: false });
      }

      const stream = parseSSEStream(response.body);
      let currentContent = '';
      let usage: StreamChunk['usage'] | undefined;
      for await (const chunk of stream) {
        if (chunk.type === 'text' && chunk.content) {
          currentContent += chunk.content;
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            if (last && last.role === 'assistant') {
              updated[updated.length - 1] = { ...last, content: currentContent, model, provider, routing_reason: routingReason } as Message;
            }
            return updated;
          });
        }
        if (chunk.type === 'done') {
          usage = chunk.usage;
        }
      }

      if (usage) {
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          if (last && last.role === 'assistant') {
            updated[updated.length - 1] = { ...last, tokens_input: usage?.input ?? 0, tokens_output: usage?.output ?? 0 } as Message;
          }
          return updated;
        });
      }
    } catch {
      // ignore
    } finally {
      setIsStreaming(false);
    }
  };

  const personaChips = useMemo(() => personas.slice(0, 6), [personas]);

  return (
    <div className="flex h-[calc(100vh-64px)] flex-col">
      <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-800">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Chat</h2>
          <p className="text-sm text-gray-500">Auto-routing enabled: {routingPreferences.auto_route ? 'Yes' : 'No'}</p>
        </div>
        <ModelSelector
          availableProviders={availableProviders}
          selectedModel={selectedModel}
          onSelect={(modelId, providerId) => {
            setSelectedModel(modelId);
            setSelectedProvider(providerId);
          }}
          allowAuto={routingPreferences.auto_route}
        />
      </div>

      {personaChips.length > 0 && (
        <div className="flex flex-wrap gap-2 px-6 py-3">
          {personaChips.map((persona) => (
            <button
              key={persona.id}
              className={`rounded-full border px-3 py-1 text-xs ${
                selectedPersona === persona.id
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-300'
              }`}
              onClick={() => setSelectedPersona(persona.id)}
            >
              {persona.avatar_emoji} {persona.name}
            </button>
          ))}
        </div>
      )}

      <div ref={containerRef} className="flex-1 overflow-y-auto px-6 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <h3 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">What can I help you with?</h3>
            <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
              {promptCards.map((prompt) => (
                <button
                  key={prompt}
                  className="rounded-xl border border-gray-200 bg-white p-4 text-left text-sm text-gray-600 hover:border-brand-400 hover:text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                  onClick={() => handleSend(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-gray-200 px-6 py-4 dark:border-gray-800">
        <ChatInput onSend={handleSend} isStreaming={isStreaming} />
        {isStreaming && (
          <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
            <span className="h-2 w-2 animate-pulse rounded-full bg-brand-500" />
            Streaming response...
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={() => setSelectedModel(null)}>
            Auto Route
          </Button>
          <Button variant="ghost" size="sm" onClick={() => router.push('/app/compare')}>
            Compare Models
          </Button>
        </div>
      </div>
    </div>
  );
}
