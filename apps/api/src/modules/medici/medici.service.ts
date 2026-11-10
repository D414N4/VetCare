import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Medic } from './medic.entity';
import { Utilizator } from '../utilizatori/utilizator.entity';
import { QueryOptiuniMediciDto } from './dto/query-optiuni-medici.dto';

@Injectable()
export class MediciService {
  constructor(@InjectRepository(Medic) private readonly repository: Repository<Medic>) {}

  async options(query: QueryOptiuniMediciDto) {
    const builder = this.repository
      .createQueryBuilder('m')
      .where('m.activ = true')
      .orderBy('m.nume', 'ASC')
      .addOrderBy('m.prenume', 'ASC');
    if (query.faraCont === 'true') {
      builder.leftJoin(Utilizator, 'u', 'u.medicId = m.id').andWhere('u.id IS NULL');
    }
    const doctors = await builder.getMany();
    return doctors.map((doctor) => ({
      id: doctor.id,
      eticheta: `Dr. ${doctor.prenume} ${doctor.nume}`,
      specializare: doctor.specializare,
    }));
  }
}
