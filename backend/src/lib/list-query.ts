import { Request } from 'express';

export interface ListQuery {
  page: number;
  pageSize: number;
  skip: number;
  search: string;
}

export function readListQuery(req: Request, defaultPageSize = 10): ListQuery {
  const page = Math.max(1, Math.floor(Number(req.query['page']) || 1));
  const requestedSize = Math.floor(Number(req.query['pageSize']) || defaultPageSize);
  const pageSize = Math.min(100, Math.max(1, requestedSize));
  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    search: typeof req.query['search'] === 'string' ? req.query['search'].trim() : '',
  };
}

export function pageMeta(page: number, pageSize: number, total: number) {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
