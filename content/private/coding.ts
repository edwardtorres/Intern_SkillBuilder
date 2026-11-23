import type { Language, TestCase } from '../types.ts'

interface GradingData {
  hidden: TestCase[]
  reference: Record<Language, string>
}

function grading(hidden: TestCase[], javascript: string[], python: string[]): GradingData {
  return { hidden, reference: { javascript: javascript.join('\n'), python: python.join('\n') } }
}

export const codingGrading: Record<string, GradingData> = {
  'mirror-sku': grading(
    [{ args: ['...'], expected: true }, { args: ['0P'], expected: false }, { args: ['A1:a'], expected: true }],
    ['function mirrorSku(sku) {', '  const clean = sku.toLowerCase().replace(/[^a-z0-9]/g, "");', '  return clean === [...clean].reverse().join("");', '}'],
    ['def mirrorSku(sku):', '    clean = "".join(c.lower() for c in sku if c.isalnum())', '    return clean == clean[::-1]']),
  'matching-vouchers': grading(
    [{ args: [[2, 2, 5], 7], expected: [0, 2] }, { args: [[-4, 0, 4, 1], 0], expected: [0, 2] }, { args: [[0], 0], expected: [] }],
    ['function matchingVouchers(discounts, target) {', '  const first = new Map();', '  for (const [i, value] of discounts.entries()) {', '    if (first.has(target - value)) return [first.get(target - value), i];', '    if (!first.has(value)) first.set(value, i);', '  }', '  return [];', '}'],
    ['def matchingVouchers(discounts, target):', '    first = {}', '    for i, value in enumerate(discounts):', '        if target - value in first:', '            return [first[target - value], i]', '        first.setdefault(value, i)', '    return []']),
  'sealed-crates': grading(
    [{ args: [''], expected: true }, { args: [')('], expected: false }, { args: ['{{}'], expected: false }],
    ['function sealedCrates(manifest) {', '  const match = { ")": "(", "]": "[", "}": "{" };', '  const open = [];', '  for (const char of manifest) {', '    if (!(char in match)) open.push(char);', '    else if (open.pop() !== match[char]) return false;', '  }', '  return open.length === 0;', '}'],
    ['def sealedCrates(manifest):', '    match = {")": "(", "]": "[", "}": "{"}', '    stack = []', '    for char in manifest:', '        if char not in match:', '            stack.append(char)', '        elif not stack or stack.pop() != match[char]:', '            return False', '    return not stack']),
  'order-dedupe': grading(
    [{ args: [['A', 'a', 'A', '__proto__']], expected: ['A', 'a', '__proto__'] }, { args: [['0', '0', '0']], expected: ['0'] }],
    ['function dedupeOrders(orders) {', '  return Array.from(new Set(orders));', '}'],
    ['def dedupeOrders(orders):', '    return list(dict.fromkeys(orders))']),
  'shelf-lookup': grading(
    [{ args: [[], 4], expected: -1 }, { args: [[2], 2], expected: 0 }, { args: [[-1, 0, 400], 400], expected: 2 }],
    ['function shelfLookup(skus, target) {', '  let low = 0;', '  let high = skus.length - 1;', '  while (low <= high) {', '    const mid = Math.floor((low + high) / 2);', '    if (skus[mid] === target) return mid;', '    if (skus[mid] < target) low = mid + 1;', '    else high = mid - 1;', '  }', '  return -1;', '}'],
    ['def shelfLookup(skus, target):', '    lo, hi = 0, len(skus) - 1', '    while lo <= hi:', '        mid = (lo + hi) // 2', '        if skus[mid] == target:', '            return mid', '        if skus[mid] < target:', '            lo = mid + 1', '        else:', '            hi = mid - 1', '    return -1']),
  'closest-stores': grading(
    [{ args: [[[30, 0], [12, 0], [1, 10]]], expected: [12, 30, 1] }, { args: [[[101, 6]]], expected: [101] }],
    ['function closestStores(stores) {', '  return [...stores].sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(([id]) => id);', '}'],
    ['def closestStores(stores):', '    return [entry[0] for entry in sorted(stores, key=lambda entry: (entry[1], entry[0]))]']),
  'restock-queue': grading(
    [{ args: [[null, null]], expected: [] }, { args: [['A', 'A', null, null, 'B']], expected: ['A', 'A'] }],
    ['function restockQueue(events) {', '  const pending = [], finished = [];', '  let head = 0;', '  for (const event of events) {', '    if (event !== null) pending.push(event);', '    else if (head < pending.length) finished.push(pending[head++]);', '  }', '  return finished;', '}'],
    ['def restockQueue(events):', '    from collections import deque', '    pending, finished = deque(), []', '    for event in events:', '        if event is not None:', '            pending.append(event)', '        elif pending:', '            finished.append(pending.popleft())', '    return finished']),
  'compatible-count': grading(
    [{ args: [['A', ['A'], ['B', ['C', 'D']]]], expected: 5 }, { args: [[]], expected: 0 }],
    ['function compatibleCount(catalog) {', '  return catalog.reduce((count, item) => count + (Array.isArray(item) ? compatibleCount(item) : 1), 0);', '}'],
    ['def compatibleCount(catalog):', '    return sum(compatibleCount(item) if isinstance(item, list) else 1 for item in catalog)']),
  'busiest-window': grading(
    [{ args: [[0, 0, 7], 1], expected: 7 }, { args: [[3, 4], 0], expected: 0 }, { args: [[3, 4], 2], expected: 7 }],
    ['function busiestWindow(counts, width) {', '  if (width <= 0 || width > counts.length) return 0;', '  let window = counts.slice(0, width).reduce((sum, n) => sum + n, 0);', '  let best = window;', '  for (let i = width; i < counts.length; i++) {', '    window += counts[i] - counts[i - width];', '    best = Math.max(best, window);', '  }', '  return best;', '}'],
    ['def busiestWindow(counts, width):', '    if width <= 0 or width > len(counts):', '        return 0', '    current = best = sum(counts[:width])', '    for i in range(width, len(counts)):', '        current += counts[i] - counts[i - width]', '        best = max(best, current)', '    return best']),
  'warehouse-route': grading(
    [{ args: [[[0]]], expected: 0 }, { args: [[[1]]], expected: -1 }, { args: [[[0, 0, 0], [0, 1, 0], [0, 0, 0]]], expected: 4 }],
    ['function warehouseRoute(floor) {', '  const h = floor.length, w = floor[0].length;', '  if (floor[0][0] || floor[h - 1][w - 1]) return -1;', '  const queue = [[0, 0, 0]], seen = new Set([0]);', '  for (let i = 0; i < queue.length; i++) {', '    const [row, col, steps] = queue[i];', '    if (row === h - 1 && col === w - 1) return steps;', '    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {', '      const r = row + dr, c = col + dc, key = r * w + c;', '      if (r < 0 || r >= h || c < 0 || c >= w || floor[r][c] || seen.has(key)) continue;', '      seen.add(key);', '      queue.push([r, c, steps + 1]);', '    }', '  }', '  return -1;', '}'],
    ['def warehouseRoute(floor):', '    from collections import deque', '    rows, cols = len(floor), len(floor[0])', '    if floor[0][0] or floor[-1][-1]:', '        return -1', '    queue = deque([(0, 0, 0)])', '    seen = {(0, 0)}', '    while queue:', '        r, c, steps = queue.popleft()', '        if (r, c) == (rows - 1, cols - 1):', '            return steps', '        for nr, nc in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)):', '            if 0 <= nr < rows and 0 <= nc < cols and not floor[nr][nc] and (nr, nc) not in seen:', '                seen.add((nr, nc))', '                queue.append((nr, nc, steps + 1))', '    return -1']),
  'reroute-chain': grading(
    [{ args: [{ sku: 'X', next: null }], expected: { sku: 'X', next: null } }, { args: [{ sku: 'X', next: { sku: 'Y', next: { sku: 'Z', next: null } } }], expected: { sku: 'Z', next: { sku: 'Y', next: { sku: 'X', next: null } } } }],
    ['function rerouteChain(head) {', '  let previous = null;', '  while (head !== null) {', '    const next = head.next;', '    head.next = previous;', '    previous = head;', '    head = next;', '  }', '  return previous;', '}'],
    ['def rerouteChain(head):', '    previous = None', '    while head is not None:', '        next_node = head["next"]', '        head["next"] = previous', '        previous, head = head, next_node', '    return previous']),
  'branch-coverage': grading(
    [{ args: [{ stock: -3, left: { stock: -5, left: null, right: null }, right: null }], expected: -8 }, { args: [{ stock: -1, left: null, right: null }], expected: -1 }],
    ['function branchCoverage(root) {', '  if (!root) return 0;', '  function walk(node) {', '    if (!node.left && !node.right) return node.stock;', '    const children = [node.left, node.right].filter(Boolean);', '    return node.stock + Math.max(...children.map(walk));', '  }', '  return walk(root);', '}'],
    ['def branchCoverage(root):', '    if root is None:', '        return 0', '    children = [root[key] for key in ("left", "right") if root[key] is not None]', '    return root["stock"] + max((branchCoverage(child) for child in children), default=0)']),
  'merge-part-bins': grading(
    [{ args: [[-8, -2, 4], [-8, 0]], expected: [-8, -8, -2, 0, 4] }, { args: [[], []], expected: [] }, { args: [[1, 2], []], expected: [1, 2] }],
    [`function mergePartBins(left, right) {
  const merged = [];
  let a = 0, b = 0;
  while (a < left.length && b < right.length) {
    merged.push(left[a] <= right[b] ? left[a++] : right[b++]);
  }
  return merged.concat(left.slice(a), right.slice(b));
}`],
    [`def mergePartBins(left, right):
    merged = []
    a = b = 0
    while a < len(left) and b < len(right):
        if left[a] <= right[b]:
            merged.append(left[a])
            a += 1
        else:
            merged.append(right[b])
            b += 1
    return merged + left[a:] + right[b:]`]),
  'first-single-sku': grading(
    [{ args: [[]], expected: '' }, { args: [['__proto__', 'a', 'A', '__proto__']], expected: 'a' }, { args: [['A', 'A', 'B']], expected: 'B' }],
    [`function firstSingleSku(arrivals) {
  const counts = new Map();
  for (const sku of arrivals) counts.set(sku, (counts.get(sku) ?? 0) + 1);
  return arrivals.find(sku => counts.get(sku) === 1) ?? "";
}`],
    [`def firstSingleSku(arrivals):
    from collections import Counter
    counts = Counter(arrivals)
    return next((sku for sku in arrivals if counts[sku] == 1), "")`]),
  'undo-picks': grading(
    [{ args: [[]], expected: [] }, { args: [['A', 'A', 'UNDO', 'B', 'B']], expected: ['A', 'B', 'B'] }, { args: [['UNDO', 'undo']], expected: ['undo'] }],
    [`function undoPicks(events) {
  const picks = [];
  for (const event of events) {
    if (event === "UNDO") picks.pop();
    else picks.push(event);
  }
  return picks;
}`],
    [`def undoPicks(events):
    picks = []
    for event in events:
        if event == "UNDO":
            if picks:
                picks.pop()
        else:
            picks.append(event)
    return picks`]),
  'rotate-pickups': grading(
    [{ args: [[], 999], expected: [] }, { args: [['A', 'B', 'C'], 1_000_000_000], expected: ['B', 'C', 'A'] }, { args: [['A', 'A', 'B'], 0], expected: ['A', 'A', 'B'] }],
    [`function rotatePickups(orders, steps) {
  if (!orders.length) return [];
  const start = steps % orders.length;
  return orders.slice(start).concat(orders.slice(0, start));
}`],
    [`def rotatePickups(orders, steps):
    if not orders:
        return []
    start = steps % len(orders)
    return orders[start:] + orders[:start]`]),
  'shelf-insertion': grading(
    [{ args: [[], 91], expected: 0 }, { args: [[0, 3], 6], expected: 2 }, { args: [[-3, -3, -2], -3], expected: 0 }],
    [`function shelfInsertion(skus, target) {
  let lo = 0, hi = skus.length;
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (skus[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}`],
    [`def shelfInsertion(skus, target):
    from bisect import bisect_left
    return bisect_left(skus, target)`]),
  'transfer-midpoint': grading(
    [{ args: [{ sku: 'X', next: null }], expected: 'X' },
      { args: [{ sku: 'A', next: { sku: 'J', next: { sku: 'K', next: null } } }], expected: 'J' },
      { args: [{ sku: 'A', next: { sku: 'B', next: null } }], expected: 'B' }],
    [`function transferMidpoint(head) {
  let slow = head, fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow?.sku ?? "";
}`],
    [`def transferMidpoint(head):
    slow = fast = head
    while fast is not None and fast["next"] is not None:
        slow = slow["next"]
        fast = fast["next"]["next"]
    return slow["sku"] if slow is not None else ""`]),
  'branch-level-stock': grading(
    [{ args: [{ stock: -10, left: null, right: { stock: 0, left: { stock: 0, left: null, right: null }, right: null } }], expected: [-10, 0, 0] },
      { args: [{ stock: 5, left: { stock: 7, left: null, right: null }, right: { stock: 9, left: null, right: null } }], expected: [5, 16] }],
    [`function branchLevelStock(root) {
  let level = root ? [root] : [];
  const totals = [];
  while (level.length) {
    totals.push(level.reduce((sum, node) => sum + node.stock, 0));
    level = level.flatMap(node => [node.left, node.right].filter(Boolean));
  }
  return totals;
}`],
    [`def branchLevelStock(root):
    level = [root] if root else []
    totals = []
    while level:
        totals.append(sum(node["stock"] for node in level))
        level = [node[key] for node in level for key in ("left", "right") if node[key] is not None]
    return totals`]),
  'longest-quiet-shift': grading(
    [{ args: [[9, 9], 8], expected: 0 }, { args: [[], 0], expected: 0 }, { args: [[2, 0, 2, 0, 2], 4], expected: 4 }],
    [`function longestQuietShift(loads, budget) {
  let left = 0, sum = 0, best = 0;
  for (let right = 0; right < loads.length; right++) {
    sum += loads[right];
    while (sum > budget) sum -= loads[left++];
    best = Math.max(best, right - left + 1);
  }
  return best;
}`],
    [`def longestQuietShift(loads, budget):
    left = total = best = 0
    for right, load in enumerate(loads):
        total += load
        while total > budget:
            total -= loads[left]
            left += 1
        best = max(best, right - left + 1)
    return best`]),
}
