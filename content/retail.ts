import type { Database, SqlValue } from 'sql.js'

export const retailSchema = {
  stores: ['id INTEGER PRIMARY KEY', 'name TEXT NOT NULL', 'city TEXT NOT NULL', 'region TEXT NOT NULL'],
  customers: ['id INTEGER PRIMARY KEY', 'name TEXT NOT NULL', 'home_store_id INTEGER NOT NULL REFERENCES stores(id)'],
  products: ['sku TEXT PRIMARY KEY', 'name TEXT NOT NULL', 'category TEXT NOT NULL', 'price NUMERIC NOT NULL'],
  inventory: ['store_id INTEGER NOT NULL REFERENCES stores(id)', 'sku TEXT NOT NULL REFERENCES products(sku)', 'qty INTEGER NOT NULL', 'reorder_point INTEGER NOT NULL', 'PRIMARY KEY (store_id, sku)'],
  orders: ['id INTEGER PRIMARY KEY', 'customer_id INTEGER NOT NULL REFERENCES customers(id)', 'store_id INTEGER NOT NULL REFERENCES stores(id)', 'ordered_on TEXT NOT NULL', 'status TEXT NOT NULL'],
  order_items: ['order_id INTEGER NOT NULL REFERENCES orders(id)', 'sku TEXT NOT NULL REFERENCES products(sku)', 'qty INTEGER NOT NULL', 'unit_price NUMERIC NOT NULL', 'PRIMARY KEY (order_id, sku)'],
  employees: ['id INTEGER PRIMARY KEY', 'name TEXT NOT NULL', 'store_id INTEGER NOT NULL REFERENCES stores(id)', 'role TEXT NOT NULL'],
}

const locations = [
  ['Memphis', 'Downtown', 'Southeast'], ['Memphis', 'East', 'Southeast'], ['Nashville', 'South', 'Southeast'],
  ['Knoxville', 'West', 'Southeast'], ['Atlanta', 'Midtown', 'Southeast'], ['Atlanta', 'North', 'Southeast'],
  ['Chicago', 'West', 'Midwest'], ['Chicago', 'South', 'Midwest'], ['Columbus', 'North', 'Midwest'],
  ['Detroit', 'East', 'Midwest'], ['Cleveland', 'West', 'Midwest'], ['St. Louis', 'South', 'Midwest'],
  ['Phoenix', 'Central', 'Southwest'], ['Phoenix', 'North', 'Southwest'], ['Tucson', 'East', 'Southwest'],
  ['Mesa', 'South', 'Southwest'], ['Albuquerque', 'West', 'Southwest'], ['El Paso', 'East', 'Southwest'],
  ['Boston', 'South', 'Northeast'], ['Providence', 'North', 'Northeast'], ['Buffalo', 'West', 'Northeast'],
  ['Hartford', 'Central', 'Northeast'], ['Newark', 'East', 'Northeast'], ['Albany', 'South', 'Northeast'],
]
const firstNames = ['Maya', 'Jordan', 'Rosa', 'Andre', 'Sam', 'Leah', 'Nina', 'Owen', 'Inez', 'Eli', 'Avery', 'Miles']
const lastNames = ['Nguyen', 'Rivera', 'Patel', 'Reed', 'Kim', 'Ortiz', 'Davis', 'Singh', 'Clark', 'Rossi', 'Ali']
const categories = [
  ['Brakes', 'Ceramic pad set', 'Brake rotor'],
  ['Electrical', 'Battery terminal pair', 'Alternator belt'],
  ['Filters', 'Oil filter', 'Cabin air filter'],
  ['Lighting', 'Headlight bulb', 'Tail light assembly'],
  ['Cooling', 'Radiator hose', 'Thermostat kit'],
  ['Tools', 'Torque wrench', 'Socket set'],
]
const sizes = ['Compact', 'Standard', 'Truck', 'Heavy-duty']
const statuses = ['picked_up', 'ready', 'cancelled']
const sku = (number: number) => 'P-' + String(number + 101)
const person = (index: number) => firstNames[index % firstNames.length] + ' ' + lastNames[Math.floor(index / firstNames.length) % lastNames.length]
const productPrice = (index: number, variant: number) => 12.5 + ((Math.floor(index / 2) * 13 + variant * 9) % 21) * 3.5

export function seedRetail(db: Database, variant = 0) {
  db.run('PRAGMA foreign_keys = ON; BEGIN')
  for (const [table, columns] of Object.entries(retailSchema)) {
    db.run('CREATE TABLE ' + table + ' (' + columns.join(', ') + ')')
  }
  function insert(table: keyof typeof retailSchema, count: number, values: (index: number) => SqlValue[]) {
    const marks = values(0).map(() => '?').join(', ')
    const statement = db.prepare('INSERT INTO ' + table + ' VALUES (' + marks + ')')
    try {
      for (let index = 0; index < count; index++) statement.run(values(index))
    } finally {
      statement.free()
    }
  }
  insert('stores', 24, (index) => [index + 1, locations[index][0] + ' ' + locations[index][1], locations[index][0], locations[index][2]])
  insert('customers', 44, (index) => [index + 1, person(index), (index * 7 + variant) % 24 + 1])
  insert('products', 48, (index) => {
    const [category, first, second] = categories[Math.floor(index / 8)]
    return [sku(index), sizes[Math.floor((index % 8) / 2)] + ' ' + (index % 2 ? second : first), category, productPrice(index, variant)]
  })
  insert('inventory', 168, (index) => {
    const store = Math.floor(index / 7)
    return [store + 1, sku((store * 5 + (index % 7) * 7 + variant * 3) % 48), (index * 11 + store + variant * 4) % 27, 3 + (index * 5 + variant) % 10]
  })
  insert('orders', 84, (index) => {
    const day = String((index * 9 + variant * 2) % 28 + 1).padStart(2, '0')
    return [index + 1, (index * 11 + variant * 3) % 35 + 1, (index * 7 + variant * 5) % 24 + 1, '2026-0' + (5 + index % 2) + '-' + day, statuses[(index + Math.floor(index / 6) + variant) % statuses.length]]
  })
  insert('order_items', 168, (index) => {
    const order = Math.floor(index / 2)
    const product = (order * 13 + index % 2 * 17 + variant * 3) % 48
    return [order + 1, sku(product), index % 4 + 1, productPrice(product, variant)]
  })
  insert('employees', 48, (index) => [index + 1, person(index + 48), Math.floor(index / 2) + 1, index % 2 ? 'Parts specialist' : 'Store lead'])
  db.run('COMMIT; PRAGMA query_only = ON')
}
