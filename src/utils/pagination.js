// Shared pagination parsing and metadata builders.

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

// Clamped parsing, used by endpoints that must not be asked for huge pages
const parsePagination = (query = {}, { defaultLimit = DEFAULT_PAGE_SIZE, maxLimit = MAX_PAGE_SIZE } = {}) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

// Unclamped parsing, used by endpoints that historically accept any limit
const parsePage = (query = {}, defaultLimit = DEFAULT_PAGE_SIZE) => {
  const page = parseInt(query.page) || 1;
  const limit = parseInt(query.limit) || defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
};

const buildPagination = (page, limit, total) => {
  const pages = Math.ceil(total / limit);
  return { page, limit, total, pages, hasNextPage: page < pages, hasPrevPage: page > 1 };
};

// { page, limit, total, pages }
const buildPageInfo = (page, limit, total) => ({
  page,
  limit,
  total,
  pages: Math.ceil(total / limit),
});

// { total, page, limit, totalPages }
const buildPageMeta = (page, limit, total) => ({
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit),
});

module.exports = {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  parsePagination,
  parsePage,
  buildPagination,
  buildPageInfo,
  buildPageMeta,
};
