import type { ChoiceProblem, Difficulty, SqlProblem } from './types.ts'

function sql(
  id: string, title: string, difficulty: Difficulty, pattern: string, prompt: string,
  columns: string[], ordered: boolean, hints: SqlProblem['hints'],
): SqlProblem {
  return { id, title, difficulty, pattern, prompt, columns, ordered, hints, track: 'sql', type: 'sql',
    starter: '-- Write one SQLite query.\n' }
}

export const sqlProblems = [
  sql('brake-parts-under-65', 'Brake Parts Under $65', 'Easy', 'Filtering',
    'Pull the catalog entries in the **Brakes** category priced at **$65 or less**. Prices are stored in dollars.',
    ['sku', 'name', 'price'], false, ['Which table owns the price?', 'Use two filters on the product catalog.', 'Keep rows in Brakes whose price is at most 65 and project the three catalog columns.']),
  sql('ready-june-pickups', 'Ready June Pickups', 'Easy', 'Date filters',
    'Find orders in **ready** status placed during **June 2026**, including both month boundaries. Dates use ISO text.',
    ['id', 'store_id', 'ordered_on'], false, ['What is the earliest timestamp you want?', 'Use a half-open date range and filter by status.', 'Take ready rows dated at or after June 1 and before July 1.']),
  sql('store-lead-roster', 'Store Lead Roster', 'Easy', 'Inner join',
    'List **Store lead** employees with the name of the store where they work. Sort by store ID ascending.',
    ['employee_name', 'store_name'], true, ['Which employee column points to the store?', 'Join employees to stores using the foreign key.', 'Filter to the lead role, select both names, and order on the store ID.']),
  sql('empty-shelves', 'Empty Shelves', 'Easy', 'Inner join',
    'Report inventory records whose **qty is zero**, including the product name. A SKU with no inventory record is out of scope here.',
    ['store_id', 'sku', 'product_name'], false, ['Which table distinguishes an empty shelf from a missing shelf?', 'Join recorded inventory to products by SKU.', 'Keep zero-quantity inventory rows and output their store, SKU, and product name.']),
  sql('customers-without-orders', 'Customers Without Orders', 'Easy', 'LEFT JOIN',
    'Find customers who have **never placed an order**. An order of any status counts.',
    ['customer_id', 'customer_name'], false, ['Which table must keep all its rows during the join?', 'LEFT JOIN orders, then check whether the order key is NULL.', 'Start from customers and join orders by customer ID. Retain customers whose joined order ID is null.']),
  sql('pickup-volume', 'Pickup Volume by Store', 'Easy', 'GROUP BY',
    'Count **picked_up** orders by store. Only include stores with at least one matching order.',
    ['store_id', 'pickup_count'], false, ['What is the unit of one output row?', 'Filter rows before grouping them by store.', 'Filter to picked_up, group by store ID, and count the orders in each group.']),
  sql('above-category-average', 'Above the Category Average', 'Medium', 'Correlated subquery',
    'Find products with a price **strictly above the average for their own category**.',
    ['sku', 'category', 'price'], false, ['The benchmark depends on the current product’s category.', 'A correlated subquery can calculate a category average for each current row.', 'For each catalog row compare its price to the average price of rows in the same category.']),
  sql('busy-counters', 'Busy Counters', 'Medium', 'GROUP BY / HAVING',
    'List stores with **at least two ready orders**. Return their IDs and ready order counts, ordered by count descending, then store ID ascending.',
    ['store_id', 'ready_count'], true, ['Do you know the count before grouping?', 'Use HAVING after grouping to filter by an aggregate.', 'Filter to ready, group by store, keep counts of at least two, and apply both sort keys.']),
  sql('missing-sku-coverage', 'Missing SKU Coverage', 'Medium', 'LEFT JOIN',
    'List every store that has **no inventory record for P-101**. A recorded zero quantity does not count as missing.',
    ['store_id', 'store_name'], false, ['A store with other SKUs may still be missing this one.', 'Keep the target-SKU restriction inside the LEFT JOIN condition.', 'Start from all stores, match inventory for the requested SKU only, and keep unmatched stores.']),
  sql('reorder-shortfalls', 'Reorder Shortfalls', 'Medium', 'CTE / Inventory',
    'For each inventory row **below** its reorder point, report the store ID, SKU, and number of units needed to reach the reorder point. Include zero stock. Sort by units needed descending, then store ID and SKU ascending.',
    ['store_id', 'sku', 'units_needed'], true, ['How can you express units needed using two inventory columns?', 'A CTE can compute the shortage before you filter and sort it.', 'Compute reorder point minus quantity, keep positive results, and sort using all three stated keys.']),
  sql('latest-customer-order', 'Latest Customer Order', 'Medium', 'ROW_NUMBER',
    'Find the latest order for each customer with an order. Use the greatest order ID to break ties on the same date. Include all statuses.',
    ['customer_id', 'order_id', 'ordered_on'], false, ['Do you need to rank orders across customers or within each customer?', 'Use ROW_NUMBER partitioned by customer, with the date and order ID descending.', 'Rank in a subquery or CTE, select number one for each customer, and return the three columns.']),
  sql('category-price-rank', 'Category Price Leaders', 'Medium', 'RANK',
    'Give products a descending price rank within their category. **Ties share a rank and leave gaps.** Return rows with rank **1 or 2**, including ties.',
    ['category', 'sku', 'price', 'price_rank'], false, ['What differs between ROW_NUMBER, RANK, and DENSE_RANK when two prices tie?', 'Rank by price inside each category and keep the SKU out of the window sort.', 'Calculate RANK in an inner query by category and descending price, then filter ranks in the outer query.']),
]

const concepts: Omit<ChoiceProblem, 'track' | 'type'>[] = [
  { id: 'db-normalize', title: 'One Address per Store', difficulty: 'Easy', pattern: 'Normalization',
    prompt: 'An order export repeats a store address on every row. Where should the address live in a normalized database?',
    options: ['In every order row', 'In the store table, referenced by an ID from orders', 'In every product row', 'In the order quantity field'] },
  { id: 'db-index', title: 'Index the Order History', difficulty: 'Medium', pattern: 'Indexes',
    prompt: 'A page frequently finds orders for one customer and sorts them by ordered_on. Which index is the best candidate?',
    options: ['An index on status only', 'An index on price', 'An index on ordered_on and product SKU', 'A composite index on customer_id followed by ordered_on'] },
  { id: 'db-primary', title: 'Identify One Inventory Row', difficulty: 'Easy', pattern: 'Primary keys',
    prompt: 'A SKU can appear in many stores, and a store stocks many SKUs. One inventory row describes one store and SKU. What uniquely identifies the row?',
    options: ['The combination of store ID and SKU', 'SKU alone', 'Store ID alone', 'The quantity on hand'] },
  { id: 'db-foreign', title: 'Reject an Order for a Missing Store', difficulty: 'Easy', pattern: 'Foreign keys',
    prompt: 'Which database rule prevents an order from pointing to a nonexistent store?',
    options: ['An index on order status', 'A higher transaction timeout', 'A foreign key from orders.store_id to stores.id', 'A default order date'] },
  { id: 'db-model', title: 'Choose an Inventory Data Model', difficulty: 'Medium', pattern: 'Relational vs. NoSQL',
    prompt: 'The inventory app needs enforced links among orders, order lines, customers, and products, with frequent joins. Which design fits these requirements most directly?',
    options: ['A flat key-value cache as the only data store', 'A relational database with foreign keys', 'One document per SKU with all orders copied into each document', 'A log containing only SKU names'] },
  { id: 'db-atomicity', title: 'All or Nothing Transfer', difficulty: 'Easy', pattern: 'ACID',
    prompt: 'A transfer subtracts parts from one store and adds them to another. Both operations must succeed or both must roll back. Which ACID property describes this?',
    options: ['Durability', 'Isolation', 'Consistency', 'Atomicity'] },
]

export const sqlQuestions: ChoiceProblem[] = concepts.map((problem) => ({ ...problem, track: 'sql', type: 'choice' }))
