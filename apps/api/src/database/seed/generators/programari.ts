import {
  chance,
  clinicDay,
  clinicTime,
  dayDifference,
  isWorkingDay,
  pick,
  shiftDay,
  shuffledFlags,
  weighted,
  type SeedContext,
} from '../context';
import { REASONS } from '../data/reasons';
import type {
  AnimalSeed,
  AppointmentPlan,
  MedicSeed,
  ProgramareSeed,
  ProprietarSeed,
} from '../types';

interface DoctorDay {
  doctor: MedicSeed;
  remaining: number;
  cursor: number;
}

export function surgeryService(animal: AnimalSeed): number {
  if (animal.specieId === 2) {
    return animal.sex === 'F' ? 18 : 20;
  }
  return animal.sex === 'F' ? 19 : 21;
}

function dailyCapacity(context: SeedContext, distance: number): number {
  if (distance <= 0) {
    // Pauzele singure ar produce 8–10 vizite/zi, peste ținta explicită de 4–5 din §5.1.
    return 4 + Number(chance(context, 0.5));
  }
  const occupancy = 0.6 - ((distance - 1) / 29) * 0.4;
  const target = 7 * occupancy;
  return Math.floor(target) + Number(chance(context, target % 1));
}

function breakMinutes(context: SeedContext, distance: number): number {
  const slots = weighted(context, [
    { value: 0, weight: 40 },
    { value: context.rng.number.int({ min: 1, max: 2 }), weight: 35 },
    { value: context.rng.number.int({ min: 3, max: 6 }), weight: 25 },
  ]);
  return slots * 15 * (distance <= 0 ? 1 : 1 + Math.floor(distance / 10));
}

function preferredDoctor(
  context: SeedContext,
  available: DoctorDay[],
  preferred: number,
  probability: number,
): DoctorDay {
  const specialist = available.find(({ doctor }) => doctor.id === preferred);
  if (specialist && chance(context, probability)) {
    return specialist;
  }
  const others = available.filter(({ doctor }) => doctor.id !== preferred);
  const candidates = others.length > 0 ? others : available;
  return weighted(
    context,
    candidates.map((state) => ({ value: state, weight: state.remaining })),
  );
}

export function generateAppointments(
  context: SeedContext,
  animals: AnimalSeed[],
  owners: ProprietarSeed[],
  doctors: MedicSeed[],
): { rows: ProgramareSeed[]; plans: Map<number, AppointmentPlan> } {
  const rows: ProgramareSeed[] = [];
  const plans = new Map<number, AppointmentPlan>();
  const previousDoctor = new Map<number, number>();
  const plannedSterilized = new Set(
    animals.filter((animal) => animal.sterilizat).map(({ id }) => id),
  );
  const ownerById = new Map(owners.map((owner) => [owner.id, owner]));

  for (let day = context.startDay; day <= context.lastDay; day = shiftDay(day, 1)) {
    if (!isWorkingDay(day)) {
      continue;
    }
    const distance = dayDifference(day, context.today);
    const states: DoctorDay[] = doctors
      .filter((doctor) => doctor.activ || day < context.inactiveDoctorFrom)
      .map((doctor) => ({ doctor, remaining: dailyCapacity(context, distance), cursor: 9 * 60 }));
    const activeDoctorIds = new Set(states.map(({ doctor }) => doctor.id));
    const registeredAnimals = animals.filter((animal) => {
      const owner = ownerById.get(animal.proprietarId)!;
      return (
        clinicDay(animal.creatLa) <= day &&
        ((animal.activ && owner.activ) || day < context.inactivePatientFrom)
      );
    });
    const usedAnimals = new Set<number>();
    const target = states.reduce((sum, state) => sum + state.remaining, 0);
    const firstRow = rows.length;
    const priority = (reason: (typeof REASONS)[number]): number => {
      if (reason.motiv === 'Detartraj') {
        return 0;
      }
      if (['Intervenție chirurgicală', 'Problemă dermatologică'].includes(reason.motiv)) {
        return 1;
      }
      return reason.motiv === 'Control' ? 2 : 3;
    };
    // Alocăm întâi specialitățile, fără a reextrage motive după epuizarea unui medic.
    const dailyReasons = Array.from({ length: target }, () =>
      weighted(
        context,
        REASONS.map((value) => ({ value, weight: value.weight })),
      ),
    ).sort((a, b) => priority(a) - priority(b));
    for (const reason of dailyReasons) {
      const available = states.filter((state) => state.remaining > 0 && state.cursor < 17 * 60);
      if (available.length === 0) {
        break;
      }
      if (reason.motiv === 'Detartraj' && !available.some(({ doctor }) => doctor.id === 2)) {
        continue;
      }
      const suture = reason.motiv === 'Intervenție chirurgicală' && chance(context, 0.2);
      const candidates = registeredAnimals.filter((animal) => {
        if (
          usedAnimals.has(animal.id) ||
          !(reason.species as readonly number[]).includes(animal.specieId)
        ) {
          return false;
        }
        if (
          reason.motiv === 'Intervenție chirurgicală' &&
          !suture &&
          plannedSterilized.has(animal.id)
        ) {
          return false;
        }
        const previous = previousDoctor.get(animal.id);
        return (
          reason.motiv !== 'Control' ||
          previous === undefined ||
          !activeDoctorIds.has(previous) ||
          available.some(({ doctor }) => doctor.id === previous)
        );
      });
      if (candidates.length === 0) {
        continue;
      }
      const animal = weighted(
        context,
        candidates.map((value) => ({ value, weight: previousDoctor.has(value.id) ? 2 : 1 })),
      );
      const previous = previousDoctor.get(animal.id);
      let state: DoctorDay;
      if (reason.motiv === 'Detartraj') {
        state = available.find(({ doctor }) => doctor.id === 2)!;
      } else if (reason.motiv === 'Problemă dermatologică') {
        state = preferredDoctor(context, available, 3, 0.8);
      } else if (reason.motiv === 'Intervenție chirurgicală') {
        state = preferredDoctor(context, available, 2, 0.8);
      } else if (
        reason.motiv === 'Control' &&
        previous !== undefined &&
        activeDoctorIds.has(previous)
      ) {
        state = available.find(({ doctor }) => doctor.id === previous)!;
      } else {
        state = weighted(
          context,
          available.map((value) => ({ value, weight: value.remaining })),
        );
      }
      const surgeryServiceId =
        reason.motiv === 'Intervenție chirurgicală'
          ? suture
            ? 22
            : surgeryService(animal)
          : undefined;
      const duration = surgeryServiceId === 19 ? 90 : reason.minutes;
      const start = state.cursor + breakMinutes(context, distance);
      if (start + duration > 17 * 60) {
        state.remaining = 0;
        continue;
      }
      const dataOra = clinicTime(day, start);
      const dataOraSfarsit = clinicTime(day, start + duration);
      let status: ProgramareSeed['status'];
      if (distance < 0) {
        status = weighted(context, [
          { value: 'efectuata' as const, weight: 85 },
          { value: 'anulata' as const, weight: 9 },
          { value: 'neprezentat' as const, weight: 6 },
        ]);
      } else if (distance > 0) {
        status = chance(context, 0.95) ? 'programata' : 'anulata';
      } else {
        status = 'programata';
      }
      const intendedCreated = shiftDay(day, -context.rng.number.int({ min: 1, max: 14 }));
      const createdDay = intendedCreated > context.today ? context.today : intendedCreated;
      const appointment: ProgramareSeed = {
        id: rows.length + 1,
        animalId: animal.id,
        medicId: state.doctor.id,
        dataOra,
        dataOraSfarsit,
        motiv: reason.motiv,
        status,
        creatDeId: pick(context, [2, 3]),
        creatLa: clinicTime(createdDay, 0),
      };
      rows.push(appointment);
      plans.set(appointment.id, { surgeryServiceId });
      usedAnimals.add(animal.id);
      previousDoctor.set(animal.id, state.doctor.id);
      if (
        surgeryServiceId !== undefined &&
        surgeryServiceId !== 22 &&
        status !== 'anulata' &&
        status !== 'neprezentat'
      ) {
        plannedSterilized.add(animal.id);
      }
      state.cursor = start + duration;
      state.remaining--;
    }
    if (day === context.today) {
      const started = rows.slice(firstRow).filter(({ dataOra }) => dataOra < context.now);
      const performed = shuffledFlags(context, started.length, Math.round(started.length * 0.9));
      started.forEach((appointment, index) => {
        appointment.status = performed[index] ? 'efectuata' : 'neprezentat';
      });
    }
  }
  return { rows, plans };
}
