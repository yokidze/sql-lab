const request = require('supertest');

const app = require('../../server/app');

describe('SQL Database Lab API', () => {
  it('returns backend health', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('executes a read-only SELECT query', async () => {
    const response = await request(app)
      .post('/api/query')
      .send({ sql: 'SELECT * FROM people LIMIT 3;' });

    expect(response.status).toBe(200);
    expect(response.body.columns).toEqual(['id', 'name', 'age', 'city', 'group_name', 'specialty', 'score']);
    expect(response.body.rows).toHaveLength(3);
  });
});
