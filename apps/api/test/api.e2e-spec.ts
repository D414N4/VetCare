import './setup';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import request, { type Response } from 'supertest';
import { DataSource } from 'typeorm';
import { addClinicDays, clinicDateTime, toClinicDate, todayInClinic } from '../src/common/time';
import { Consultatie } from '../src/modules/consultatii/consultatie.entity';
import { Factura } from '../src/modules/facturi/factura.entity';
import { Programare } from '../src/modules/programari/programare.entity';
import { createTestApp, validateTestDatabase } from './setup';

function objectValue(value: unknown): Record<string, unknown> {
  assert.ok(value !== null && typeof value === 'object' && !Array.isArray(value));
  return value as Record<string, unknown>;
}

function jsonBody(response: Response): Record<string, unknown> {
  const body: unknown = response.body;
  return objectValue(body);
}

function numericId(value: unknown): number {
  assert.ok(typeof value === 'number' && Number.isInteger(value) && value > 0);
  return value;
}

function idOf(response: Response): number {
  return numericId(jsonBody(response).id);
}

function rowsOf(response: Response, field: string): Record<string, unknown>[] {
  const rows = jsonBody(response)[field];
  assert.ok(Array.isArray(rows));
  return (rows as unknown[]).map(objectValue);
}

function rowOf(response: Response, field: string, key: string, value: number) {
  const row = rowsOf(response, field).find((item) => item[key] === value);
  assert.ok(row);
  return row;
}

function businessDay(offset: number): string {
  let date = addClinicDays(todayInClinic(), offset);
  const direction = offset < 0 ? -1 : 1;
  while (clinicDateTime(date).isoWeekday() > 5) date = addClinicDays(date, direction);
  return date;
}

describe('API reală — seed minimal și flux clinic F5–F7', () => {
  let app: INestApplication<Server>;
  let http: ReturnType<typeof request>;
  let admin: string;
  let receptie: string;
  let medic: string;
  const day = businessDay(1);
  const at = (time: string) => clinicDateTime(day, time).toISOString();
  const booking = (time: string) => ({
    animalId: 1,
    medicId: 1,
    dataOra: at(time),
    durataMin: 30,
    motiv: 'Control e2e',
  });
  async function stockOf(id: number): Promise<number> {
    const response = await http
      .get(`/api/medicamente/${id}`)
      .auth(admin, { type: 'bearer' })
      .expect(200);
    const stock = jsonBody(response).stocCurent;
    assert.ok(typeof stock === 'number' && Number.isFinite(stock));
    return stock;
  }

  async function incasari(): Promise<{
    totalIncasat: number;
    nrFacturi: number;
    luni: number[];
    medici: number[];
    categorii: Record<string, number>;
    card: number;
  }> {
    const response = await http
      .get('/api/rapoarte/incasari')
      .auth(admin, { type: 'bearer' })
      .expect(200);
    const sumar = objectValue(jsonBody(response).sumar);
    assert.ok(typeof sumar.totalIncasat === 'number' && typeof sumar.nrFacturi === 'number');
    const totals = (field: string) => rowsOf(response, field).map((row) => Number(row.total));
    return {
      totalIncasat: sumar.totalIncasat,
      nrFacturi: sumar.nrFacturi,
      luni: totals('peLuni'),
      medici: totals('peMedici'),
      categorii: Object.fromEntries(
        rowsOf(response, 'peCategorii').map((row) => [String(row.categorie), Number(row.total)]),
      ),
      card: Number(
        rowsOf(response, 'peMetode').find((row) => row.metodaPlata === 'card')?.total ?? 0,
      ),
    };
  }
  const cents = (values: number[]) =>
    values.reduce((sum, value) => sum + Math.round(value * 100), 0) / 100;

  beforeAll(async () => {
    app = await createTestApp();
    http = request(app.getHttpServer());
    async function login(email: string, parola: string): Promise<string> {
      const response = await http.post('/api/auth/login').send({ email, parola }).expect(200);
      const token = jsonBody(response).accessToken;
      assert.ok(typeof token === 'string');
      return token;
    }
    [admin, receptie, medic] = await Promise.all([
      login('admin@vetcare.test', 'Admin123!'),
      login('receptie@vetcare.test', 'Receptie123!'),
      login('medic@vetcare.test', 'Medic123!'),
    ]);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('refuză resetarea altei baze sau rularea în producție', () => {
    expect(() => validateTestDatabase('postgresql://localhost/vetcare')).toThrow('vetcare_test');
    expect(() => validateTestDatabase('adresă-invalidă')).toThrow('PostgreSQL validă');
    expect(() => validateTestDatabase(undefined)).toThrow('DATABASE_URL_TEST');
    expect(() => validateTestDatabase('postgresql://localhost/vetcare_test', 'production')).toThrow(
      'producție',
    );
  });

  it('verifică autentificarea, rolurile și datele date-only prin HTTP', async () => {
    await http.get('/api/health').expect(200, { status: 'ok', db: 'ok' });
    await http.get('/api/animale').expect(401);
    await http
      .post('/api/auth/login')
      .send({
        email: 'admin@vetcare.test',
        parola: 'ParolaGresita123!',
      })
      .expect(401);
    await http.get('/api/utilizatori').auth(receptie, { type: 'bearer' }).expect(403);
    const animal = await http.get('/api/animale/1').auth(medic, { type: 'bearer' }).expect(200);
    expect(jsonBody(animal).dataNasterii).toBe('2020-03-29');
  });

  it('BR-10–16: creează, refuză suprapunerea și revalidează editarea/tranzițiile', async () => {
    const created = await http
      .post('/api/programari')
      .auth(receptie, { type: 'bearer' })
      .send(booking('09:00'))
      .expect(201);
    const id = idOf(created);
    expect(Object.keys(jsonBody(created)).sort()).toEqual(
      [
        'id',
        'animalId',
        'animal',
        'proprietar',
        'medicId',
        'medic',
        'dataOra',
        'dataOraSfarsit',
        'durataMin',
        'motiv',
        'status',
        'consultatieId',
        'creatDe',
        'creatLa',
      ].sort(),
    );
    expect(jsonBody(created)).toMatchObject({
      animalId: 1,
      medicId: 1,
      dataOra: at('09:00'),
      dataOraSfarsit: at('09:30'),
      durataMin: 30,
      status: 'programata',
      consultatieId: null,
      creatDe: { id: 2, numeComplet: 'Recepție Test' },
    });
    const overlap = await http
      .post('/api/programari')
      .auth(admin, { type: 'bearer' })
      .send(booking('09:15'))
      .expect(409);
    expect(jsonBody(overlap).message).toBe('Medicul are deja o programare în intervalul ales.');
    const outside = await http
      .post('/api/programari')
      .auth(admin, { type: 'bearer' })
      .send(booking('08:00'))
      .expect(400);
    expect(jsonBody(outside).message).toBe(
      'Programarea trebuie să fie de luni până vineri, între 09:00 și 17:00.',
    );
    const past = await http
      .post('/api/programari')
      .auth(admin, { type: 'bearer' })
      .send({
        ...booking('09:00'),
        dataOra: clinicDateTime(businessDay(-1), '09:00').toISOString(),
      })
      .expect(400);
    expect(jsonBody(past).message).toBe('Programarea nu poate fi în trecut.');
    const invalidSlot = await http
      .post('/api/programari')
      .auth(admin, { type: 'bearer' })
      .send({ ...booking('11:00'), durataMin: 14 })
      .expect(400);
    expect(jsonBody(invalidSlot).message).toBe(
      'Ora și durata trebuie să fie multipli de 15 minute.',
    );
    const adjacent = await http
      .post('/api/programari')
      .auth(admin, { type: 'bearer' })
      .send(booking('09:30'))
      .expect(201);
    await http
      .patch(`/api/programari/${id}`)
      .auth(receptie, { type: 'bearer' })
      .send({ motiv: 'Control actualizat' })
      .expect(200);
    await http
      .patch(`/api/programari/${id}`)
      .auth(admin, { type: 'bearer' })
      .send({ durataMin: 45 })
      .expect(409);
    await http
      .post(`/api/programari/${idOf(adjacent)}/anuleaza`)
      .auth(receptie, { type: 'bearer' })
      .expect(200);
    const resized = await http
      .patch(`/api/programari/${id}`)
      .auth(admin, { type: 'bearer' })
      .send({ durataMin: 45 })
      .expect(200);
    expect(jsonBody(resized).dataOraSfarsit).toBe(at('09:45'));
    const noShow = await http
      .post(`/api/programari/${id}/neprezentat`)
      .auth(receptie, { type: 'bearer' })
      .expect(409);
    expect(jsonBody(noShow).message).toBe('Tranziție de status nepermisă.');
    await http.post(`/api/programari/${id}/anuleaza`).auth(admin, { type: 'bearer' }).expect(200);
    const final = await http
      .patch(`/api/programari/${id}`)
      .auth(admin, { type: 'bearer' })
      .send({ motiv: 'Nu se modifică' })
      .expect(409);
    expect(jsonBody(final).message).toBe('Doar programările active pot fi modificate.');
    const slots = await http
      .get('/api/programari/intervale-libere')
      .auth(receptie, { type: 'bearer' })
      .query({ medicId: 1, data: day, durataMin: 30 })
      .expect(200);
    const available: unknown = slots.body;
    expect(available).toContainEqual({ start: at('09:00'), sfarsit: at('09:30') });
  });

  it('BR-15: marchează o programare istorică neprezentată, fără ceas falsificat', async () => {
    const start = clinicDateTime(businessDay(-1), '15:00');
    const appointment = await app
      .get(DataSource)
      .getRepository(Programare)
      .save({
        animalId: 1,
        medicId: 1,
        dataOra: start.toDate(),
        dataOraSfarsit: start.add(30, 'minute').toDate(),
        motiv: 'Fixture istoric e2e',
        status: 'programata',
        creatDeId: 1,
      });
    const result = await http
      .post(`/api/programari/${appointment.id}/neprezentat`)
      .auth(receptie, { type: 'bearer' })
      .expect(200);
    expect(jsonBody(result).status).toBe('neprezentat');
    await http
      .post(`/api/programari/${appointment.id}/anuleaza`)
      .auth(admin, { type: 'bearer' })
      .expect(409);
  });

  it('izolează calendarul medicului și interzice accesul la alt medic', async () => {
    const own = await http
      .post('/api/programari')
      .auth(admin, { type: 'bearer' })
      .send(booking('13:00'))
      .expect(201);
    const otherDoctor = await http
      .post('/api/medici')
      .auth(admin, { type: 'bearer' })
      .send({ nume: 'Altul', prenume: 'Medic' })
      .expect(201);
    const other = await http
      .post('/api/programari')
      .auth(admin, { type: 'bearer' })
      .send({ ...booking('13:00'), medicId: idOf(otherDoctor) })
      .expect(201);
    const list = await http
      .get('/api/programari')
      .auth(medic, { type: 'bearer' })
      .query({ de: day, pana: day, medicId: idOf(otherDoctor) })
      .expect(200);
    const calendar: unknown = list.body;
    expect(calendar).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: idOf(own), medicId: 1 })]),
    );
    expect(calendar).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: idOf(other) })]),
    );
    await http
      .get(`/api/programari/${idOf(other)}`)
      .auth(medic, { type: 'bearer' })
      .expect(403);
    await http
      .post('/api/programari')
      .auth(medic, { type: 'bearer' })
      .send(booking('14:00'))
      .expect(403);
    await http
      .get('/api/programari/intervale-libere')
      .auth(medic, { type: 'bearer' })
      .query({ medicId: 1, data: day })
      .expect(403);
  });

  it('BR-20–35: parcurge programarea existentă, liniile, stocul și închiderea prin HTTP', async () => {
    const today = todayInClinic();
    const date = clinicDateTime(today).isoWeekday() > 5 ? businessDay(-1) : today;
    const start = clinicDateTime(date, '09:00');
    const appointment = await app
      .get(DataSource)
      .getRepository(Programare)
      .save({
        animalId: 1,
        medicId: 1,
        dataOra: start.toDate(),
        dataOraSfarsit: start.add(30, 'minute').toDate(),
        motiv: 'Programare existentă pentru fluxul clinic e2e',
        status: 'programata',
        creatDeId: 2,
      });
    await http
      .post('/api/consultatii')
      .auth(receptie, { type: 'bearer' })
      .send({ programareId: appointment.id })
      .expect(403);
    const created = await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ programareId: appointment.id })
      .expect(201);
    const id = idOf(created);
    const path = `/api/consultatii/${id}`;
    expect(Object.keys(jsonBody(created)).sort()).toEqual(
      [
        'id',
        'programareId',
        'dataOra',
        'greutateKg',
        'temperatura',
        'anamneza',
        'diagnostic',
        'recomandari',
        'inchisa',
        'dataInchiderii',
        'animal',
        'medic',
        'servicii',
        'prescriptii',
        'vaccinari',
        'totaluri',
        'facturaActiva',
        'poateModifica',
      ].sort(),
    );
    expect(jsonBody(created)).toMatchObject({
      programareId: appointment.id,
      inchisa: false,
      poateModifica: true,
      dataInchiderii: null,
      animal: { id: 1, dataNasterii: '2020-03-29' },
      medic: { id: 1 },
      totaluri: { servicii: 0, medicamente: 0, total: 0 },
      facturaActiva: null,
    });
    const openedAt = jsonBody(created).dataOra;
    assert.ok(typeof openedAt === 'string');
    expect(toClinicDate(openedAt)).toBe(todayInClinic());
    const bookingAfter = await http
      .get(`/api/programari/${appointment.id}`)
      .auth(medic, { type: 'bearer' })
      .expect(200);
    expect(jsonBody(bookingAfter)).toMatchObject({ status: 'efectuata', consultatieId: id });
    const duplicate = await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ programareId: appointment.id })
      .expect(409);
    expect(jsonBody(duplicate).message).toBe('Programarea are deja o consultație.');
    const invalidClose = await http
      .post(`${path}/inchide`)
      .auth(medic, { type: 'bearer' })
      .expect(400);
    expect(jsonBody(invalidClose).message).toBe(
      'Completați diagnosticul și adăugați cel puțin un serviciu înainte de închidere.',
    );
    for (const body of [
      { greutateKg: 0 },
      { greutateKg: 201 },
      { temperatura: 29.9 },
      { temperatura: 45.1 },
      { diagnostic: 'x'.repeat(5001) },
    ])
      await http.patch(path).auth(medic, { type: 'bearer' }).send(body).expect(400);
    const clinical = await http
      .patch(path)
      .auth(medic, { type: 'bearer' })
      .send({
        greutateKg: 12.5,
        temperatura: 38.5,
        anamneza: '  Control clinic  ',
        diagnostic: 'Diagnostic e2e',
        recomandari: '  Monitorizare  ',
      })
      .expect(200);
    expect(jsonBody(clinical)).toMatchObject({
      greutateKg: 12.5,
      temperatura: 38.5,
      anamneza: 'Control clinic',
      recomandari: 'Monitorizare',
    });
    await http.post(`${path}/inchide`).auth(medic, { type: 'bearer' }).expect(400);
    const service = await http
      .post(`${path}/servicii`)
      .auth(medic, { type: 'bearer' })
      .send({ serviciuId: 1 })
      .expect(201);
    expect(rowOf(service, 'servicii', 'serviciuId', 1)).toMatchObject({
      cantitate: 1,
      pretAplicat: 100,
      valoare: 100,
    });
    const serviceDuplicate = await http
      .post(`${path}/servicii`)
      .auth(medic, { type: 'bearer' })
      .send({ serviciuId: 1, cantitate: 2 })
      .expect(409);
    expect(jsonBody(serviceDuplicate).message).toBe(
      'Serviciul este deja adăugat; modificați cantitatea.',
    );
    const prescription = await http
      .post(`${path}/prescriptii`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 1, cantitate: 0.5, doza: '1 ml pe zi', eliberat: true })
      .expect(201);
    const prescriptionId = numericId(rowOf(prescription, 'prescriptii', 'medicamentId', 1).id);
    expect(rowOf(prescription, 'prescriptii', 'medicamentId', 1)).toMatchObject({
      cantitate: 0.5,
      pretAplicat: 20.15,
      valoare: 10.08,
      eliberat: true,
    });
    expect(await stockOf(1)).toBe(9.5);
    const secondHalf = await http
      .post(`${path}/prescriptii`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 1, cantitate: 0.5, doza: 'Doza de seară', eliberat: true })
      .expect(201);
    expect(jsonBody(secondHalf).totaluri).toEqual({
      servicii: 100,
      medicamente: 20.16,
      total: 120.16,
    });
    const secondHalfLine = rowsOf(secondHalf, 'prescriptii').find(
      (item) => item.id !== prescriptionId,
    );
    assert.ok(secondHalfLine);
    await http
      .delete(`${path}/prescriptii/${numericId(secondHalfLine.id)}`)
      .auth(medic, { type: 'bearer' })
      .expect(200);
    expect(await stockOf(1)).toBe(9.5);
    await http
      .patch('/api/servicii/1')
      .auth(admin, { type: 'bearer' })
      .send({ pret: 120 })
      .expect(200);
    await http
      .patch('/api/medicamente/1')
      .auth(admin, { type: 'bearer' })
      .send({ pretUnitar: 25 })
      .expect(200);
    const frozen = await http.get(path).auth(medic, { type: 'bearer' }).expect(200);
    expect(rowOf(frozen, 'servicii', 'serviciuId', 1).pretAplicat).toBe(100);
    expect(rowOf(frozen, 'prescriptii', 'medicamentId', 1).pretAplicat).toBe(20.15);
    expect(jsonBody(frozen).totaluri).toEqual({ servicii: 100, medicamente: 10.08, total: 110.08 });
    await http
      .patch('/api/servicii/1')
      .auth(admin, { type: 'bearer' })
      .send({ pret: 100 })
      .expect(200);
    await http
      .patch('/api/medicamente/1')
      .auth(admin, { type: 'bearer' })
      .send({ pretUnitar: 20.15 })
      .expect(200);
    const recipe = await http
      .post(`${path}/prescriptii`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 1, cantitate: 1000, doza: '1 ml pe zi', eliberat: false })
      .expect(201);
    const recipeLine = rowsOf(recipe, 'prescriptii').find((item) => item.eliberat === false);
    assert.ok(recipeLine);
    expect(recipeLine.valoare).toBe(0);
    expect(await stockOf(1)).toBe(9.5);
    await http
      .delete(`${path}/prescriptii/${numericId(recipeLine.id)}`)
      .auth(medic, { type: 'bearer' })
      .expect(200);
    expect(await stockOf(1)).toBe(9.5);
    await http
      .patch(`${path}/prescriptii/${prescriptionId}`)
      .auth(medic, { type: 'bearer' })
      .send({ cantitate: 1, eliberat: false })
      .expect(400);
    const edited = await http
      .patch(`${path}/prescriptii/${prescriptionId}`)
      .auth(medic, { type: 'bearer' })
      .send({ doza: '0,1 ml/kg pe zi', durataZile: 7, instructiuni: ' După masă ' })
      .expect(200);
    expect(rowOf(edited, 'prescriptii', 'medicamentId', 1)).toMatchObject({
      cantitate: 0.5,
      eliberat: true,
      doza: '0,1 ml/kg pe zi',
      durataZile: 7,
      instructiuni: 'După masă',
    });
    const vaccinePrescription = await http
      .post(`${path}/prescriptii`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 2, cantitate: 1, doza: '1 doză', eliberat: true })
      .expect(400);
    expect(jsonBody(vaccinePrescription).message).toBe(
      'Vaccinurile se înregistrează în secțiunea Vaccinări.',
    );
    expect(await stockOf(2)).toBe(5);
    const administration = toClinicDate(openedAt);
    const reminder = addClinicDays(administration, 30);
    const badReminder = await http
      .post(`${path}/vaccinari`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 2, dataRapel: administration })
      .expect(400);
    expect(jsonBody(badReminder).message).toBe(
      'Data rapelului trebuie să fie după data administrării.',
    );
    expect(await stockOf(2)).toBe(5);
    const vaccinated = await http
      .post(`${path}/vaccinari`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 2, dataRapel: reminder, serieLot: ' LOT-e2e ' })
      .expect(201);
    const vaccinationId = numericId(rowOf(vaccinated, 'vaccinari', 'medicamentId', 2).id);
    expect(rowOf(vaccinated, 'vaccinari', 'medicamentId', 2)).toMatchObject({
      animalId: 1,
      consultatieId: id,
      externa: false,
      dataAdministrarii: administration,
      dataRapel: reminder,
      serieLot: 'LOT-e2e',
    });
    expect(await stockOf(2)).toBe(4);
    expect(jsonBody(vaccinated).totaluri).toEqual({
      servicii: 100,
      medicamente: 10.08,
      total: 110.08,
    });
    const withVaccineService = await http
      .post(`${path}/servicii`)
      .auth(medic, { type: 'bearer' })
      .send({ serviciuId: 2, cantitate: 1 })
      .expect(201);
    expect(jsonBody(withVaccineService).totaluri).toEqual({
      servicii: 130,
      medicamente: 10.08,
      total: 140.08,
    });
    await http
      .patch(`/api/vaccinari/${vaccinationId}`)
      .auth(receptie, { type: 'bearer' })
      .send({ observatii: 'Nu se modifică' })
      .expect(403);
    const wrongDelete = await http
      .delete(`/api/vaccinari/${vaccinationId}`)
      .auth(admin, { type: 'bearer' })
      .expect(409);
    expect(jsonBody(wrongDelete).message).toBe(
      'Vaccinarea aparține unei consultații și se modifică din consultație.',
    );
    const closed = await http.post(`${path}/inchide`).auth(medic, { type: 'bearer' }).expect(200);
    expect(jsonBody(closed)).toMatchObject({ inchisa: true, poateModifica: false });
    expect(jsonBody(closed).dataInchiderii).toEqual(expect.stringMatching(/Z$/));
    for (const operation of [
      http.patch(path).send({ diagnostic: 'Nu se modifică' }),
      http.post(`${path}/servicii`).send({ serviciuId: 999999, cantitate: 1 }),
      http.delete(`${path}/prescriptii/${prescriptionId}`),
      http.delete(`${path}/vaccinari/${vaccinationId}`),
      http.patch(`/api/vaccinari/${vaccinationId}`).send({ observatii: 'Nu se modifică' }),
    ]) {
      const result = await operation.auth(medic, { type: 'bearer' }).expect(409);
      expect(jsonBody(result).message).toBe('Consultația este închisă.');
    }
    const reopened = await http
      .post(`${path}/redeschide`)
      .auth(medic, { type: 'bearer' })
      .expect(200);
    expect(jsonBody(reopened)).toMatchObject({
      inchisa: false,
      dataInchiderii: null,
      poateModifica: true,
    });
    await http
      .delete(`${path}/prescriptii/${prescriptionId}`)
      .auth(medic, { type: 'bearer' })
      .expect(200);
    await http
      .delete(`${path}/vaccinari/${vaccinationId}`)
      .auth(medic, { type: 'bearer' })
      .expect(200);
    expect(await stockOf(1)).toBe(10);
    expect(await stockOf(2)).toBe(5);
    await http
      .post(`${path}/prescriptii`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 1, cantitate: 0.5, doza: '1 ml pe zi', eliberat: true })
      .expect(201);
    await http
      .post(`${path}/vaccinari`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 2, dataRapel: reminder })
      .expect(201);
    const final = await http.post(`${path}/inchide`).auth(medic, { type: 'bearer' }).expect(200);
    expect(jsonBody(final).totaluri).toEqual({ servicii: 130, medicamente: 10.08, total: 140.08 });
  });

  it('BR-20–23: refuză ziua viitoare, forțează medicul urgenței și permite citirea celorlalte consultații', async () => {
    const future = await http
      .post('/api/programari')
      .auth(receptie, { type: 'bearer' })
      .send(booking('14:00'))
      .expect(201);
    const rejected = await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ programareId: idOf(future) })
      .expect(409);
    expect(jsonBody(rejected).message).toBe(
      'Consultația se poate deschide doar pentru o programare activă din ziua curentă sau anterioară.',
    );
    await http
      .post(`/api/programari/${idOf(future)}/anuleaza`)
      .auth(receptie, { type: 'bearer' })
      .expect(200);
    await http
      .post('/api/consultatii')
      .auth(admin, { type: 'bearer' })
      .send({ animalId: 1 })
      .expect(400);
    await http
      .post('/api/consultatii')
      .auth(admin, { type: 'bearer' })
      .send({ programareId: idOf(future), animalId: 1 })
      .expect(400);
    const doctor = await http
      .post('/api/medici')
      .auth(admin, { type: 'bearer' })
      .send({ nume: 'Clinic', prenume: 'Altul' })
      .expect(201);
    const doctorId = idOf(doctor);
    const forced = await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ animalId: 1, medicId: doctorId })
      .expect(201);
    expect(jsonBody(forced).medic).toMatchObject({ id: 1 });
    const other = await http
      .post('/api/consultatii')
      .auth(admin, { type: 'bearer' })
      .send({ animalId: 1, medicId: doctorId })
      .expect(201);
    const otherPath = `/api/consultatii/${idOf(other)}`;
    await http
      .patch(otherPath)
      .auth(admin, { type: 'bearer' })
      .send({ diagnostic: 'Control' })
      .expect(200);
    await http
      .post(`${otherPath}/servicii`)
      .auth(admin, { type: 'bearer' })
      .send({ serviciuId: 1 })
      .expect(201);
    await http.post(`${otherPath}/inchide`).auth(admin, { type: 'bearer' }).expect(200);
    const read = await http.get(otherPath).auth(medic, { type: 'bearer' }).expect(200);
    expect(jsonBody(read)).toMatchObject({ inchisa: true, poateModifica: false });
    const forbidden = await http
      .patch(otherPath)
      .auth(medic, { type: 'bearer' })
      .send({ diagnostic: 'Nu se modifică' })
      .expect(403);
    expect(jsonBody(forbidden).message).toBe('Puteți modifica doar consultațiile proprii.');
    const list = await http
      .get('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .query({ medicId: doctorId })
      .expect(200);
    expect(rowsOf(list, 'items')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: idOf(other),
          medic: { id: doctorId, nume: 'Clinic', prenume: 'Altul' },
        }),
      ]),
    );
  });

  it('BR-29: stocul insuficient revine integral și două eliberări concurente nu supravând', async () => {
    const created = await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ animalId: 1 })
      .expect(201);
    const path = `/api/consultatii/${idOf(created)}`;
    const before = await stockOf(1);
    const insufficient = await http
      .post(`${path}/prescriptii`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 1, cantitate: 1000, doza: '1 ml pe zi', eliberat: true })
      .expect(409);
    const formatted = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 2 }).format(before);
    expect(jsonBody(insufficient).message).toBe(
      `Stoc insuficient pentru Meloxicam Test: disponibil ${formatted} ml.`,
    );
    expect(await stockOf(1)).toBe(before);
    const unchanged = await http.get(path).auth(medic, { type: 'bearer' }).expect(200);
    expect(rowsOf(unchanged, 'prescriptii')).toHaveLength(0);
    const second = await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ animalId: 1 })
      .expect(201);
    const medicine = await http
      .post('/api/medicamente')
      .auth(admin, { type: 'bearer' })
      .send({
        denumire: 'Concurență F6 e2e',
        unitateMasura: 'ml100',
        pretUnitar: 20.15,
        stocCurent: 1,
        esteVaccin: false,
      })
      .expect(201);
    const medicineId = idOf(medicine);
    const responses = await Promise.all(
      [idOf(created), idOf(second)].map((id) =>
        http
          .post(`/api/consultatii/${id}/prescriptii`)
          .auth(medic, { type: 'bearer' })
          .send({ medicamentId: medicineId, cantitate: 0.75, doza: '1 ml pe zi', eliberat: true }),
      ),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await stockOf(medicineId)).toBe(0.25);
    const winner = responses.find((response) => response.status === 201);
    assert.ok(winner);
    const lineId = numericId(rowOf(winner, 'prescriptii', 'medicamentId', medicineId).id);
    const deletePath = `/api/consultatii/${idOf(winner)}/prescriptii/${lineId}`;
    await http.delete(deletePath).auth(medic, { type: 'bearer' }).expect(200);
    expect(await stockOf(medicineId)).toBe(1);
    await http.delete(deletePath).auth(medic, { type: 'bearer' }).expect(404);
    expect(await stockOf(medicineId)).toBe(1);
  });

  it('BR-26: o factură activă împiedică redeschiderea sub același lock al consultației', async () => {
    const created = await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ animalId: 1 })
      .expect(201);
    const path = `/api/consultatii/${idOf(created)}`;
    await http
      .patch(path)
      .auth(medic, { type: 'bearer' })
      .send({ diagnostic: 'Control' })
      .expect(200);
    await http
      .post(`${path}/servicii`)
      .auth(medic, { type: 'bearer' })
      .send({ serviciuId: 1 })
      .expect(201);
    const closed = await http.post(`${path}/inchide`).auth(medic, { type: 'bearer' }).expect(200);
    const total = objectValue(jsonBody(closed).totaluri).total;
    assert.ok(typeof total === 'number');
    const repository = app.get(DataSource).getRepository(Factura);
    const invoice = await repository.save({
      consultatieId: idOf(created),
      numar: `VC-${todayInClinic().slice(0, 4)}-999999`,
      total,
      status: 'emisa',
    });
    try {
      const blocked = await http
        .post(`${path}/redeschide`)
        .auth(medic, { type: 'bearer' })
        .expect(409);
      expect(jsonBody(blocked).message).toBe(
        'Consultația are o factură activă. Factura trebuie anulată înainte de redeschidere.',
      );
      const read = await http.get(path).auth(receptie, { type: 'bearer' }).expect(200);
      expect(jsonBody(read)).toMatchObject({
        inchisa: true,
        poateModifica: false,
        facturaActiva: { id: invoice.id, status: 'emisa', total },
      });
    } finally {
      await repository.delete(invoice.id);
    }
  });

  it('BR-40–45: emite, încasează, descarcă PDF, anulează și refacturează prin HTTP', async () => {
    const created = await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ animalId: 1 })
      .expect(201);
    const consultatieId = idOf(created);
    const path = `/api/consultatii/${consultatieId}`;
    await http
      .patch(path)
      .auth(medic, { type: 'bearer' })
      .send({ diagnostic: 'Facturare' })
      .expect(200);
    await http
      .post(`${path}/servicii`)
      .auth(medic, { type: 'bearer' })
      .send({ serviciuId: 1 })
      .expect(201);
    await http
      .post(`${path}/prescriptii`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 1, cantitate: 0.5, doza: '1 ml pe zi', eliberat: true })
      .expect(201);
    await http
      .post(`${path}/prescriptii`)
      .auth(medic, { type: 'bearer' })
      .send({ medicamentId: 1, cantitate: 3, doza: 'Rețetă', eliberat: false })
      .expect(201);
    const open = await http
      .post('/api/facturi')
      .auth(receptie, { type: 'bearer' })
      .send({ consultatieId })
      .expect(409);
    expect(jsonBody(open).message).toBe(
      'Factura se emite doar pentru o consultație închisă, fără altă factură activă.',
    );
    await http.post(`${path}/inchide`).auth(medic, { type: 'bearer' }).expect(200);
    const pending = await http
      .get('/api/facturi/de-emis')
      .auth(receptie, { type: 'bearer' })
      .expect(200);
    expect((pending.body as { id: number }[]).some((row) => row.id === consultatieId)).toBe(true);
    const stock = await stockOf(1);
    await http
      .post('/api/facturi')
      .auth(medic, { type: 'bearer' })
      .send({ consultatieId })
      .expect(403);
    const issued = await http
      .post('/api/facturi')
      .auth(receptie, { type: 'bearer' })
      .send({ consultatieId })
      .expect(201);
    const invoiceId = idOf(issued);
    const invoice = jsonBody(issued);
    expect(invoice).toMatchObject({
      total: 110.08,
      status: 'emisa',
      consultatieId,
      motivAnulare: null,
    });
    expect(invoice.numar).toMatch(new RegExp(`^VC-${todayInClinic().slice(0, 4)}-\\d{6}$`));
    expect(rowsOf(issued, 'linii')).toEqual([
      {
        tip: 'serviciu',
        denumire: 'Consultație Test',
        cantitate: 1,
        unitate: 'buc',
        pretUnitar: 100,
        valoare: 100,
      },
      {
        tip: 'medicament',
        denumire: 'Meloxicam Test',
        cantitate: 0.5,
        unitate: 'ml',
        pretUnitar: 20.15,
        valoare: 10.08,
      },
    ]);
    expect(await stockOf(1)).toBe(stock);
    await http
      .post('/api/facturi')
      .auth(receptie, { type: 'bearer' })
      .send({ consultatieId })
      .expect(409);
    await http.post(`${path}/redeschide`).auth(medic, { type: 'bearer' }).expect(409);
    const beforePayment = await incasari();
    const paid = await http
      .post(`/api/facturi/${invoiceId}/plateste`)
      .auth(receptie, { type: 'bearer' })
      .send({ metodaPlata: 'card' })
      .expect(200);
    expect(jsonBody(paid)).toMatchObject({ status: 'platita', metodaPlata: 'card' });
    const again = await http
      .post(`/api/facturi/${invoiceId}/plateste`)
      .auth(receptie, { type: 'bearer' })
      .send({ metodaPlata: 'numerar' })
      .expect(409);
    expect(jsonBody(again).message).toBe('Tranziție de status nepermisă.');
    // BRIEF §8.2: plata apare în R3; Σ peLuni = totalIncasat (docs/RAPOARTE.md, R3).
    const afterPayment = await incasari();
    expect(afterPayment.totalIncasat).toBeCloseTo(beforePayment.totalIncasat + 110.08, 2);
    expect(afterPayment.nrFacturi).toBe(beforePayment.nrFacturi + 1);
    expect(afterPayment.luni).toHaveLength(6);
    expect(cents(afterPayment.luni)).toBe(afterPayment.totalIncasat);
    expect(cents(afterPayment.medici)).toBe(afterPayment.totalIncasat);
    expect(cents(Object.values(afterPayment.categorii))).toBe(afterPayment.totalIncasat);
    expect(afterPayment.card).toBeCloseTo(beforePayment.card + 110.08, 2);
    expect(afterPayment.categorii.consultatie).toBeCloseTo(
      (beforePayment.categorii.consultatie ?? 0) + 100,
      2,
    );
    expect(afterPayment.categorii.medicamente).toBeCloseTo(
      (beforePayment.categorii.medicamente ?? 0) + 10.08,
      2,
    );
    const list = await http
      .get(
        `/api/facturi?search=${encodeURIComponent(String(invoice.numar))}&status=platita&status=emisa`,
      )
      .auth(medic, { type: 'bearer' })
      .expect(200);
    expect(jsonBody(list)).toMatchObject({
      total: 1,
      sumar: { totalEmise: 0, totalPlatite: 110.08 },
    });
    const pdf = await http
      .get(`/api/facturi/${invoiceId}/pdf`)
      .auth(medic, { type: 'bearer' })
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.headers['content-disposition']).toBe(
      `attachment; filename="Factura-${String(invoice.numar)}.pdf"`,
    );
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    await http
      .post(`/api/facturi/${invoiceId}/anuleaza`)
      .auth(receptie, { type: 'bearer' })
      .send({ motiv: 'Date greșite' })
      .expect(403);
    const cancelled = await http
      .post(`/api/facturi/${invoiceId}/anuleaza`)
      .auth(admin, { type: 'bearer' })
      .send({ motiv: '  Date greșite  ' })
      .expect(200);
    expect(jsonBody(cancelled)).toMatchObject({ status: 'anulata', motivAnulare: 'Date greșite' });
    const afterCancel = await incasari();
    expect(afterCancel.totalIncasat).toBe(beforePayment.totalIncasat);
    expect(afterCancel.nrFacturi).toBe(beforePayment.nrFacturi);
    await http.post(`${path}/redeschide`).auth(medic, { type: 'bearer' }).expect(200);
    const unchanged = jsonBody(
      await http.get(`/api/facturi/${invoiceId}`).auth(admin, { type: 'bearer' }).expect(200),
    );
    expect(unchanged.linii).toHaveLength(2);
    await http
      .post(`${path}/servicii`)
      .auth(medic, { type: 'bearer' })
      .send({ serviciuId: 2 })
      .expect(201);
    await http.post(`${path}/inchide`).auth(medic, { type: 'bearer' }).expect(200);
    const reissued = await http
      .post('/api/facturi')
      .auth(admin, { type: 'bearer' })
      .send({ consultatieId })
      .expect(201);
    const sequence = (value: unknown) => Number(String(value).slice(-6));
    expect(sequence(jsonBody(reissued).numar)).toBe(sequence(invoice.numar) + 1);
    const newTotal = jsonBody(reissued).total;
    assert.ok(typeof newTotal === 'number' && newTotal > 110.08);
    const sumOf = (lines: unknown) =>
      (lines as Array<{ valoare: number }>).reduce((sum, line) => sum + line.valoare, 0);
    expect(sumOf(jsonBody(reissued).linii)).toBeCloseTo(newTotal, 2);
    // BR-44: the cancelled invoice keeps its frozen total and no longer shows the edited lines.
    const old = jsonBody(
      await http.get(`/api/facturi/${invoiceId}`).auth(admin, { type: 'bearer' }).expect(200),
    );
    expect(old).toMatchObject({ status: 'anulata', total: 110.08, linii: [] });
    await http
      .get(`/api/facturi/${invoiceId}/pdf`)
      .auth(admin, { type: 'bearer' })
      .expect(200)
      .expect('Content-Type', 'application/pdf');
  });

  it('tabloul de bord diferențiază conținutul pe roluri', async () => {
    await http.get('/api/rapoarte/tablou-de-bord').expect(401);
    const [a, r, m] = await Promise.all(
      [admin, receptie, medic].map(async (token) =>
        jsonBody(
          await http
            .get('/api/rapoarte/tablou-de-bord')
            .auth(token, { type: 'bearer' })
            .expect(200),
        ),
      ),
    );
    expect(a.rol).toBe('admin');
    expect(a.incasariUltimele6Luni).toHaveLength(6);
    expect(a.indicatori).toEqual(
      expect.objectContaining({
        incasariLunaCurenta: expect.any(Number) as unknown,
        incasariLunaAnterioara: expect.any(Number) as unknown,
      }),
    );
    expect(r.rol).toBe('receptie');
    expect(r.consultatiiDeschise).toEqual([]);
    expect(r.incasariUltimele6Luni).toBeNull();
    expect(r.indicatori).toEqual(
      expect.objectContaining({ incasariLunaCurenta: null, incasariLunaAnterioara: null }),
    );
    expect(m.rol).toBe('medic');
    expect(m.incasariUltimele6Luni).toBeNull();
    for (const item of [m.programariAzi, m.consultatiiDeschise].flat() as Array<{
      medicId?: number;
      medic?: { id: number };
    }>)
      expect(item.medicId ?? item.medic?.id).toBe(1);
  });

  it('R1–R6: rapoartele respectă rolurile, perioadele și contractele', async () => {
    const get = (path: string, token: string, status: number) =>
      http.get(`/api/rapoarte/${path}`).auth(token, { type: 'bearer' }).expect(status);
    await http.get('/api/rapoarte/rapeluri').expect(401);
    for (const path of ['incasari', 'ocupare', 'specii']) await get(path, receptie, 403);
    for (const path of ['incasari', 'ocupare']) await get(path, medic, 403);
    for (const path of ['rapeluri', 'stoc', 'fisa-pacient/1']) await get(path, receptie, 200);
    for (const path of ['rapeluri', 'stoc', 'specii', 'fisa-pacient/1'])
      await get(path, medic, 200);

    const reversed = await get('incasari?de=2026-05-02&pana=2026-05-01', admin, 400);
    expect(jsonBody(reversed).message).toBe('Data de sfârșit trebuie să fie după data de început.');
    const tooLong = await get('specii?de=2024-01-01&pana=2025-01-01', admin, 400);
    expect(jsonBody(tooLong).message).toBe('Perioada maximă este de un an.');
    await get('specii?de=2024-01-01&pana=2024-12-31', admin, 200);
    const horizon = await get('rapeluri?zile=0', receptie, 400);
    expect(objectValue(jsonBody(horizon).errors).zile).toBe(
      'Orizontul trebuie să fie între 1 și 365 de zile.',
    );
    const missing = await get('fisa-pacient/999999', admin, 404);
    expect(jsonBody(missing).message).toBe('Animalul nu a fost găsit.');
    const overflow = await get('fisa-pacient/99999999999', admin, 400);
    expect(jsonBody(overflow).message).toBe('Identificator invalid.');

    const fisa = jsonBody(await get('fisa-pacient/1', medic, 200));
    expect(objectValue(fisa.animal)).toMatchObject({ id: 1, nume: 'Rex Test', specie: 'Câine' });
    expect(objectValue(fisa.proprietar)).toMatchObject({ id: 1, nrAnimale: 1 });
    const consultatii = fisa.consultatii as Array<{ dataOra: string }>;
    const sumar = objectValue(fisa.sumar);
    expect(sumar.nrConsultatii).toBe(consultatii.length);
    expect(consultatii.length).toBeGreaterThan(0);
    expect(sumar.ultimaConsultatie).toBe(consultatii[0].dataOra);
    expect([...consultatii].sort((a, b) => b.dataOra.localeCompare(a.dataOra))).toEqual(
      consultatii,
    );
    expect(sumar.nrProgramariViitoare).toBe((fisa.programariViitoare as unknown[]).length);
    const pdf = await http
      .get('/api/rapoarte/fisa-pacient/1/pdf')
      .auth(receptie, { type: 'bearer' })
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.headers['content-disposition']).toBe(
      `attachment; filename="Fisa-Rex-Test-${todayInClinic()}.pdf"`,
    );
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');

    const rapeluri = jsonBody(await get('rapeluri?zile=365', receptie, 200));
    expect(objectValue(rapeluri.sumar).total).toBe((rapeluri.items as unknown[]).length);

    const ocupare = await get('ocupare', admin, 200);
    expect(typeof jsonBody(ocupare).zileLucratoare).toBe('number');
    expect(rowOf(ocupare, 'medici', 'medicId', 1)).toEqual(
      expect.objectContaining({ total: expect.any(Number) as unknown }),
    );
    for (const row of rowsOf(ocupare, 'peZileSaptamana'))
      expect(row.ziSaptamana).toBeGreaterThanOrEqual(1);
    const filtered = await get('ocupare?medicId=1', admin, 200);
    expect(rowsOf(filtered, 'medici').map((row) => row.medicId)).toEqual([1]);

    const stoc = await get('stoc', medic, 200);
    const stocSumar = objectValue(jsonBody(stoc).sumar);
    expect(Number(stocSumar.critic) + Number(stocSumar.atentie) + Number(stocSumar.ok)).toBe(
      rowsOf(stoc, 'items').length,
    );
    const vaccines = await get('stoc?esteVaccin=true', medic, 200);
    expect(rowsOf(vaccines, 'items').every((row) => row.esteVaccin === true)).toBe(true);
    expect(jsonBody(vaccines).sumar).toEqual(stocSumar);

    const specii = await get('specii', medic, 200);
    expect(jsonBody(specii).totalConsultatii).toBe(
      rowsOf(specii, 'specii').reduce((sum, row) => sum + Number(row.consultatii), 0),
    );
    expect(rowsOf(specii, 'specii').map((row) => row.specie)).toEqual(
      expect.arrayContaining(['Câine', 'Pisică']),
    );
  });

  it('BR-32–33: registrul extern păstrează zilele text și nu modifică stocul', async () => {
    const before = await stockOf(2);
    const date = addClinicDays(todayInClinic(), -7);
    const body = {
      animalId: 1,
      medicamentId: 2,
      dataAdministrarii: date,
      dataRapel: addClinicDays(date, 30),
      serieLot: ' EXT-e2e ',
    };
    const future = await http
      .post('/api/vaccinari')
      .auth(receptie, { type: 'bearer' })
      .send({ ...body, dataAdministrarii: addClinicDays(todayInClinic(), 1), dataRapel: null })
      .expect(400);
    expect(jsonBody(future).statusCode).toBe(400);
    const invalid = await http
      .post('/api/vaccinari')
      .auth(receptie, { type: 'bearer' })
      .send({ ...body, dataRapel: date })
      .expect(400);
    expect(jsonBody(invalid).message).toBe(
      'Data rapelului trebuie să fie după data administrării.',
    );
    const external = await http
      .post('/api/vaccinari')
      .auth(receptie, { type: 'bearer' })
      .send(body)
      .expect(201);
    const id = idOf(external);
    expect(jsonBody(external)).toMatchObject({
      animalId: 1,
      medicamentId: 2,
      consultatieId: null,
      externa: true,
      dataAdministrarii: date,
      serieLot: 'EXT-e2e',
    });
    expect(await stockOf(2)).toBe(before);
    await http
      .patch('/api/medicamente/2')
      .auth(admin, { type: 'bearer' })
      .send({ activ: false })
      .expect(200);
    const updated = await http
      .patch(`/api/vaccinari/${id}`)
      .auth(receptie, { type: 'bearer' })
      .send({ dataRapel: null, serieLot: '', observatii: ' Clinica externă ' })
      .expect(200);
    expect(jsonBody(updated)).toMatchObject({
      dataAdministrarii: date,
      dataRapel: null,
      serieLot: null,
      observatii: 'Clinica externă',
    });
    await http
      .patch('/api/medicamente/2')
      .auth(admin, { type: 'bearer' })
      .send({ activ: true })
      .expect(200);
    await http
      .patch(`/api/vaccinari/${id}`)
      .auth(receptie, { type: 'bearer' })
      .send({ dataAdministrarii: todayInClinic() })
      .expect(400);
    await http.delete(`/api/vaccinari/${id}`).auth(medic, { type: 'bearer' }).expect(204);
    expect(await stockOf(2)).toBe(before);
    const registry = await http
      .get('/api/vaccinari')
      .auth(receptie, { type: 'bearer' })
      .query({ externa: true, animalId: 1 })
      .expect(200);
    expect(rowsOf(registry, 'items').some((item) => item.id === id)).toBe(false);
  });

  it('BR-27, BR-29, BR-31: calculează valori derivate mari și refuză atomic restituirea peste capacitatea stocului', async () => {
    const created = await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ animalId: 1 })
      .expect(201);
    const path = `/api/consultatii/${idOf(created)}`;
    const highPrice = await http
      .post('/api/medicamente')
      .auth(admin, { type: 'bearer' })
      .send({
        denumire: 'Valori derivate F6 e2e',
        unitateMasura: 'flacon',
        pretUnitar: 99_999_999.99,
        stocCurent: 1000,
        esteVaccin: false,
      })
      .expect(201);
    const highId = idOf(highPrice);
    const incomeBefore: unknown = await app
      .get(DataSource)
      .query('SELECT coalesce(sum(valoare),0)::text AS total FROM v_linii_venit');
    const high = await http
      .post(`${path}/prescriptii`)
      .auth(medic, { type: 'bearer' })
      .send({
        medicamentId: highId,
        cantitate: 1000,
        doza: 'Doză test numeric',
        eliberat: true,
      })
      .expect(201);
    const highLine = rowOf(high, 'prescriptii', 'medicamentId', highId);
    expect(highLine.valoare).toBe(99_999_999_990);
    expect(jsonBody(high).totaluri).toEqual({
      servicii: 0,
      medicamente: 99_999_999_990,
      total: 99_999_999_990,
    });
    expect(await stockOf(highId)).toBe(0);
    const incomeAfter: unknown = await app
      .get(DataSource)
      .query('SELECT coalesce(sum(valoare),0)::text AS total FROM v_linii_venit');
    expect(incomeAfter).toEqual(incomeBefore);
    await http
      .delete(`${path}/prescriptii/${numericId(highLine.id)}`)
      .auth(medic, { type: 'bearer' })
      .expect(200);
    expect(await stockOf(highId)).toBe(1000);
    for (const isVaccine of [false, true]) {
      const product = await http
        .post('/api/medicamente')
        .auth(admin, { type: 'bearer' })
        .send({
          denumire: `Restituire ${isVaccine ? 'vaccin' : 'prescripție'} F6 e2e`,
          unitateMasura: 'doză',
          pretUnitar: 1,
          stocCurent: 1,
          esteVaccin: isVaccine,
        })
        .expect(201);
      const productId = idOf(product);
      const section = isVaccine ? 'vaccinari' : 'prescriptii';
      const body = isVaccine
        ? { medicamentId: productId }
        : { medicamentId: productId, cantitate: 1, doza: '1 doză', eliberat: true };
      const added = await http
        .post(`${path}/${section}`)
        .auth(medic, { type: 'bearer' })
        .send(body)
        .expect(201);
      const lineId = numericId(rowOf(added, section, 'medicamentId', productId).id);
      await http
        .post(`/api/medicamente/${productId}/ajustare-stoc`)
        .auth(admin, { type: 'bearer' })
        .send({ stocNou: 99_999_999.99, motiv: 'Verificare limită numerică e2e' })
        .expect(200);
      await http.delete(`${path}/${section}/${lineId}`).auth(medic, { type: 'bearer' }).expect(400);
      expect(await stockOf(productId)).toBe(99_999_999.99);
      const unchanged = await http.get(path).auth(medic, { type: 'bearer' }).expect(200);
      expect(rowsOf(unchanged, section).some((item) => item.id === lineId)).toBe(true);
      await http
        .post(`/api/medicamente/${productId}/ajustare-stoc`)
        .auth(admin, { type: 'bearer' })
        .send({ stocNou: 0, motiv: 'Restabilire fixture pentru restituire e2e' })
        .expect(200);
      await http.delete(`${path}/${section}/${lineId}`).auth(medic, { type: 'bearer' }).expect(200);
      expect(await stockOf(productId)).toBe(1);
    }
  });

  it('BR-21, BR-27, BR-29: nu transformă câmpurile obligatorii nule sau lipsă în valori implicite', async () => {
    await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ programareId: null, animalId: 1 })
      .expect(400);
    const created = await http
      .post('/api/consultatii')
      .auth(medic, { type: 'bearer' })
      .send({ animalId: 1 })
      .expect(201);
    const path = `/api/consultatii/${idOf(created)}`;
    await http
      .post(`${path}/servicii`)
      .auth(medic, { type: 'bearer' })
      .send({ serviciuId: 1, cantitate: null })
      .expect(400);
    const medicine = await http
      .post('/api/medicamente')
      .auth(admin, { type: 'bearer' })
      .send({
        denumire: 'Validare strictă F6 e2e',
        unitateMasura: 'ml',
        pretUnitar: 1,
        stocCurent: 2,
        esteVaccin: false,
      })
      .expect(201);
    const body = {
      medicamentId: idOf(medicine),
      cantitate: 1,
      doza: 'Doză completă',
      eliberat: true,
    };
    for (const invalid of [
      { cantitate: null },
      { cantitate: 0 },
      { cantitate: 0.001 },
      { cantitate: 1000.01 },
      { doza: null },
      { eliberat: null },
      { eliberat: undefined },
    ]) {
      await http
        .post(`${path}/prescriptii`)
        .auth(medic, { type: 'bearer' })
        .send({ ...body, ...invalid })
        .expect(400);
    }
    expect(await stockOf(idOf(medicine))).toBe(2);
    const unchanged = await http.get(path).auth(medic, { type: 'bearer' }).expect(200);
    expect(rowsOf(unchanged, 'servicii')).toHaveLength(0);
    expect(rowsOf(unchanged, 'prescriptii')).toHaveLength(0);
  });

  it('BR-20, BR-21: păstrează programarea istorică pe referințe inactive, fără a permite o urgență nouă', async () => {
    const owner = await http
      .post('/api/proprietari')
      .auth(admin, { type: 'bearer' })
      .send({ nume: 'Istoric', prenume: 'Șase', telefon: '0722999666' })
      .expect(201);
    const animal = await http
      .post('/api/animale')
      .auth(admin, { type: 'bearer' })
      .send({ proprietarId: idOf(owner), specieId: 1, nume: 'Istoric F6', sex: 'M' })
      .expect(201);
    const doctor = await http
      .post('/api/medici')
      .auth(admin, { type: 'bearer' })
      .send({ nume: 'Istoric', prenume: 'Șase' })
      .expect(201);
    const past = businessDay(-1);
    const appointment = await app
      .get(DataSource)
      .getRepository(Programare)
      .save({
        animalId: idOf(animal),
        medicId: idOf(doctor),
        dataOra: clinicDateTime(past, '09:00').toDate(),
        dataOraSfarsit: clinicDateTime(past, '09:30').toDate(),
        motiv: 'Programare istorică e2e',
        status: 'programata',
        creatDeId: 1,
      });
    for (const [resource, id] of [
      ['medici', idOf(doctor)],
      ['animale', idOf(animal)],
      ['proprietari', idOf(owner)],
    ]) {
      await http
        .patch(`/api/${resource}/${id}`)
        .auth(admin, { type: 'bearer' })
        .send({ activ: false })
        .expect(200);
    }
    const opened = await http
      .post('/api/consultatii')
      .auth(admin, { type: 'bearer' })
      .send({ programareId: appointment.id })
      .expect(201);
    expect(jsonBody(opened)).toMatchObject({
      programareId: appointment.id,
      animal: { id: idOf(animal), activ: false },
      medic: { id: idOf(doctor) },
      poateModifica: true,
    });
    const openedAt = jsonBody(opened).dataOra;
    assert.ok(typeof openedAt === 'string');
    expect(toClinicDate(openedAt)).toBe(todayInClinic());
    const path = `/api/consultatii/${idOf(opened)}`;
    await http
      .patch(path)
      .auth(admin, { type: 'bearer' })
      .send({ diagnostic: 'Închidere istorică' })
      .expect(200);
    await http
      .post(`${path}/servicii`)
      .auth(admin, { type: 'bearer' })
      .send({ serviciuId: 1 })
      .expect(201);
    await http.post(`${path}/inchide`).auth(admin, { type: 'bearer' }).expect(200);
    await http
      .post('/api/consultatii')
      .auth(admin, { type: 'bearer' })
      .send({ animalId: idOf(animal), medicId: idOf(doctor) })
      .expect(400);
  });

  it('BR-31, BR-32, BR-35: folosește ziua RO a consultației istorice și golește explicit câmpurile clinice opționale', async () => {
    const vaccine = await http
      .post('/api/medicamente')
      .auth(admin, { type: 'bearer' })
      .send({
        denumire: 'Vaccin zi clinică RO',
        unitateMasura: 'doză',
        pretUnitar: 1,
        stocCurent: 2,
        esteVaccin: true,
      })
      .expect(201);
    const opened = await http
      .post('/api/consultatii')
      .auth(admin, { type: 'bearer' })
      .send({ animalId: 1, medicId: 1 })
      .expect(201);
    const id = idOf(opened);
    const path = `/api/consultatii/${id}`;
    const administration = '2026-03-29';
    await app
      .get(DataSource)
      .getRepository(Consultatie)
      .update(id, { dataOra: clinicDateTime(administration, '00:30').toDate() });
    await http
      .patch(path)
      .auth(admin, { type: 'bearer' })
      .send({
        greutateKg: 7.25,
        temperatura: 38.2,
        anamneza: 'Control istoric',
        diagnostic: 'Diagnostic temporar',
        recomandari: 'Monitorizare',
      })
      .expect(200);
    const cleared = await http
      .patch(path)
      .auth(admin, { type: 'bearer' })
      .send({
        greutateKg: null,
        temperatura: null,
        anamneza: null,
        diagnostic: null,
        recomandari: null,
      })
      .expect(200);
    expect(jsonBody(cleared)).toMatchObject({
      greutateKg: null,
      temperatura: null,
      anamneza: null,
      diagnostic: null,
      recomandari: null,
    });
    const added = await http
      .post(`${path}/vaccinari`)
      .auth(admin, { type: 'bearer' })
      .send({ medicamentId: idOf(vaccine), dataRapel: '2026-03-30' })
      .expect(201);
    const vaccination = rowOf(added, 'vaccinari', 'medicamentId', idOf(vaccine));
    expect(vaccination).toMatchObject({
      dataAdministrarii: administration,
      dataRapel: '2026-03-30',
      externa: false,
    });
    const list = await http
      .get(
        `/api/vaccinari?de=${administration}&pana=${administration}&medicamentId=${idOf(vaccine)}`,
      )
      .auth(receptie, { type: 'bearer' })
      .expect(200);
    expect(rowsOf(list, 'items').map((item) => item.id)).toContain(vaccination.id);
    const consultationList = await http
      .get(`/api/consultatii?de=${administration}&pana=${administration}&animalId=1`)
      .auth(receptie, { type: 'bearer' })
      .expect(200);
    expect(rowsOf(consultationList, 'items').map((item) => item.id)).toContain(id);
    expect(await stockOf(idOf(vaccine))).toBe(1);
    await http
      .delete(`${path}/vaccinari/${numericId(vaccination.id)}`)
      .auth(admin, { type: 'bearer' })
      .expect(200);
    expect(await stockOf(idOf(vaccine))).toBe(2);
  });
});
