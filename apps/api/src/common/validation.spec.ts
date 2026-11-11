import { BadRequestException } from '@nestjs/common';
import { IsEmail, IsOptional, Matches } from 'class-validator';
import { MESAJ_EMAIL, MESAJ_TELEFON, REGEX_TELEFON } from '@vetcare/shared';
import { EmailText, OptionalText, PhoneText } from './dto/transforms';
import { createValidationPipe, idPipe } from './validation';
import { PaginationQueryDto } from './dto/pagination-query.dto';

class ContactDto {
  @PhoneText()
  @Matches(REGEX_TELEFON, { message: MESAJ_TELEFON })
  telefon: string;

  @EmailText()
  @IsOptional()
  @IsEmail({}, { message: MESAJ_EMAIL })
  email?: string | null;

  @OptionalText()
  @IsOptional()
  @Matches(/.*/, { message: 'Observațiile trebuie să fie text.' })
  observatii?: string | null;
}

describe('Validarea globală', () => {
  const pipe = createValidationPipe();

  it('normalizează telefonul, emailul și textul opțional', async () => {
    const result: ContactDto = await pipe.transform(
      { telefon: ' 0722 123 456 ', email: ' DEMO@EXEMPLU.RO ', observatii: '  ' },
      { type: 'body', metatype: ContactDto },
    );
    expect(result).toEqual({ telefon: '0722123456', email: 'demo@exemplu.ro', observatii: null });
  });

  it('întoarce mesajele românești pe câmpuri și refuză câmpurile necunoscute', async () => {
    await expect(
      pipe.transform({ telefon: '123', nepermis: true }, { type: 'body', metatype: ContactDto }),
    ).rejects.toMatchObject({
      response: {
        statusCode: 400,
        message: 'Datele trimise nu sunt valide.',
        error: 'Bad Request',
        errors: { telefon: MESAJ_TELEFON, nepermis: 'Câmpul nepermis nu este permis.' },
      },
    });
  });

  it('transformă și limitează paginarea fără conversie implicită a booleanelor', async () => {
    const result: PaginationQueryDto = await pipe.transform(
      { page: '2', pageSize: '50' },
      { type: 'query', metatype: PaginationQueryDto },
    );
    expect(result.page).toBe(2);
    expect(result.pageSize).toBe(50);
    await expect(
      pipe.transform({ pageSize: '101' }, { type: 'query', metatype: PaginationQueryDto }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('folosește mesajul exact pentru identificatori invalizi', async () => {
    await expect(idPipe.transform('abc', { type: 'param' })).rejects.toThrow(
      'Identificator invalid.',
    );
  });

  it('acceptă doar identificatori din domeniul cheilor integer (1–2147483647)', async () => {
    for (const value of ['0', '-5', '1.5', '2147483648', '99999999999']) {
      await expect(idPipe.transform(value, { type: 'param' })).rejects.toThrow(
        'Identificator invalid.',
      );
    }
    await expect(idPipe.transform('1', { type: 'param' })).resolves.toBe(1);
    await expect(idPipe.transform('2147483647', { type: 'param' })).resolves.toBe(2147483647);
  });
});
