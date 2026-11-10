import {
  Check,
  Column,
  Entity,
  ForeignKey,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
} from 'typeorm';
import { decimalTransformer } from '../../database/decimal.transformer';
import { Animal } from '../animale/animal.entity';
import { Medic } from '../medici/medic.entity';
import { Programare } from '../programari/programare.entity';
import { Vaccinare } from '../vaccinari/vaccinare.entity';
import { Prescriptie } from './prescriptie.entity';
import { ServiciuPrestat } from './serviciu-prestat.entity';

@Entity('consultatii')
@Unique('uq_consultatii_programare', ['programareId'])
@Check('chk_consultatii_greutate', 'greutate_kg IS NULL OR greutate_kg > 0')
@Check('chk_consultatii_temperatura', 'temperatura IS NULL OR temperatura BETWEEN 30 AND 45')
@Check(
  'chk_consultatii_inchidere',
  'NOT inchisa OR (diagnostic IS NOT NULL AND length(trim(diagnostic)) > 0 AND data_inchiderii IS NOT NULL)',
)
@Index('ix_consultatii_animal', ['animalId'])
@Index('ix_consultatii_data', ['dataOra'])
export class Consultatie {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'consultatii_pkey',
  })
  id: number;

  @Column({ name: 'programare_id', type: 'int', nullable: true })
  @ForeignKey(() => Programare, { name: 'consultatii_programare_id_fkey' })
  programareId: number | null;

  // Keep the schema's named UNIQUE instead of TypeORM's extra OneToOne constraint.
  @OneToOne(() => Programare, { nullable: true, createForeignKeyConstraints: false })
  @JoinColumn({ name: 'programare_id' })
  programare: Relation<Programare> | null;

  @Column({ name: 'animal_id', type: 'int', nullable: false })
  animalId: number;

  @ManyToOne(() => Animal, { nullable: false })
  @JoinColumn({ name: 'animal_id', foreignKeyConstraintName: 'consultatii_animal_id_fkey' })
  animal: Relation<Animal>;

  @Column({ name: 'medic_id', type: 'int', nullable: false })
  medicId: number;

  @ManyToOne(() => Medic, { nullable: false })
  @JoinColumn({ name: 'medic_id', foreignKeyConstraintName: 'consultatii_medic_id_fkey' })
  medic: Relation<Medic>;

  @Column({ name: 'data_ora', type: 'timestamptz', nullable: false, default: () => 'now()' })
  dataOra: Date;

  @Column({
    name: 'greutate_kg',
    type: 'numeric',
    precision: 6,
    scale: 2,
    nullable: true,
    transformer: decimalTransformer,
  })
  greutateKg: number | null;

  @Column({
    type: 'numeric',
    precision: 4,
    scale: 1,
    nullable: true,
    transformer: decimalTransformer,
  })
  temperatura: number | null;

  @Column({ type: 'text', nullable: true })
  anamneza: string | null;

  @Column({ type: 'text', nullable: true })
  diagnostic: string | null;

  @Column({ type: 'text', nullable: true })
  recomandari: string | null;

  @Column({ type: 'boolean', nullable: false, default: false })
  inchisa: boolean;

  @Column({ name: 'data_inchiderii', type: 'timestamptz', nullable: true })
  dataInchiderii: Date | null;

  @OneToMany(() => ServiciuPrestat, (serviciuPrestat) => serviciuPrestat.consultatie)
  serviciiPrestate: Relation<ServiciuPrestat[]>;

  @OneToMany(() => Prescriptie, (prescriptie) => prescriptie.consultatie)
  prescriptii: Relation<Prescriptie[]>;

  @OneToMany(() => Vaccinare, (vaccinare) => vaccinare.consultatie)
  vaccinari: Relation<Vaccinare[]>;
}
