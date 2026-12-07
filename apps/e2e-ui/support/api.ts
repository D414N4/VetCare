import type { APIRequestContext } from '@playwright/test';
import { ACCOUNTS, type Rol } from './accounts';

/** Client minimal pentru API, folosit pentru pregătirea datelor și verificări numerice. */
export class ApiClient {
  private constructor(
    private readonly request: APIRequestContext,
    private readonly token: string,
  ) {}

  static async login(request: APIRequestContext, rol: Rol): Promise<ApiClient> {
    const response = await request.post('/api/auth/login', {
      data: { email: ACCOUNTS[rol].email, parola: ACCOUNTS[rol].parola },
    });
    if (!response.ok()) throw new Error(`Autentificare eșuată pentru ${rol}: ${response.status()}`);
    const { accessToken } = (await response.json()) as { accessToken: string };
    return new ApiClient(request, accessToken);
  }

  private get headers() {
    return { Authorization: `Bearer ${this.token}` };
  }

  async get<T>(path: string): Promise<T> {
    const response = await this.request.get(`/api${path}`, { headers: this.headers });
    if (!response.ok())
      throw new Error(`GET ${path}: ${response.status()} ${await response.text()}`);
    return (await response.json()) as T;
  }

  async post<T>(path: string, data: unknown): Promise<{ status: number; body: T }> {
    const response = await this.request.post(`/api${path}`, { headers: this.headers, data });
    return { status: response.status(), body: (await response.json()) as T };
  }
}
