import { DataSource } from 'typeorm';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { applyActiveFilter, applySearch, applySort, paginate } from './pagination';

describe('Liste comune', () => {
  const createBuilder = () =>
    new DataSource({ type: 'postgres' }).createQueryBuilder().select('p').from('proprietari', 'p');

  it('paginează fără să schimbe numărul total', async () => {
    const builder = createBuilder();
    jest.spyOn(builder, 'getManyAndCount').mockResolvedValue([[{ id: 21 }], 41]);
    const query = Object.assign(new PaginationQueryDto(), { page: 2 });
    await expect(paginate(builder, query)).resolves.toEqual({
      items: [{ id: 21 }],
      total: 41,
      page: 2,
      pageSize: 20,
    });
    expect(builder.expressionMap.skip).toBe(20);
    expect(builder.expressionMap.take).toBe(20);
  });

  it('caută fiecare termen fără diacritice folosind parametri', () => {
    const builder = createBuilder();
    applySearch(builder, 'ion pop', ['p.nume', 'p.prenume']);
    const [sql, parameters] = builder.getQueryAndParameters();
    expect(parameters).toEqual(['%ion%', '%pop%']);
    expect(sql).toContain('unaccent(lower(p.nume))');
    expect(sql).toContain(' AND ');
  });

  it('BR-06: filtrează implicit activele și permite istoricul complet', () => {
    const builder = createBuilder();
    applyActiveFilter(builder, { ...new PaginationQueryDto(), activ: 'true' }, 'p.activ');
    expect(builder.getParameters()).toMatchObject({ active: true });
    const history = createBuilder();
    applyActiveFilter(history, { ...new PaginationQueryDto(), activ: 'toate' }, 'p.activ');
    expect(history.expressionMap.wheres).toHaveLength(0);
  });

  it('acceptă doar sortarea din lista albă', () => {
    const builder = createBuilder();
    applySort(builder, new PaginationQueryDto(), { nume: 'p.nume' }, 'nume');
    expect(builder.expressionMap.orderBys).toEqual({ 'p.nume': 'ASC', 'p.id': 'ASC' });
    expect(() =>
      applySort(
        builder,
        { ...new PaginationQueryDto(), sort: 'constructor' },
        { nume: 'p.nume' },
        'nume',
      ),
    ).toThrow('Datele trimise nu sunt valide.');
  });
});
