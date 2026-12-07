import type { Page } from '@playwright/test';

export interface PageProblems {
  console: string[];
  serverErrors: string[];
}

/** Colectează erorile și avertismentele din consolă și răspunsurile 5xx ale paginii. */
export function watchPage(page: Page): PageProblems {
  const problems: PageProblems = { console: [], serverErrors: [] };
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      problems.console.push(`${message.type()}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => problems.console.push(`pageerror: ${error.message}`));
  page.on('response', (response) => {
    if (response.status() >= 500) {
      problems.serverErrors.push(`${response.status()} ${response.url()}`);
    }
  });
  return problems;
}
