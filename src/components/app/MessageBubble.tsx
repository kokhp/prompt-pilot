'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Message } from '@/types/promptpilot';
import { rateMessage } from '@/app/app/actions';

interface MessageBubbleProps {
  message: Message;
}

function renderContent(content: string) {
  const parts = content.split('```');
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      const [lang, ...codeLines] = part.split('\n');
      const code = codeLines.join('\n');
      return (
        <pre key={index} className="my-3 overflow-x-auto rounded-lg bg-gray-900 p-3 text-sm text-gray-100">
          <code>{code || lang}</code>
        </pre>
      );
    }
    return (
      <p key={index} className="whitespace-pre-wrap text-sm text-gray-800 dark:text-gray-200">
        {part}
      </p>
    );
  });
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const [rating, setRating] = useState<number | null>(message.rating ?? null);

  const isUser = message.role === 'user';

  const handleRate = async (value: number) => {
    setRating(value);
    if (!message.id.startsWith('temp')) {
      await rateMessage(message.id, value);
    }
  };

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-2xl rounded-2xl px-4 py-3 shadow-sm ${
          isUser ? 'bg-brand-600 text-white' : 'bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          {!isUser && message.model && <Badge>{message.model}</Badge>}
          {!isUser && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigator.clipboard.writeText(message.content)}
            >
              Copy
            </Button>
          )}
        </div>
        <div className="mt-2 space-y-2">{renderContent(message.content)}</div>
        {!isUser && (
          <div className="mt-2 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                className={`text-sm ${rating && rating >= value ? 'text-yellow-400' : 'text-gray-400'}`}
                onClick={() => handleRate(value)}
              >
                ★
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
