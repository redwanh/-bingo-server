// Shared query building helpers for list/report endpoints.

const MAX_SEARCH_LENGTH = 100;

const isValidObjectId = (id) => /^[0-9a-fA-F]{24}$/.test(id);

// Escapes regex metacharacters so user input cannot alter the query
const sanitizeSearch = (search) => {
  if (!search || typeof search !== 'string') return '';
  return search.slice(0, MAX_SEARCH_LENGTH).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').trim();
};

const buildRegexOr = (fields, search) =>
  fields.map((field) => ({ [field]: { $regex: search, $options: 'i' } }));

const buildDateRange = (startDate, endDate) => {
  if (!startDate && !endDate) return null;
  const range = {};
  if (startDate) range.$gte = new Date(startDate);
  if (endDate) range.$lte = new Date(endDate);
  return range;
};

const applyDateRange = (query, startDate, endDate, field = 'createdAt') => {
  const range = buildDateRange(startDate, endDate);
  if (range) query[field] = range;
  return query;
};

// Resolves a free-text term (name or phone) to matching user ids
const findUserIdsMatching = async (User, term) => {
  const users = await User.find({ $or: buildRegexOr(['fullName', 'phone'], term) }).select('_id');
  return users.map((u) => u._id);
};

module.exports = {
  MAX_SEARCH_LENGTH,
  isValidObjectId,
  sanitizeSearch,
  buildRegexOr,
  buildDateRange,
  applyDateRange,
  findUserIdsMatching,
};
