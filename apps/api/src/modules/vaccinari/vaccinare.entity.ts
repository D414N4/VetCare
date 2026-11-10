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
import { Animal } from '../animale/animal.entity';
import { Consultatie } from '../consultatii/consultatie.entity';
import { Medicament } from '../medicamente/medicament.entity';

@Entity('vaccinari')
@Check('chk_vaccinari_rapel', 'data_rapel IS NULL OR data_rapel > data_administrarii')
@Index('ix_vaccinari_animal', ['animalId'])
@Index('ix_vaccinari_rapel', ['dataRapel'])
export class Vaccinare {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'vaccinari_pkey',
  })
  id: number;

  @Column({ name: 'animal_id', type: 'int', nullable: false })
  animalId: number;

  @ManyToOne(() => Animal, { nullable: false })
  @JoinColumn({ name: 'animal_id', foreignKeyConstraintName: 'vaccinari_animal_id_fkey' })
  animal: Relation<Animal>;

  @Column({ name: 'medicament_id', type: 'int', nullable: false })
  medicamentId: number;

  @ManyToOne(() => Medicament, { nullable: false })
  @JoinColumn({ name: 'medicament_id', foreignKeyConstraintName: 'vaccinari_medicament_id_fkey' })
  medicament: Relation<Medicament>;

  @Column({ name: 'consultatie_id', type: 'int', nullable: true })
  consultatieId: number | null;

  @ManyToOne(() => Consultatie, (consultatie) => consultatie.vaccinari, { nullable: true })
  @JoinColumn({ name: 'consultatie_id', foreignKeyConstraintName: 'vaccinari_consultatie_id_fkey' })
  consultatie: Relation<Consultatie> | null;

  @Column({ name: 'data_administrarii', type: 'date', nullable: false })
  dataAdministrarii: string;

  @Column({ name: 'data_rapel', type: 'date', nullable: true })
  dataRapel: string | null;

  @Column({ name: 'serie_lot', type: 'varchar', length: 50, nullable: true })
  serieLot: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  observatii: string | null;
}
