import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { decimalTransformer } from '../../database/decimal.transformer';

@Entity('medicamente')
@Unique('uq_medicamente_denumire', ['denumire'])
@Check('chk_medicamente_pret', 'pret_unitar >= 0')
@Check('chk_medicamente_stoc', 'stoc_curent >= 0')
@Check('chk_medicamente_minim', 'stoc_minim >= 0')
export class Medicament {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'medicamente_pkey',
  })
  id: number;

  @Column({ type: 'varchar', length: 120, nullable: false })
  denumire: string;

  @Column({ type: 'varchar', length: 40, nullable: true })
  forma: string | null;

  @Column({ name: 'unitate_masura', type: 'varchar', length: 20, nullable: false })
  unitateMasura: string;

  @Column({
    name: 'pret_unitar',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: false,
    transformer: decimalTransformer,
  })
  pretUnitar: number;

  @Column({
    name: 'stoc_curent',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: false,
    default: 0,
    transformer: decimalTransformer,
  })
  stocCurent: number;

  @Column({
    name: 'stoc_minim',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: false,
    default: 0,
    transformer: decimalTransformer,
  })
  stocMinim: number;

  @Column({ name: 'este_vaccin', type: 'boolean', nullable: false, default: false })
  esteVaccin: boolean;

  @Column({ type: 'boolean', nullable: false, default: true })
  activ: boolean;
}
