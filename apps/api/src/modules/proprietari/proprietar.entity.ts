import { Column, Entity, Index, OneToMany, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Animal } from '../animale/animal.entity';

@Entity('proprietari')
@Index('ix_proprietari_nume', { synchronize: false })
@Index('ix_proprietari_telefon', ['telefon'])
export class Proprietar {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'proprietari_pkey',
  })
  id: number;

  @Column({ type: 'varchar', length: 60, nullable: false })
  nume: string;

  @Column({ type: 'varchar', length: 60, nullable: false })
  prenume: string;

  @Column({ type: 'varchar', length: 20, nullable: false })
  telefon: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  adresa: string | null;

  @Column({ type: 'text', nullable: true })
  observatii: string | null;

  @Column({ type: 'boolean', nullable: false, default: true })
  activ: boolean;

  @Column({ name: 'creat_la', type: 'timestamptz', nullable: false, default: () => 'now()' })
  creatLa: Date;

  @OneToMany(() => Animal, (animal) => animal.proprietar)
  animale: Relation<Animal[]>;
}
