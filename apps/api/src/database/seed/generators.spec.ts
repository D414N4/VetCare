import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { compare, getRounds } from 'bcrypt';
import { clinicTime, dayjs, toClinicDate } from '../../common/time';
import { DEMO_ACCOUNTS, MEDICINES, SERVICES, SPECIES } from './data/catalogs';
import { FEMALE_NAMES, LAST_NAMES, MALE_NAMES, PET_NAMES } from './data/names';
import { REASONS } from './data/reasons';
import type { SeedData } from './types';
import { SEED_LIMITS } from './verification';

type JsonValue<T> = T extends Date
  ? string
  : T extends (infer Item)[]
    ? JsonValue<Item>[]
    : T extends object
      ? { [Key in keyof T]: JsonValue<T[Key]> }
      : T;

interface ProbeSummary {
  today: string;
  weekday: boolean;
  counts: Record<string, number>;
  todayAppointments: number;
  openConsultations: number;
  upcoming: number;
  overdue: number;
}

interface GeneratorProbe {
  data: JsonValue<SeedData>;
  firstDigest: string;
  secondDigest: string;
  summaries: ProbeSummary[];
}

const probeProgram = `
const { createHash } = require('node:crypto');
const { generateSeedData } = require('./src/database/seed/generate');
const { clinicDay, isWorkingDay, shiftDay } = require('./src/database/seed/context');
const digest = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
function summarize(data, today) {
  const owners = new Map(data.proprietari.map(row => [row.id, row]));
  const animals = new Map(data.animale.map(row => [row.id, row]));
  const latest = new Map();
  for (const vaccination of data.vaccinari) {
    const animal = animals.get(vaccination.animalId);
    if (!animal.activ || !owners.get(animal.proprietarId).activ) continue;
    const key = animal.id + ':' + vaccination.medicamentId;
    const previous = latest.get(key);
    if (!previous || vaccination.dataAdministrarii > previous.dataAdministrarii ||
        (vaccination.dataAdministrarii === previous.dataAdministrarii && vaccination.id > previous.id)) {
      latest.set(key, vaccination);
    }
  }
  return {
    today,
    weekday: isWorkingDay(today),
    counts: Object.fromEntries(Object.entries(data).map(([key, rows]) => [key, rows.length])),
    todayAppointments: data.programari.filter(row => clinicDay(row.dataOra) === today).length,
    openConsultations: data.consultatii.filter(row => !row.inchisa).length,
    upcoming: [...latest.values()].filter(row =>
      row.dataRapel >= today && row.dataRapel <= shiftDay(today, 30)).length,
    overdue: [...latest.values()].filter(row =>
      row.dataRapel >= shiftDay(today, -90) && row.dataRapel < today).length,
  };
}
(async () => {
  const data = await generateSeedData(new Date('2026-11-10T00:01:00+02:00'));
  const repeated = await generateSeedData(new Date('2026-11-10T23:59:00+02:00'));
  const summaries = [summarize(data, '2026-11-10')];
  for (const date of ['2026-03-30', '2026-11-07', '2027-01-04']) {
    const generated = await generateSeedData(new Date(date + 'T12:00:00+02:00'));
    summaries.push(summarize(generated, date));
  }
  process.stdout.write(JSON.stringify({
    data, firstDigest: digest(data), secondDigest: digest(repeated), summaries,
  }));
})().catch(error => {
  process.stderr.write(error.stack + '\\n');
  process.exitCode = 1;
});
`;

describe('Generatoarele deterministe F1', () => {
  let probe: GeneratorProbe;

  beforeAll(() => {
    // Faker 10 este ESM; un proces Node separat folosește loaderul nativ, nu loaderul CJS al Jest.
    const output = execFileSync(
      process.execPath,
      ['-r', 'ts-node/register/transpile-only', '-e', probeProgram],
      {
        cwd: resolve(__dirname, '../../..'),
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
        timeout: 90_000,
        env: { ...process.env, TS_NODE_PROJECT: 'tsconfig.json' },
      },
    );
    probe = JSON.parse(output) as GeneratorProbe;
  }, 100_000);

  it('păstrează toate datele identice în aceeași zi, indiferent de ora sau fusul procesului', () => {
    expect(probe.firstDigest).toBe(probe.secondDigest);
    expect(LAST_NAMES.length).toBeGreaterThanOrEqual(60);
    expect(FEMALE_NAMES).toHaveLength(30);
    expect(MALE_NAMES).toHaveLength(30);
    expect(PET_NAMES.length).toBeGreaterThanOrEqual(80);
  });

  it.each(['2026-11-10', '2026-03-30', '2026-11-07', '2027-01-04'])(
    'respectă exact §9 la %s, inclusiv în weekend, la DST și la schimbarea anului',
    (today) => {
      const summary = probe.summaries.find((row) => row.today === today)!;
      const countMetrics = new Set([
        'proprietari',
        'animale',
        'programari',
        'consultatii',
        'serviciiPrestate',
        'prescriptii',
        'vaccinari',
        'facturi',
      ]);
      for (const limit of SEED_LIMITS.filter((limit) => countMetrics.has(limit.metric))) {
        expect(summary.counts[limit.metric]).toBeGreaterThanOrEqual(limit.min);
        if ('max' in limit) {
          expect(summary.counts[limit.metric]).toBeLessThanOrEqual(limit.max);
        }
      }
      expect(summary.upcoming).toBeGreaterThanOrEqual(25);
      expect(summary.overdue).toBeGreaterThanOrEqual(5);
      expect(summary.todayAppointments).toBeGreaterThanOrEqual(summary.weekday ? 10 : 0);
      expect(summary.openConsultations).toBeGreaterThanOrEqual(summary.weekday ? 1 : 0);
      if (!summary.weekday) {
        expect(summary.todayAppointments).toBe(0);
        expect(summary.openConsultations).toBe(0);
      }
    },
  );

  it('păstrează toate cataloagele nominale, prețurile și ponderile motivelor', () => {
    expect(probe.data.specii.map((row) => row.denumire)).toEqual(
      SPECIES.map((row) => row.denumire),
    );
    expect(
      probe.data.servicii.map((row) => [row.denumire, row.categorie, row.pret, row.durataMin]),
    ).toEqual(SERVICES);
    expect(
      probe.data.medicamente.map((row) => [
        row.denumire,
        row.esteVaccin,
        row.forma,
        row.unitateMasura,
        row.pretUnitar,
        row.stocMinim,
      ]),
    ).toEqual(MEDICINES.map((row) => row.slice(0, 6)));
    for (const reason of REASONS) {
      const count = probe.data.programari.filter((row) => row.motiv === reason.motiv).length;
      expect(Math.abs(count / probe.data.programari.length - reason.weight / 100)).toBeLessThan(
        0.025,
      );
    }
  });

  it('BR-01, BR-02, BR-03: proprietari și animale valide, fără microcipuri duplicate', () => {
    const { animale, proprietari } = probe.data;
    const owners = new Set(proprietari.map((row) => row.id));
    expect(new Set(proprietari.map((row) => row.telefon)).size).toBe(300);
    const perOwner = new Map<number, number>();
    for (const animal of animale) {
      expect(owners.has(animal.proprietarId)).toBe(true);
      expect(animal.dataNasterii <= '2026-11-10').toBe(true);
      perOwner.set(animal.proprietarId, (perOwner.get(animal.proprietarId) ?? 0) + 1);
      if (animal.microcip !== null) {
        expect(animal.microcip).toMatch(/^642[0-9]{12}$/);
      }
    }
    expect([...perOwner.values()].filter((count) => count === 1)).toHaveLength(195);
    expect([...perOwner.values()].filter((count) => count === 2)).toHaveLength(75);
    expect([...perOwner.values()].filter((count) => count === 3)).toHaveLength(30);
    const chips = animale.flatMap((animal) => (animal.microcip === null ? [] : [animal.microcip]));
    expect(new Set(chips).size).toBe(chips.length);
  });

  it('BR-05, BR-06, BR-14: inactivele nu au viitor, Elena are numai istoricul permis', () => {
    const owners = new Map(probe.data.proprietari.map((row) => [row.id, row]));
    const animals = new Map(probe.data.animale.map((row) => [row.id, row]));
    expect(probe.data.proprietari.filter((row) => !row.activ)).toHaveLength(8);
    expect(probe.data.animale.filter((row) => !row.activ)).toHaveLength(12);
    expect(probe.data.medici.find((row) => row.id === 5)?.activ).toBe(false);
    expect(probe.data.utilizatori.find((row) => row.medicId === 5)?.activ).toBe(false);
    for (const row of probe.data.programari) {
      const animal = animals.get(row.animalId)!;
      const owner = owners.get(animal.proprietarId)!;
      expect(new Date(animal.creatLa).getTime()).toBeLessThanOrEqual(
        new Date(row.dataOra).getTime(),
      );
      expect(new Date(owner.creatLa).getTime()).toBeLessThanOrEqual(
        new Date(row.dataOra).getTime(),
      );
      if (toClinicDate(row.dataOra) > '2026-11-10') {
        expect(animal.activ && owner.activ && row.medicId !== 5).toBe(true);
      }
      if (row.medicId === 5) {
        expect(toClinicDate(row.dataOra) < '2026-07-10').toBe(true);
      }
    }
  });

  it('BR-10, BR-11, BR-13: calendar clinic fără suprapuneri sau animal repetat în aceeași zi', () => {
    const animalDays = new Set<string>();
    const perDoctor = new Map<number, typeof probe.data.programari>();
    for (const row of probe.data.programari) {
      const start = clinicTime(row.dataOra);
      const end = clinicTime(row.dataOraSfarsit);
      const duration = end.diff(start, 'minute');
      const createdDay = toClinicDate(row.creatLa);
      expect(createdDay <= '2026-11-10').toBe(true);
      if (toClinicDate(row.dataOra) <= '2026-11-10') {
        const leadDays = dayjs.utc(toClinicDate(row.dataOra)).diff(dayjs.utc(createdDay), 'day');
        expect(leadDays).toBeGreaterThanOrEqual(1);
        expect(leadDays).toBeLessThanOrEqual(14);
      }
      expect(start.isoWeekday()).toBeLessThanOrEqual(5);
      expect(start.format('YYYY-MM-DD')).toBe(end.format('YYYY-MM-DD'));
      expect(start.hour() * 60 + start.minute()).toBeGreaterThanOrEqual(540);
      expect(end.hour() * 60 + end.minute()).toBeLessThanOrEqual(1020);
      expect(start.minute() % 15).toBe(0);
      expect(duration % 15).toBe(0);
      expect(duration).toBeGreaterThanOrEqual(15);
      expect(duration).toBeLessThanOrEqual(240);
      const key = `${row.animalId}:${toClinicDate(row.dataOra)}`;
      expect(animalDays.has(key)).toBe(false);
      animalDays.add(key);
      const appointments = perDoctor.get(row.medicId) ?? [];
      appointments.push(row);
      perDoctor.set(row.medicId, appointments);
    }
    for (const appointments of perDoctor.values()) {
      appointments.sort((a, b) => a.dataOra.localeCompare(b.dataOra));
      for (let index = 1; index < appointments.length; index++) {
        expect(appointments[index - 1].dataOraSfarsit <= appointments[index].dataOra).toBe(true);
      }
    }
    const summer = probe.data.programari.find((row) =>
      toClinicDate(row.dataOra).startsWith('2026-06'),
    )!;
    const winter = probe.data.programari.find((row) =>
      toClinicDate(row.dataOra).startsWith('2026-11'),
    )!;
    expect(clinicTime(summer.dataOra).utcOffset()).toBe(180);
    expect(clinicTime(winter.dataOra).utcOffset()).toBe(120);
  });

  it('BR-20, BR-22, BR-25, BR-35: consultații unice, închise corect, cu linii și semne vitale', () => {
    const appointments = new Map(probe.data.programari.map((row) => [row.id, row]));
    const linked = new Set<number>();
    const serviceCounts = new Map<number, number>();
    const previousWeights = new Map<number, number>();
    for (const service of probe.data.serviciiPrestate) {
      serviceCounts.set(service.consultatieId, (serviceCounts.get(service.consultatieId) ?? 0) + 1);
    }
    for (const row of probe.data.consultatii) {
      if (row.programareId !== null) {
        expect(linked.has(row.programareId)).toBe(false);
        linked.add(row.programareId);
        const appointment = appointments.get(row.programareId)!;
        expect(appointment.status).toBe('efectuata');
        expect([row.animalId, row.medicId, row.dataOra]).toEqual([
          appointment.animalId,
          appointment.medicId,
          appointment.dataOra,
        ]);
      }
      expect(serviceCounts.get(row.id)).toBeGreaterThanOrEqual(1);
      expect(row.greutateKg).toBeGreaterThan(0);
      expect(row.greutateKg).toBeLessThanOrEqual(200);
      const previousWeight = previousWeights.get(row.animalId);
      if (previousWeight !== undefined) {
        expect(row.greutateKg / previousWeight).toBeGreaterThanOrEqual(0.95 - Number.EPSILON);
        expect(row.greutateKg / previousWeight).toBeLessThanOrEqual(1.05 + Number.EPSILON);
      }
      previousWeights.set(row.animalId, row.greutateKg);
      expect(row.temperatura).toBeGreaterThanOrEqual(37.5);
      expect(row.temperatura).toBeLessThanOrEqual(40.5);
      expect(row.diagnostic.trim().length).toBeGreaterThan(0);
      if (toClinicDate(row.dataOra) < '2026-11-10') {
        expect(row.inchisa).toBe(true);
      }
      expect(row.dataInchiderii === null).toBe(!row.inchisa);
    }
    expect(linked.size).toBe(
      probe.data.programari.filter((row) => row.status === 'efectuata').length,
    );
    expect(probe.data.consultatii.filter((row) => row.programareId === null)).toHaveLength(40);
  });

  it('BR-27, BR-28: prețuri înghețate și servicii unice, compatibile speciei și sexului', () => {
    const animals = new Map(probe.data.animale.map((row) => [row.id, row]));
    const consultations = new Map(probe.data.consultatii.map((row) => [row.id, row]));
    const seen = new Set<string>();
    for (const line of probe.data.serviciiPrestate) {
      const key = `${line.consultatieId}:${line.serviciuId}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(line.pretAplicat).toBe(SERVICES[line.serviciuId - 1][2]);
      const animal = animals.get(consultations.get(line.consultatieId)!.animalId)!;
      if (line.serviciuId === 12) {
        expect(animal.specieId).toBe(2);
      }
      const surgeries: Record<number, [number, string]> = {
        18: [2, 'F'],
        19: [1, 'F'],
        20: [2, 'M'],
        21: [1, 'M'],
      };
      if (line.serviciuId in surgeries) {
        expect([animal.specieId, animal.sex]).toEqual(surgeries[line.serviciuId]);
        expect(animal.sterilizat).toBe(true);
      }
    }
  });

  it('BR-30, BR-31, BR-32, BR-33, BR-34: vaccinuri și prescripții separate și compatibile', () => {
    const animals = new Map(probe.data.animale.map((row) => [row.id, row]));
    const consultations = new Map(probe.data.consultatii.map((row) => [row.id, row]));
    const medicines = new Map(probe.data.medicamente.map((row) => [row.id, row]));
    for (const row of probe.data.prescriptii) {
      const animal = animals.get(consultations.get(row.consultatieId)!.animalId)!;
      const medicine = medicines.get(row.medicamentId)!;
      expect(medicine.esteVaccin).toBe(false);
      expect(MEDICINES[row.medicamentId - 1][6]).toContain(animal.specieId);
      expect(row.pretAplicat).toBe(medicine.pretUnitar);
      expect(row.cantitate).toBeGreaterThan(0);
    }
    for (const row of probe.data.vaccinari) {
      const animal = animals.get(row.animalId)!;
      expect(medicines.get(row.medicamentId)!.esteVaccin).toBe(true);
      expect(MEDICINES[row.medicamentId - 1][6]).toContain(animal.specieId);
      expect(row.dataAdministrarii <= '2026-11-10').toBe(true);
      expect(row.dataAdministrarii >= animal.dataNasterii).toBe(true);
      expect(row.dataRapel > row.dataAdministrarii).toBe(true);
      if (row.consultatieId !== null) {
        const consultation = consultations.get(row.consultatieId)!;
        expect(row.animalId).toBe(consultation.animalId);
        expect(row.dataAdministrarii).toBe(toClinicDate(consultation.dataOra));
        expect(
          probe.data.serviciiPrestate.some(
            (service) => service.consultatieId === consultation.id && service.serviciuId === 5,
          ),
        ).toBe(true);
      } else {
        expect(row.observatii).toMatch(/^Administrat la Clinica /);
      }
      const young =
        animal.dataNasterii >
        dayjs.utc(row.dataAdministrarii).subtract(4, 'month').format('YYYY-MM-DD');
      expect(row.dataRapel).toBe(
        dayjs
          .utc(row.dataAdministrarii)
          .add(young ? 21 : 1, young ? 'day' : 'year')
          .format('YYYY-MM-DD'),
      );
    }
  });

  it('BR-40, BR-41, BR-42, BR-43, BR-44: facturi, numerotare cronologică și șase refacturări', () => {
    const totals = new Map<number, number>();
    for (const line of [
      ...probe.data.serviciiPrestate,
      ...probe.data.prescriptii.filter((row) => row.eliberat),
    ]) {
      totals.set(
        line.consultatieId,
        (totals.get(line.consultatieId) ?? 0) + Math.round(line.cantitate * line.pretAplicat * 100),
      );
    }
    const consultations = new Map(probe.data.consultatii.map((row) => [row.id, row]));
    const active = new Set<number>();
    const canceled = probe.data.facturi.filter((row) => row.status === 'anulata');
    expect(canceled).toHaveLength(6);
    probe.data.facturi.forEach((invoice, index) => {
      expect(consultations.get(invoice.consultatieId)!.inchisa).toBe(true);
      expect(invoice.total).toBe(totals.get(invoice.consultatieId)! / 100);
      expect(invoice.numar).toBe(
        `VC-${toClinicDate(invoice.dataEmiterii).slice(0, 4)}-${String(index + 1).padStart(6, '0')}`,
      );
      if (index > 0) {
        expect(invoice.dataEmiterii >= probe.data.facturi[index - 1].dataEmiterii).toBe(true);
      }
      if (invoice.status !== 'anulata') {
        expect(active.has(invoice.consultatieId)).toBe(false);
        active.add(invoice.consultatieId);
      }
      if (invoice.status === 'platita') {
        expect(invoice.metodaPlata).not.toBeNull();
        expect(invoice.dataPlatii).not.toBeNull();
        expect(invoice.dataPlatii! >= invoice.dataEmiterii).toBe(true);
        expect(invoice.dataPlatii! <= '2026-11-10T10:00:00.000Z').toBe(true);
      }
    });
    for (const invoice of canceled) {
      expect(invoice.motivAnulare!.length).toBeGreaterThanOrEqual(5);
      expect(
        probe.data.facturi.some(
          (replacement) =>
            replacement.consultatieId === invoice.consultatieId &&
            replacement.status === 'platita' &&
            replacement.numar !== invoice.numar &&
            replacement.total === invoice.total,
        ),
      ).toBe(true);
    }
  });

  it('BR-50, BR-52: exact trei critice, trei atenție și stocul necesar scenariului demo', () => {
    const medicines = probe.data.medicamente;
    expect(medicines.filter((row) => row.stocCurent < row.stocMinim)).toHaveLength(3);
    expect(
      medicines.filter(
        (row) => row.stocCurent >= row.stocMinim && row.stocCurent < row.stocMinim * 1.5,
      ),
    ).toHaveLength(3);
    expect(medicines.every((row) => row.stocCurent >= 0)).toBe(true);
    expect(
      medicines.find((row) => row.denumire === 'Purevax RCPCh')!.stocCurent,
    ).toBeGreaterThanOrEqual(20);
    expect(
      medicines.find((row) => row.denumire === 'Meloxicam 1,5 mg/ml')!.stocCurent,
    ).toBeGreaterThanOrEqual(300);
  });

  it('BR-60, BR-61, BR-62: conturile nominale au legături valide și hash bcrypt cost 10', async () => {
    expect(new Set(probe.data.utilizatori.map((row) => row.email)).size).toBe(8);
    for (const [email, password, role, name, doctorId, active] of DEMO_ACCOUNTS) {
      const user = probe.data.utilizatori.find((row) => row.email === email)!;
      expect([user.rol, user.numeComplet, user.medicId, user.activ]).toEqual([
        role,
        name,
        doctorId,
        active,
      ]);
      expect(user.email).toBe(user.email.toLowerCase());
      expect((user.rol === 'medic') === (user.medicId !== null)).toBe(true);
      expect(getRounds(user.parolaHash)).toBe(10);
      expect(await compare(password, user.parolaHash)).toBe(true);
    }
  });
});
