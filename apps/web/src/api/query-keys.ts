export const queryKeys = {
  medici: {
    all: ['medici'] as const,
    list: (params: object) => ['medici', 'list', params] as const,
    detail: (id: number) => ['medici', 'detail', id] as const,
  },
  servicii: {
    all: ['servicii'] as const,
    list: (params: object) => ['servicii', 'list', params] as const,
    detail: (id: number) => ['servicii', 'detail', id] as const,
  },
  medicamente: {
    all: ['medicamente'] as const,
    list: (params: object) => ['medicamente', 'list', params] as const,
    detail: (id: number) => ['medicamente', 'detail', id] as const,
  },
  specii: { all: ['specii'] as const },
  utilizatori: {
    all: ['utilizatori'] as const,
    list: (params: object) => ['utilizatori', 'list', params] as const,
    detail: (id: number) => ['utilizatori', 'detail', id] as const,
  },
  options: (resource: string, params: object) => [resource, 'optiuni', params] as const,
};
