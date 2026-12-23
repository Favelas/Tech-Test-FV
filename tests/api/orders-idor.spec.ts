import { test, expect, ANA_USER_ID, BEN_USER_ID } from '../fixtures/base.fixture';

/** Ben Carter owns seed order #1 after reset. */
const BEN_SEED_ORDER_ID = 1;

test.describe('API order access @api', () => {
  test('owner can read their order by id', async ({ store }) => {
    const asOwner = await store.order(BEN_USER_ID, BEN_SEED_ORDER_ID);
    expect(asOwner.ok(), 'owner can read their order').toBeTruthy();
    const body = (await asOwner.json()) as { user_id: number; email: string };
    expect(body.user_id).toBe(BEN_USER_ID);
    expect(body.email).toBe('ben@example.com');
  });

  test('GET /api/orders/:id returns 4xx when another user requests the order', async ({ store }) => {
    test.fail(true, 'BUG-01: order-by-id does not enforce ownership');

    const asAna = await store.order(ANA_USER_ID, BEN_SEED_ORDER_ID);
    expect(asAna.status(), 'cross-user order fetch').toBeGreaterThanOrEqual(400);
    expect(asAna.status()).toBeLessThan(500);

    const body = (await asAna.json().catch(() => ({}))) as { error?: string };
    expect(body.error).toBeTruthy();
  });
});
