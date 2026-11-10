import { MantineProvider, NumberInput } from '@mantine/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MedicamentDto } from '@vetcare/shared';
import { criticalStockParams } from '../../api/medicamente';
import { StatusBadge } from '../../components';
import { decimalInputProps, MAX_DECIMAL, quantityInputProps } from '../medici/catalog';
import {
  medicamentValidators,
  toMedicamentCreate,
  toMedicamentUpdate,
  type MedicamentFormValues,
} from './MedicamentForm';
import { readMedicamenteParams, StockDisplay } from './MedicamentePage';
import {
  stockAfterEntry,
  validateStockAdjustment,
  validateStockEntry,
  validateStockReason,
} from './StockModal';

const values: MedicamentFormValues = {
  denumire: ' Vaccin rabic ',
  forma: ' ',
  unitateMasura: ' doză ',
  pretUnitar: '20,50',
  stocMinim: '10,25',
  stocCurent: '15,50',
  esteVaccin: true,
};
describe('Formular medicament și stoc', () => {
  it('păstrează valoarea zecimală când unitatea personalizată conține cifre', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <NumberInput {...decimalInputProps} {...quantityInputProps('testF3')} value="3.00" />
      </MantineProvider>,
    );
    expect(html).toContain('value="3,00"');
    expect(html).toContain('aria-description="Unitate de măsură: testF3"');
  });
  it('BR-51: stocul inițial apare numai în cererea de creare, niciodată la editare', () => {
    expect(toMedicamentCreate(values)).toEqual({
      denumire: 'Vaccin rabic',
      forma: null,
      unitateMasura: 'doză',
      pretUnitar: 20.5,
      stocMinim: 10.25,
      stocCurent: 15.5,
      esteVaccin: true,
    });
    expect(toMedicamentUpdate(values)).not.toHaveProperty('stocCurent');
  });
  it('permite forme și unități personalizate în limitele contractului', () => {
    expect(medicamentValidators.forma('gel')).toBeNull();
    expect(medicamentValidators.unitateMasura('cutie')).toBeNull();
    expect(medicamentValidators.forma('x'.repeat(41))).not.toBeNull();
    expect(medicamentValidators.unitateMasura('')).not.toBeNull();
    expect(medicamentValidators.unitateMasura('x'.repeat(21))).not.toBeNull();
    expect(medicamentValidators.denumire('ab')).not.toBeNull();
  });
  it('BR-50: refuză stocurile negative, zecimalele în exces și depășirea numeric(10,2)', () => {
    for (const value of [-1, '0,001', '', 100_000_000]) {
      expect(medicamentValidators.stocMinim(value)).not.toBeNull();
      expect(medicamentValidators.stocCurent(value)).not.toBeNull();
      expect(validateStockAdjustment(value)).not.toBeNull();
    }
    expect(validateStockAdjustment(0)).toBeNull();
    expect(validateStockAdjustment(MAX_DECIMAL)).toBeNull();
  });
  it('BR-51: intrarea necesită cantitate pozitivă ≤100000 și previzualizarea însumează exact sutimile', () => {
    expect(validateStockEntry(0, 1)).not.toBeNull();
    expect(validateStockEntry(100_000.01, 1)).not.toBeNull();
    expect(validateStockEntry('0,001', 1)).not.toBeNull();
    expect(validateStockEntry(0.01, MAX_DECIMAL)).not.toBeNull();
    expect(validateStockEntry(100_000, 0)).toBeNull();
    expect(stockAfterEntry(0.1, '0,20')).toBe(0.3);
    expect(stockAfterEntry(14, '2,5')).toBe(16.5);
  });
  it('BR-51: ajustarea necesită motiv de 5–255 caractere după trim', () => {
    expect(validateStockReason(' abc ')).not.toBeNull();
    expect(validateStockReason('x'.repeat(256))).not.toBeNull();
    expect(validateStockReason(' Inventar lunar ')).toBeNull();
  });
});
describe('BR-52: afișarea stării stocului primite din API', () => {
  it.each([
    [0, 0, 'ok', 'Suficient', 'teal'],
    [9.99, 10, 'critic', 'Critic', 'red'],
    [10, 10, 'atentie', 'Atenție', 'orange'],
    [14.99, 10, 'atentie', 'Atenție', 'orange'],
    [15, 10, 'ok', 'Suficient', 'teal'],
  ] as const)('afișează %s/%s ca %s', (stocCurent, stocMinim, stareStoc, label, color) => {
    const medicament: MedicamentDto = {
      id: 1,
      denumire: 'Test',
      forma: null,
      unitateMasura: 'ml',
      pretUnitar: 1,
      stocCurent,
      stocMinim,
      stareStoc,
      activ: true,
      esteVaccin: false,
    };
    const html = renderToStaticMarkup(
      <MantineProvider>
        <StockDisplay medicament={medicament} />
        <StatusBadge kind="stoc" value={medicament.stareStoc} />
      </MantineProvider>,
    );
    expect(html).toContain(label);
    expect(html).toContain(`--mantine-color-${color}`);
    expect(html).toContain('ml');
  });
  it('numără global activele critice, nu doar rezultatele paginii curente', () => {
    expect(criticalStockParams).toMatchObject({
      pageSize: 1,
      page: 1,
      activ: 'true',
      stareStoc: 'critic',
      search: '',
    });
    expect(criticalStockParams).not.toHaveProperty('esteVaccin');
  });
  it('persistă filtrele în URL și respinge valori necunoscute', () => {
    expect(
      readMedicamenteParams(
        new URLSearchParams('esteVaccin=false&stareStoc=atentie&sort=stocCurent&activ=toate'),
      ),
    ).toMatchObject({
      esteVaccin: 'false',
      stareStoc: 'atentie',
      sort: 'stocCurent',
      activ: 'toate',
    });
    expect(
      readMedicamenteParams(new URLSearchParams('esteVaccin=invalid&stareStoc=invalid')),
    ).not.toHaveProperty('stareStoc');
  });
});
