import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('medici')
export class Medic {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'medici_pkey',
  })
  id: number;

  @Column({ type: 'varchar', length: 60, nullable: false })
  nume: string;

  @Column({ type: 'varchar', length: 60, nullable: false })
  prenume: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  specializare: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  telefon: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  email: string | null;

  @Column({ type: 'boolean', nullable: false, default: true })
  activ: boolean;

  @Column({ name: 'creat_la', type: 'timestamptz', nullable: false, default: () => 'now()' })
  creatLa: Date;
}
