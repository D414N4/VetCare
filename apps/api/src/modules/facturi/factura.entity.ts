import type { MetodaPlata, StatusFactura } from '@vetcare/shared';
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
} from 'typeorm';
import { decimalTransformer } from '../../database/decimal.transformer';
import { Consultatie } from '../consultatii/consultatie.entity';

@Entity('facturi')
@Unique('uq_facturi_numar', ['numar'])
@Check('chk_facturi_total', 'total >= 0')
@Check('chk_facturi_status', "status IN ('emisa', 'platita', 'anulata')")
@Check(
  'chk_facturi_metoda',
  "metoda_plata IS NULL OR metoda_plata IN ('numerar', 'card', 'transfer')",
)
@Check(
  'chk_facturi_plata',
  "status <> 'platita' OR (metoda_plata IS NOT NULL AND data_platii IS NOT NULL)",
)
@Check('chk_facturi_anulare', "status <> 'anulata' OR motiv_anulare IS NOT NULL")
@Index('uq_facturi_consultatie_activa', ['consultatieId'], {
  unique: true,
  where: "status <> 'anulata'",
})
@Index('ix_facturi_data_platii', ['dataPlatii'])
export class Factura {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'facturi_pkey',
  })
  id: number;

  @Column({ name: 'consultatie_id', type: 'int', nullable: false })
  consultatieId: number;

  @ManyToOne(() => Consultatie, { nullable: false })
  @JoinColumn({ name: 'consultatie_id', foreignKeyConstraintName: 'facturi_consultatie_id_fkey' })
  consultatie: Relation<Consultatie>;

  @Column({ type: 'varchar', length: 20, nullable: false })
  numar: string;

  @Column({ name: 'data_emiterii', type: 'timestamptz', nullable: false, default: () => 'now()' })
  dataEmiterii: Date;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: false,
    transformer: decimalTransformer,
  })
  total: number;

  @Column({ type: 'varchar', length: 20, nullable: false, default: 'emisa' })
  status: StatusFactura;

  @Column({ name: 'metoda_plata', type: 'varchar', length: 20, nullable: true })
  metodaPlata: MetodaPlata | null;

  @Column({ name: 'data_platii', type: 'timestamptz', nullable: true })
  dataPlatii: Date | null;

  @Column({ name: 'motiv_anulare', type: 'varchar', length: 255, nullable: true })
  motivAnulare: string | null;
}
