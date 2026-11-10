import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
} from 'typeorm';
import { decimalTransformer } from '../../database/decimal.transformer';
import { Serviciu } from '../servicii/serviciu.entity';
import { Consultatie } from './consultatie.entity';

@Entity('servicii_prestate')
@Unique('uq_servicii_prestate', ['consultatieId', 'serviciuId'])
@Check('chk_servicii_prestate_cant', 'cantitate > 0')
@Check('chk_servicii_prestate_pret', 'pret_aplicat >= 0')
export class ServiciuPrestat {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'servicii_prestate_pkey',
  })
  id: number;

  @Column({ name: 'consultatie_id', type: 'int', nullable: false })
  consultatieId: number;

  @ManyToOne(() => Consultatie, (consultatie) => consultatie.serviciiPrestate, { nullable: false })
  @JoinColumn({
    name: 'consultatie_id',
    foreignKeyConstraintName: 'servicii_prestate_consultatie_id_fkey',
  })
  consultatie: Relation<Consultatie>;

  @Column({ name: 'serviciu_id', type: 'int', nullable: false })
  serviciuId: number;

  @ManyToOne(() => Serviciu, { nullable: false })
  @JoinColumn({
    name: 'serviciu_id',
    foreignKeyConstraintName: 'servicii_prestate_serviciu_id_fkey',
  })
  serviciu: Relation<Serviciu>;

  @Column({ type: 'int', nullable: false, default: 1 })
  cantitate: number;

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
