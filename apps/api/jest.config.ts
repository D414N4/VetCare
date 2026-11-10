import type { Config } from 'jest';

const config: Config = {
  rootDir: '.',
  testRegex: 'src/.*\\.spec\\.ts$',
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/test/setup-unit.ts'],
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json' }] },
};
export default config;
