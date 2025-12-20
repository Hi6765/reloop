import { z } from 'zod';
import { messages, files } from './schema';

export const errorSchemas = {
  internal: z.object({ message: z.string() }),
};

export const api = {
  messages: {
    list: {
      method: 'GET' as const,
      path: '/api/messages',
      responses: {
        200: z.array(z.custom<typeof messages.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/messages',
      input: z.object({ 
        content: z.string(),
        fileIds: z.string().optional(),
      }),
      responses: {
        201: z.custom<typeof messages.$inferSelect>(),
        500: errorSchemas.internal,
      },
    },
  },
  files: {
    upload: {
      method: 'POST' as const,
      path: '/api/files',
      responses: {
        201: z.custom<typeof files.$inferSelect>(),
        400: z.object({ message: z.string() }),
        500: errorSchemas.internal,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/files/:id',
      responses: {
        200: z.custom<typeof files.$inferSelect>(),
        404: z.object({ message: z.string() }),
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
