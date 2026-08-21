const errorHandler = require('./errorHandler');
const notFound = require('./notFound');
const AppError = require('../utils/AppError');

const mockRes = () => {
  const res = { headersSent: false, statusCode: null, body: null };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  return res;
};

const mockReq = (overrides = {}) => ({
  method: 'GET',
  originalUrl: '/api/test',
  ...overrides
});

describe('errorHandler', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('keeps operational AppError status and message', () => {
    const res = mockRes();
    errorHandler(new AppError('Insufficient balance', 400), mockReq(), res, jest.fn());

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Insufficient balance' });
  });

  it('hides unexpected internal errors in production', () => {
    process.env.NODE_ENV = 'production';
    const res = mockRes();
    errorHandler(new Error('connection string leaked'), mockReq(), res, jest.fn());

    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe('Internal server error');
    expect(res.body.stack).toBeUndefined();
  });

  it('maps mongoose duplicate key errors to 400', () => {
    const res = mockRes();
    const err = Object.assign(new Error('E11000'), { code: 11000, keyValue: { phone: '0911' } });
    errorHandler(err, mockReq(), res, jest.fn());

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe('phone already exists');
  });

  it('maps mongoose validation errors to 400', () => {
    const res = mockRes();
    const err = Object.assign(new Error('validation'), {
      name: 'ValidationError',
      errors: { amount: { message: 'amount is required' } }
    });
    errorHandler(err, mockReq(), res, jest.fn());

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe('amount is required');
  });

  it('maps expired tokens to 401', () => {
    const res = mockRes();
    errorHandler(Object.assign(new Error('jwt expired'), { name: 'TokenExpiredError' }), mockReq(), res, jest.fn());

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe('Token expired');
  });

  it('delegates to express when headers were already sent', () => {
    const res = mockRes();
    res.headersSent = true;
    const next = jest.fn();
    const err = new Error('late failure');
    errorHandler(err, mockReq(), res, next);

    expect(next).toHaveBeenCalledWith(err);
    expect(res.statusCode).toBeNull();
  });
});

describe('notFound', () => {
  it('forwards a 404 AppError for unmatched routes', () => {
    const next = jest.fn();
    notFound(mockReq({ method: 'POST', originalUrl: '/api/nope' }), mockRes(), next);

    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(404);
    expect(err.message).toContain('/api/nope');
  });
});
