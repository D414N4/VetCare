import type { CategorieServiciu } from '@vetcare/shared';
import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { decimalTransformer } from '../../database/decimal.transformer';

@Entity('servicii')
@Unique('uq_servicii_denumire', ['denumire'])
@Check('chk_servicii_pret', 'pret >= 0')
@Check('chk_servicii_durata', 'durata_min > 0')
@Check(
  'chk_servicii_categorie',
  "categorie IN ('consultatie', 'vaccinare', 'chirurgie', 'analize', 'imagistica', 'stomatologie', 'ingrijire', 'altele')",
)
export class Serviciu {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'servicii_pkey',
  })
  id: number;

  @Column({ type: 'varchar', length: 120, nullable: false })
  denumire: string;

  @Column({ type: 'varchar', length: 20, nullable: false })
  categorie: CategorieServiciu;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: false,
    transformer: decimalTransformer,
  })
  pret: number;

  @Column({ name: 'durata_min', type: 'int', nullable: false, default: 30 })
  durataMin: number;

  @Column({ type: 'boolean', nullable: false, default: true })
  activ: boolean;
}
