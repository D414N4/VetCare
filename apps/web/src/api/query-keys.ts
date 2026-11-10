export const queryKeys = {
  utilizatori: {
    all: ['utilizatori'] as const,
    list: (params: object) => ['utilizatori', 'list', params] as const,
    detail: (id: number) => ['utilizatori', 'detail', id] as const,
  },
  options: (resource: string, params: object) => [resource, 'optiuni', params] as const,
};
