import type { StatusProgramare } from '@vetcare/shared';
import {
  Check,
  Column,
  Entity,
  Exclusion,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Animal } from '../animale/animal.entity';
import { Medic } from '../medici/medic.entity';
import { Utilizator } from '../utilizatori/utilizator.entity';

@Entity('programari')
@Check('chk_programari_interval', 'data_ora_sfarsit > data_ora')
@Check('chk_programari_status', "status IN ('programata', 'efectuata', 'anulata', 'neprezentat')")
@Exclusion(
  'ex_programari_suprapunere',
  "USING gist (medic_id WITH =, tstzrange(data_ora, data_ora_sfarsit, '[)') WITH &&) WHERE (status IN ('programata', 'efectuata'))",
)
@Index('ix_programari_data', ['dataOra'])
@Index('ix_programari_animal', ['animalId'])
export class Programare {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'programari_pkey',
  })
  id: number;

  @Column({ name: 'animal_id', type: 'int', nullable: false })
  animalId: number;

  @ManyToOne(() => Animal, { nullable: false })
  @JoinColumn({ name: 'animal_id', foreignKeyConstraintName: 'programari_animal_id_fkey' })
  animal: Relation<Animal>;

  @Column({ name: 'medic_id', type: 'int', nullable: false })
  medicId: number;

  @ManyToOne(() => Medic, { nullable: false })
  @JoinColumn({ name: 'medic_id', foreignKeyConstraintName: 'programari_medic_id_fkey' })
  medic: Relation<Medic>;

  @Column({ name: 'data_ora', type: 'timestamptz', nullable: false })
  dataOra: Date;

  @Column({ name: 'data_ora_sfarsit', type: 'timestamptz', nullable: false })
  dataOraSfarsit: Date;

  @Column({ type: 'varchar', length: 255, nullable: false })
  motiv: string;

  @Column({ type: 'varchar', length: 20, nullable: false, default: 'programata' })
  status: StatusProgramare;

  @Column({ name: 'creat_de', type: 'int', nullable: true })
  creatDeId: number | null;

  @ManyToOne(() => Utilizator, { nullable: true })
  @JoinColumn({ name: 'creat_de', foreignKeyConstraintName: 'programari_creat_de_fkey' })
  creatDe: Relation<Utilizator> | null;

  @Column({ name: 'creat_la', type: 'timestamptz', nullable: false, default: () => 'now()' })
  creatLa: Date;
}
