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
import { decimalTransformer } from '../../database/decimal.transformer';
import { Medicament } from '../medicamente/medicament.entity';
import { Consultatie } from './consultatie.entity';

@Entity('prescriptii')
@Check('chk_prescriptii_cant', 'cantitate > 0')
@Check('chk_prescriptii_durata', 'durata_zile IS NULL OR durata_zile > 0')
@Check('chk_prescriptii_pret', 'pret_aplicat >= 0')
@Index('ix_prescriptii_consultatie', ['consultatieId'])
@Index('ix_prescriptii_medicament', ['medicamentId'])
export class Prescriptie {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'prescriptii_pkey',
  })
  id: number;

  @Column({ name: 'consultatie_id', type: 'int', nullable: false })
  consultatieId: number;

  @ManyToOne(() => Consultatie, (consultatie) => consultatie.prescriptii, { nullable: false })
  @JoinColumn({
    name: 'consultatie_id',
    foreignKeyConstraintName: 'prescriptii_consultatie_id_fkey',
  })
  consultatie: Relation<Consultatie>;

  @Column({ name: 'medicament_id', type: 'int', nullable: false })
  medicamentId: number;

  @ManyToOne(() => Medicament, { nullable: false })
  @JoinColumn({ name: 'medicament_id', foreignKeyConstraintName: 'prescriptii_medicament_id_fkey' })
  medicament: Relation<Medicament>;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: false,
    transformer: decimalTransformer,
  })
  cantitate: number;

  @Column({ type: 'varchar', length: 100, nullable: false })
  doza: string;

  @Column({ name: 'durata_zile', type: 'int', nullable: true })
  durataZile: number | null;

  @Column({ type: 'text', nullable: true })
  instructiuni: string | null;

  @Column({ type: 'boolean', nullable: false, default: true })
  eliberat: boolean;

  @Column({
    name: 'pret_aplicat',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: false,
    transformer: decimalTransformer,
  })
  pretAplicat: number;
}
