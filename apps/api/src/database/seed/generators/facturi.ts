import {
  addMinutes,
  chance,
  clinicDay,
  clinicTime,
  dayDifference,
  pick,
  shiftDay,
  weighted,
  type SeedContext,
} from '../context';
import type { ConsultatieSeed, FacturaSeed, PrescriptieSeed, ServiciuPrestatSeed } from '../types';

export function consultationTotals(
  services: ServiciuPrestatSeed[],
  prescriptions: PrescriptieSeed[],
): Map<number, number> {
  const cents = new Map<number, number>();
  for (const line of [
    ...services,
    ...prescriptions.filter((prescription) => prescription.eliberat),
  ]) {
    cents.set(
      line.consultatieId,
      (cents.get(line.consultatieId) ?? 0) + Math.round(line.cantitate * line.pretAplicat * 100),
    );
  }
  return new Map([...cents].map(([id, value]) => [id, value / 100]));
}

function paymentTime(context: SeedContext, invoice: FacturaSeed): Date {
  let time: Date;
  if (invoice.metodaPlata === 'transfer') {
    const day = shiftDay(
      clinicDay(invoice.dataEmiterii),
      context.rng.number.int({ min: 1, max: 5 }),
    );
    const originalDayStart = clinicTime(clinicDay(invoice.dataEmiterii), 0);
    const minutes = Math.floor(
      (invoice.dataEmiterii.getTime() - originalDayStart.getTime()) / 60_000,
    );
    time = clinicTime(day, minutes);
  } else {
    time = addMinutes(invoice.dataEmiterii, context.rng.number.int({ min: 1, max: 10 }));
  }
  return time > context.now ? context.now : time;
}

export function generateInvoices(
  context: SeedContext,
  consultations: ConsultatieSeed[],
  services: ServiciuPrestatSeed[],
  prescriptions: PrescriptieSeed[],
): FacturaSeed[] {
  const totals = consultationTotals(services, prescriptions);
  const rows: FacturaSeed[] = [];
  for (const consultation of consultations) {
    if (!consultation.inchisa || consultation.dataInchiderii === null) {
      continue;
    }
    const age = dayDifference(context.today, clinicDay(consultation.dataInchiderii));
    if (!chance(context, age >= 2 ? 0.99 : 0.6)) {
      continue;
    }
    const dataEmiterii = addMinutes(
      consultation.dataInchiderii,
      context.rng.number.int({ min: 2, max: 10 }),
    );
    if (dataEmiterii > context.now) {
      continue;
    }
    const invoice: FacturaSeed = {
      id: rows.length + 1,
      consultatieId: consultation.id,
      numar: '',
      dataEmiterii,
      total: totals.get(consultation.id)!,
      status: 'emisa',
      metodaPlata: null,
      dataPlatii: null,
      motivAnulare: null,
    };
    if (chance(context, dayDifference(context.today, clinicDay(dataEmiterii)) > 3 ? 0.98 : 0.7)) {
      invoice.status = 'platita';
      invoice.metodaPlata = weighted(context, [
        { value: 'card' as const, weight: 55 },
        { value: 'numerar' as const, weight: 40 },
        { value: 'transfer' as const, weight: 5 },
      ]);
      invoice.dataPlatii = paymentTime(context, invoice);
    }
    rows.push(invoice);
  }
  const canceled = context.rng.helpers
    .shuffle(
      rows.filter(
        (invoice) =>
          invoice.status === 'platita' &&
          clinicDay(invoice.dataEmiterii) < shiftDay(context.today, -7),
      ),
    )
    .slice(0, 6);
  if (canceled.length !== 6) {
    throw new Error('Istoric insuficient pentru cele 6 refacturări demonstrative.');
  }
  for (const invoice of canceled) {
    const dataEmiterii = addMinutes(invoice.dataEmiterii, 1);
    rows.push({
      ...invoice,
      id: rows.length + 1,
      dataEmiterii,
      dataPlatii: new Date(
        Math.max(invoice.dataPlatii!.getTime(), addMinutes(dataEmiterii, 1).getTime()),
      ),
    });
    invoice.status = 'anulata';
    invoice.motivAnulare = pick(context, ['Servicii introduse greșit', 'Client facturat greșit']);
  }
  rows.sort((a, b) => a.dataEmiterii.getTime() - b.dataEmiterii.getTime() || a.id - b.id);
  rows.forEach((invoice, index) => {
    invoice.id = index + 1;
    invoice.numar = `VC-${clinicDay(invoice.dataEmiterii).slice(0, 4)}-${String(index + 1).padStart(6, '0')}`;
  });
  return rows;
}
