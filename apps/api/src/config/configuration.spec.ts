import { validateEnvironment } from './configuration';

describe('Configurarea mediului', () => {
  const valid = {
    NODE_ENV: 'development',
    DATABASE_URL: 'postgresql://localhost/vetcare',
    JWT_SECRET: 'secret-local',
  };

  it('cere explicit conexiunea și secretul JWT', () => {
    expect(() => validateEnvironment({ ...valid, DATABASE_URL: '' })).toThrow(
      'DATABASE_URL este obligatorie.',
    );
    expect(() => validateEnvironment({ ...valid, JWT_SECRET: '' })).toThrow(
      'JWT_SECRET este obligatorie.',
    );
  });

  it('refuză un secret scurt în afara dezvoltării', () => {
    expect(() => validateEnvironment({ ...valid, NODE_ENV: 'production' })).toThrow(
      'JWT_SECRET trebuie să aibă cel puțin 16 caractere.',
    );
  });

  it('validează portul și protocolul bazei de date', () => {
    expect(() => validateEnvironment({ ...valid, PORT: '65536' })).toThrow(
      'PORT trebuie să fie un port valid.',
    );
    expect(() => validateEnvironment({ ...valid, DATABASE_URL: 'https://localhost' })).toThrow(
      'DATABASE_URL trebuie să fie o adresă PostgreSQL.',
    );
    expect(validateEnvironment(valid).PORT).toBe(3000);
  });
});
