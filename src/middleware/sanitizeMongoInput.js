const sanitizeValue = (value) => {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      value[index] = sanitizeValue(item);
    });
    return value;
  }

  if (!value || typeof value !== 'object') return value;

  Object.keys(value).forEach((key) => {
    if (key.startsWith('$') || key.includes('.')) {
      delete value[key];
      return;
    }
    value[key] = sanitizeValue(value[key]);
  });

  return value;
};

const sanitizeMongoInput = (req, res, next) => {
  sanitizeValue(req.body);
  sanitizeValue(req.query);
  sanitizeValue(req.params);
  next();
};

module.exports = sanitizeMongoInput;
