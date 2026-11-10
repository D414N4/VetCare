import { createSeedContext } from './context';
import { generateAnimals } from './generators/animale';
import { generateConsultations } from './generators/consultatii';
import { generateInvoices } from './generators/facturi';
import { generateDoctors } from './generators/medici';
import { finalizeStock, generateMedicines } from './generators/medicamente';
import { generatePrescriptions } from './generators/prescriptii';
import { generateAppointments } from './generators/programari';
import { generateOwners } from './generators/proprietari';
import { generatePerformedServices } from './generators/servicii-prestate';
import { generateServices } from './generators/servicii';
import { generateSpecies } from './generators/specii';
import { generateUsers } from './generators/utilizatori';
import { generateVaccinations } from './generators/vaccinari';
import type { SeedData } from './types';

export async function generateSeedData(clock = new Date()): Promise<SeedData> {
  const context = createSeedContext(clock);
  const medici = generateDoctors(context);
  const utilizatori = await generateUsers(context);
  const specii = generateSpecies();
  const servicii = generateServices();
  const medicamente = generateMedicines();
  const proprietari = generateOwners(context);
  const { rows: animale, weights } = generateAnimals(context, proprietari);
  const { rows: programari, plans: appointmentPlans } = generateAppointments(
    context,
    animale,
    proprietari,
    medici,
  );
  const { rows: consultatii, plans } = generateConsultations(
    context,
    programari,
    appointmentPlans,
    animale,
    weights,
  );
  const serviciiPrestate = generatePerformedServices(
    context,
    consultatii,
    plans,
    animale,
    servicii,
  );
  const prescriptii = generatePrescriptions(context, consultatii, plans, animale, medicamente);
  const vaccinari = generateVaccinations(context, consultatii, plans, animale, medicamente);
  const facturi = generateInvoices(context, consultatii, serviciiPrestate, prescriptii);
  finalizeStock(context, medicamente);
  return {
    medici,
    utilizatori,
    proprietari,
    specii,
    animale,
    servicii,
    medicamente,
    programari,
    consultatii,
    serviciiPrestate,
    prescriptii,
    vaccinari,
    facturi,
  };
}
