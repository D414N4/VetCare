import './setup';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import request, { type Response } from 'supertest';
import { DataSource } from 'typeorm';
import { addClinicDays, clinicDateTime, todayInClinic } from '../src/common/time';
import { Programare } from '../src/modules/programari/programare.entity';
import { createTestApp, validateTestDatabase } from './setup';

function jsonBody(response: Response): Record<string, unknown> {
  const body: unknown = response.body;
  assert.ok(body !== null && typeof body === 'object' && !Array.isArray(body));
  return body as Record<string, unknown>;
}

function idOf(response: Response): number {
  const id = jsonBody(response).id;
  assert.ok(typeof id === 'number' && Number.isInteger(id));
  return id;
}

function businessDay(offset: number): string {
  let date = addClinicDays(todayInClinic(), offset);
  const direction = offset < 0 ? -1 : 1;
  while (clinicDateTime(date).isoWeekday() > 5) date = addClinicDays(date, direction);
  return date;
}

describe('API reală — seed minimal și programări F5', () => {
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
});
