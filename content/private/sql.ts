export const referenceQueries: Record<string, string> = {
  'brake-parts-under-65': "SELECT sku, name, price FROM products WHERE category = 'Brakes' AND price <= 65",
  'ready-june-pickups': "SELECT id, store_id, ordered_on FROM orders WHERE status = 'ready' AND ordered_on >= '2026-06-01' AND ordered_on < '2026-07-01'",
  'store-lead-roster': "SELECT e.name AS employee_name, s.name AS store_name FROM employees e JOIN stores s ON s.id = e.store_id WHERE e.role = 'Store lead' ORDER BY s.id",
  'empty-shelves': 'SELECT i.store_id, i.sku, p.name AS product_name FROM inventory i JOIN products p ON p.sku = i.sku WHERE i.qty = 0',
  'customers-without-orders': 'SELECT c.id, c.name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL',
  'pickup-volume': "SELECT store_id, COUNT(*) AS pickup_count FROM orders WHERE status = 'picked_up' GROUP BY store_id",
  'above-category-average': 'SELECT p.sku, p.category, p.price FROM products p WHERE p.price > (SELECT AVG(other.price) FROM products other WHERE other.category = p.category)',
  'busy-counters': "SELECT store_id, COUNT(*) AS ready_count FROM orders WHERE status = 'ready' GROUP BY store_id HAVING COUNT(*) >= 2 ORDER BY ready_count DESC, store_id",
  'missing-sku-coverage': "SELECT s.id, s.name FROM stores s LEFT JOIN inventory i ON i.store_id = s.id AND i.sku = 'P-101' WHERE i.sku IS NULL",
  'reorder-shortfalls': 'WITH shortages AS (SELECT store_id, sku, reorder_point - qty AS units_needed FROM inventory) SELECT store_id, sku, units_needed FROM shortages WHERE units_needed > 0 ORDER BY units_needed DESC, store_id, sku',
  'latest-customer-order': 'WITH ranked AS (SELECT customer_id, id, ordered_on, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY ordered_on DESC, id DESC) AS position FROM orders) SELECT customer_id, id, ordered_on FROM ranked WHERE position = 1',
  'category-price-rank': 'WITH ranked AS (SELECT category, sku, price, RANK() OVER (PARTITION BY category ORDER BY price DESC) AS price_rank FROM products) SELECT category, sku, price, price_rank FROM ranked WHERE price_rank <= 2',
}
