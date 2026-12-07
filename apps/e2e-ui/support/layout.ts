import type { Page } from '@playwright/test';

export interface OverflowReport {
  page: number;
  containers: string[];
}

/** Lățimea cu care pagina, respectiv containerele derulabile, depășesc lățimea vizibilă. */
export async function horizontalOverflow(page: Page): Promise<OverflowReport> {
  return page.evaluate(() => {
    const root = document.scrollingElement ?? document.documentElement;
    const containers: string[] = [];
    for (const element of Array.from(document.querySelectorAll<HTMLElement>('main *'))) {
      const style = getComputedStyle(element);
      const scrollable = ['auto', 'scroll'].includes(style.overflowX);
      if (!scrollable || element.clientWidth === 0) continue;
      const extra = element.scrollWidth - element.clientWidth;
      if (extra > 1) {
        const label = element.querySelector('th')?.textContent ?? element.className;
        containers.push(`${label.slice(0, 40)} (+${extra}px)`);
      }
    }
    return { page: Math.max(0, root.scrollWidth - root.clientWidth), containers };
  });
}
