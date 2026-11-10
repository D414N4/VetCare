import {
  addMinutes,
  chance,
  clinicDay,
  clinicTime,
  isWorkingDay,
  pick,
  randomDay,
  shuffledFlags,
  type SeedContext,
} from '../context';
import { CLINICAL_TEXT } from '../data/reasons';
import type {
  AnimalSeed,
  AppointmentPlan,
  ConsultationPlan,
  ConsultatieSeed,
  ProgramareSeed,
} from '../types';

export function generateConsultations(
  context: SeedContext,
  appointments: ProgramareSeed[],
  appointmentPlans: Map<number, AppointmentPlan>,
  animals: AnimalSeed[],
  weights: Map<number, number>,
): { rows: ConsultatieSeed[]; plans: Map<number, ConsultationPlan> } {
  const rows: ConsultatieSeed[] = [];
  const plans = new Map<number, ConsultationPlan>();
  const animalById = new Map(animals.map((animal) => [animal.id, animal]));
  const previousWeights = new Map(weights);
  for (const appointment of appointments) {
    if (appointment.status !== 'efectuata') {
      continue;
    }
    const consultation: ConsultatieSeed = {
      id: rows.length + 1,
      programareId: appointment.id,
      animalId: appointment.animalId,
      medicId: appointment.medicId,
      dataOra: appointment.dataOra,
      greutateKg: 1,
      temperatura: 38,
      anamneza: '',
      diagnostic: '',
      recomandari: '',
      inchisa: true,
      dataInchiderii: appointment.dataOraSfarsit,
    };
    rows.push(consultation);
    plans.set(consultation.id, {
      reason: appointment.motiv,
      ...appointmentPlans.get(appointment.id),
    });
  }
  const usedEmergencyAnimals = new Set<string>();
  for (let index = 0; index < 40; index++) {
    let day: string;
    let candidates: AnimalSeed[];
    do {
      day = randomDay(context, context.startDay, context.today);
      candidates = animals.filter(
        (animal) =>
          clinicDay(animal.creatLa) <= day &&
          (animal.activ || day < context.inactivePatientFrom) &&
          !usedEmergencyAnimals.has(`${day}:${animal.id}`),
      );
    } while (!isWorkingDay(day) || candidates.length === 0);
    const animal = pick(context, candidates);
    usedEmergencyAnimals.add(`${day}:${animal.id}`);
    const latestSlot = day === context.today ? 46 : 66;
    const dataOra = clinicTime(day, context.rng.number.int({ min: 36, max: latestSlot }) * 15);
    const consultation: ConsultatieSeed = {
      id: rows.length + 1,
      programareId: null,
      animalId: animal.id,
      medicId: pick(context, [1, 2, 3, 4]),
      dataOra,
      greutateKg: 1,
      temperatura: 38,
      anamneza: '',
      diagnostic: '',
      recomandari: '',
      inchisa: true,
      dataInchiderii: addMinutes(dataOra, 30),
    };
    rows.push(consultation);
    plans.set(consultation.id, { reason: 'Urgență' });
  }

  rows.sort((a, b) => a.dataOra.getTime() - b.dataOra.getTime() || a.id - b.id);
  const todayRows = rows.filter((row) => clinicDay(row.dataOra) === context.today);
  const open = shuffledFlags(context, todayRows.length, Math.ceil(todayRows.length / 2));
  todayRows.forEach((row, index) => {
    if (open[index] || row.dataInchiderii! > context.now) {
      row.inchisa = false;
      row.dataInchiderii = null;
    }
  });
  for (const consultation of rows) {
    const animal = animalById.get(consultation.animalId)!;
    const text = CLINICAL_TEXT[plans.get(consultation.id)!.reason];
    let diagnoses = text.diagnoses;
    if (animal.specieId !== 1) {
      diagnoses = diagnoses.filter((diagnosis) => diagnosis !== 'Tuse de canisa');
    }
    if (animal.specieId !== 2) {
      diagnoses = diagnoses.filter((diagnosis) => diagnosis !== 'Rinotraheită felină');
    }
    const baseWeight = Math.round(weights.get(animal.id)! * 100);
    const previousWeight = Math.round(previousWeights.get(animal.id)! * 100);
    const minimum = Math.max(1, Math.ceil(baseWeight * 0.95), Math.ceil(previousWeight * 0.95));
    const maximum = Math.min(Math.floor(baseWeight * 1.05), Math.floor(previousWeight * 1.05));
    consultation.greutateKg = context.rng.number.int({ min: minimum, max: maximum }) / 100;
    previousWeights.set(animal.id, consultation.greutateKg);
    const febrile = chance(context, 0.08);
    consultation.temperatura = context.rng.number.float({
      min: febrile ? 39.6 : 37.5,
      max: febrile ? 40.5 : 39.3,
      fractionDigits: 1,
    });
    consultation.anamneza = pick(context, text.history);
    consultation.diagnostic = pick(context, diagnoses);
    consultation.recomandari = pick(context, text.recommendations);
  }
  return { rows, plans };
}
