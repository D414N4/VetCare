import { BadRequestException, ConflictException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Animal } from '../animale/animal.entity';
import { Medic } from '../medici/medic.entity';
import { lockProprietari } from '../proprietari/proprietar-locks';

export async function lockPatientContext(
  manager: EntityManager,
  animalId: number,
  medicIds: number[],
) {
  const animals = manager.getRepository(Animal);
  const snapshot = await animals.findOneBy({ id: animalId });
  if (!snapshot) throw new BadRequestException('Animalul selectat nu există.');
  const owners = await lockProprietari(manager, [snapshot.proprietarId]);
  const animal = await animals.findOne({
    where: { id: animalId },
    lock: { mode: 'pessimistic_write' },
  });
  if (
    !animal ||
    animal.proprietarId !== snapshot.proprietarId ||
    !owners.has(animal.proprietarId)
  )
    throw new ConflictException(
      'Asocierile programării s-au schimbat între timp. Reîncărcați datele și încercați din nou.',
    );
  const medics = new Map<number, Medic>();
  for (const id of [...new Set(medicIds)].sort((a, b) => a - b)) {
    const medic = await manager.getRepository(Medic).findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!medic) throw new BadRequestException('Medicul selectat nu există.');
    medics.set(id, medic);
  }
  return { animal, owner: owners.get(animal.proprietarId)!, medics };
}
