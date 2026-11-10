import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('specii')
@Unique('uq_specii_denumire', ['denumire'])
export class Specie {
  @PrimaryGeneratedColumn('identity', {
    type: 'int',
    generatedIdentity: 'BY DEFAULT',
    primaryKeyConstraintName: 'specii_pkey',
  })
  id: number;

  @Column({ type: 'varchar', length: 50, nullable: false })
  denumire: string;
}
