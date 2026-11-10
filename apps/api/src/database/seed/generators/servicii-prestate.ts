import { chance, nextMicrochip, pick, type SeedContext } from '../context';
import type {
  AnimalSeed,
  ConsultationPlan,
  ConsultatieSeed,
  ServiciuPrestatSeed,
  ServiciuSeed,
} from '../types';

export function generatePerformedServices(
  context: SeedContext,
  consultations: ConsultatieSeed[],
  plans: Map<number, ConsultationPlan>,
  animals: AnimalSeed[],
  services: ServiciuSeed[],
): ServiciuPrestatSeed[] {
  const rows: ServiciuPrestatSeed[] = [];
  const animalsById = new Map(animals.map((animal) => [animal.id, animal]));
  const servicesById = new Map(services.map((service) => [service.id, service]));
  for (const consultation of consultations) {
    const animal = animalsById.get(consultation.animalId)!;
    const plan = plans.get(consultation.id)!;
    const add = (serviciuId: number, cantitate = 1): void => {
      rows.push({
        id: rows.length + 1,
        consultatieId: consultation.id,
        serviciuId,
        cantitate,
        pretAplicat: servicesById.get(serviciuId)!.pret,
      });
    };
    switch (plan.reason) {
      case 'Consultație':
        add(1);
        if (chance(context, 0.3)) {
          const extra = context.rng.helpers.shuffle([10, 11, 15, 16]);
          extra.slice(0, context.rng.number.int({ min: 1, max: 2 })).forEach((id) => add(id));
        }
        break;
      case 'Control':
        add(2);
        break;
      case 'Vaccinare':
        add(5);
        if (chance(context, 0.3)) {
          add(2);
        }
        if (animal.specieId <= 2 && animal.microcip === null && chance(context, 0.1)) {
          add(25);
          animal.microcip = nextMicrochip(context);
        }
        break;
      case 'Deparazitare':
        add(6);
        if (chance(context, 0.5)) {
          add(7);
        }
        break;
      case 'Analize':
        add(10);
        add(11);
        if (animal.specieId === 2 && chance(context, 0.4)) {
          add(12);
        }
        if (chance(context, 0.2)) {
          add(pick(context, [13, 14]));
        }
        break;
      case 'Problemă dermatologică':
        add(4);
        break;
      case 'Intervenție chirurgicală':
        if (plan.surgeryServiceId === undefined) {
          throw new Error('Intervenția chirurgicală nu are serviciul planificat.');
        }
        add(17);
        add(plan.surgeryServiceId);
        if (plan.surgeryServiceId !== 22) {
          animal.sterilizat = true;
        }
        break;
      case 'Detartraj':
        add(17);
        add(23);
        if (chance(context, 0.25)) {
          add(24, context.rng.number.int({ min: 1, max: 3 }));
        }
        break;
      case 'Toaletare':
        add(9);
        if (chance(context, 0.5)) {
          add(8);
        }
        break;
      case 'Urgență':
        add(3);
        if (chance(context, 0.5)) {
          add(26);
        }
        break;
    }
  }
  return rows;
}
