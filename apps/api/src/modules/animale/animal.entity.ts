import type { Sex } from '@vetcare/shared';
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Proprietar } from '../proprietari/proprietar.entity';
import { Specie } from '../specii/specie.entity';

@Entity('animale')
@Check('chk_animale_sex', "sex IN ('M', 'F')")
@Check('chk_animale_microcip', "microcip IS NULL OR microcip ~ '^[0-9]{15}$'")
@Index('uq_animale_microcip', ['microcip'], { unique: true, where: 'microcip IS NOT NULL' })
@Index('ix_animale_proprietar', ['proprietarId'])
@Index('ix_animale_specie', ['specieId'])
export class Animal {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'animale_pkey',
  })
  id: number;

  @Column({ name: 'proprietar_id', type: 'int', nullable: false })
  proprietarId: number;

  @ManyToOne(() => Proprietar, (proprietar) => proprietar.animale, { nullable: false })
  @JoinColumn({ name: 'proprietar_id', foreignKeyConstraintName: 'animale_proprietar_id_fkey' })
  proprietar: Relation<Proprietar>;

  @Column({ name: 'specie_id', type: 'int', nullable: false })
  specieId: number;

  @ManyToOne(() => Specie, { nullable: false })
  @JoinColumn({ name: 'specie_id', foreignKeyConstraintName: 'animale_specie_id_fkey' })
  specie: Relation<Specie>;

  @Column({ type: 'varchar', length: 60, nullable: false })
  nume: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  rasa: string | null;

  @Column({ type: 'char', length: 1, nullable: false })
  sex: Sex;

  @Column({ name: 'data_nasterii', type: 'date', nullable: true })
  dataNasterii: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  culoare: string | null;

  @Column({ type: 'varchar', length: 15, nullable: true })
  microcip: string | null;

  @Column({ type: 'boolean', nullable: false, default: false })
  sterilizat: boolean;

  @Column({ type: 'boolean', nullable: false, default: true })
  activ: boolean;

  @Column({ type: 'text', nullable: true })
  observatii: string | null;

  @Column({ name: 'creat_la', type: 'timestamptz', nullable: false, default: () => 'now()' })
  creatLa: Date;
}
