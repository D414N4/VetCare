import type { Rol } from '@vetcare/shared';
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
import { Medic } from '../medici/medic.entity';

@Entity('utilizatori')
@Unique('uq_utilizatori_email', ['email'])
@Unique('uq_utilizatori_medic', ['medicId'])
@Check('chk_utilizatori_email', 'email = lower(email)')
@Check('chk_utilizatori_rol', "rol IN ('admin', 'receptie', 'medic')")
@Check('chk_utilizatori_medic', "(rol = 'medic') = (medic_id IS NOT NULL)")
export class Utilizator {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'utilizatori_pkey',
  })
  id: number;

  @Column({ type: 'varchar', length: 120, nullable: false })
  email: string;

  @Column({ name: 'parola_hash', type: 'varchar', length: 100, nullable: false, select: false })
  parolaHash: string;

  @Column({ name: 'nume_complet', type: 'varchar', length: 120, nullable: false })
  numeComplet: string;

  @Column({ type: 'varchar', length: 20, nullable: false })
  rol: Rol;

  @Column({ name: 'medic_id', type: 'int', nullable: true })
  medicId: number | null;

  @ManyToOne(() => Medic, { nullable: true })
  @JoinColumn({ name: 'medic_id', foreignKeyConstraintName: 'utilizatori_medic_id_fkey' })
  medic: Relation<Medic> | null;

  @Column({ type: 'boolean', nullable: false, default: true })
  activ: boolean;

  @Column({ name: 'creat_la', type: 'timestamptz', nullable: false, default: () => 'now()' })
  creatLa: Date;
}
