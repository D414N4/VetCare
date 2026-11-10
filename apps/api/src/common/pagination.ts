import type { Paginated } from '@vetcare/shared';
import type { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import type { ActivePaginationQueryDto, PaginationQueryDto } from './dto/pagination-query.dto';
import { validationError } from './validation';

export async function paginate<T extends ObjectLiteral>(
  builder: SelectQueryBuilder<T>,
  query: PaginationQueryDto,
): Promise<Paginated<T>> {
  const [items, total] = await builder
    .skip((query.page - 1) * query.pageSize)
    .take(query.pageSize)
    .getManyAndCount();
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export function applySearch<T extends ObjectLiteral>(
  builder: SelectQueryBuilder<T>,
  search: string | undefined,
  fields: string[],
): void {
  const terms = search?.trim().split(/\s+/).filter(Boolean) ?? [];
  terms.forEach((term, index) => {
    const parameter = `search${index}`;
    builder.andWhere(
      `(${fields.map((field) => `unaccent(lower(${field})) LIKE unaccent(lower(:${parameter}))`).join(' OR ')})`,
      { [parameter]: `%${term}%` },
    );
  });
}

export function applyActiveFilter<T extends ObjectLiteral>(
  builder: SelectQueryBuilder<T>,
  query: ActivePaginationQueryDto,
  field: string,
): void {
  if (query.activ !== 'toate')
    builder.andWhere(`${field} = :active`, { active: query.activ === 'true' });
}

export function applySort<T extends ObjectLiteral>(
  builder: SelectQueryBuilder<T>,
  query: PaginationQueryDto,
  fields: Record<string, string>,
  defaultField: string,
  defaultOrder: 'asc' | 'desc' = 'asc',
): void {
  const sort = query.sort ?? defaultField;
  if (!Object.hasOwn(fields, sort))
    throw validationError({ sort: 'Câmpul de sortare nu este valid.' });
  builder.orderBy(fields[sort], (query.order ?? defaultOrder) === 'asc' ? 'ASC' : 'DESC');
  builder.addOrderBy(`${builder.alias}.id`, 'ASC');
}
