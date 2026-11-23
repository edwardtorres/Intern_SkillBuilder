export const javaReferences: Record<string, string> = {
  'merge-part-bins': `int[] mergePartBins(int[] left, int[] right) {
    int[] merged = new int[left.length + right.length];
    int a = 0, b = 0;
    for (int i = 0; i < merged.length; i++) {
        if (b == right.length || (a < left.length && left[a] <= right[b])) merged[i] = left[a++];
        else merged[i] = right[b++];
    }
    return merged;
}`,
  'first-single-sku': `String firstSingleSku(String[] arrivals) {
    Map<String, Integer> counts = new HashMap<>();
    for (String sku : arrivals) counts.merge(sku, 1, Integer::sum);
    for (String sku : arrivals) if (counts.get(sku) == 1) return sku;
    return "";
}`,
  'undo-picks': `String[] undoPicks(String[] events) {
    List<String> picks = new ArrayList<>();
    for (String event : events) {
        if (!event.equals("UNDO")) picks.add(event);
        else if (!picks.isEmpty()) picks.remove(picks.size() - 1);
    }
    return picks.toArray(new String[0]);
}`,
  'rotate-pickups': `String[] rotatePickups(String[] orders, int steps) {
    String[] result = new String[orders.length];
    if (orders.length == 0) return result;
    int start = steps % orders.length;
    for (int i = 0; i < orders.length; i++) result[i] = orders[(start + i) % orders.length];
    return result;
}`,
  'shelf-insertion': `int shelfInsertion(int[] skus, int target) {
    int lo = 0, hi = skus.length;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (skus[mid] < target) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}`,
  'transfer-midpoint': `String transferMidpoint(ListNode head) {
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
    }
    return slow == null ? "" : slow.sku;
}`,
  'branch-level-stock': `int[] branchLevelStock(TreeNode root) {
    if (root == null) return new int[0];
    Deque<TreeNode> pending = new ArrayDeque<>();
    List<Integer> totals = new ArrayList<>();
    pending.add(root);
    while (!pending.isEmpty()) {
        long total = 0;
        for (int left = pending.size(); left > 0; left--) {
            TreeNode node = pending.remove();
            total += node.stock;
            if (node.left != null) pending.add(node.left);
            if (node.right != null) pending.add(node.right);
        }
        totals.add((int) total);
    }
    return totals.stream().mapToInt(Integer::intValue).toArray();
}`,
  'longest-quiet-shift': `int longestQuietShift(int[] loads, int budget) {
    int left = 0, total = 0, best = 0;
    for (int right = 0; right < loads.length; right++) {
        total += loads[right];
        while (total > budget) total -= loads[left++];
        best = Math.max(best, right - left + 1);
    }
    return best;
}`,
  'mirror-sku': `boolean mirrorSku(String sku) {
    int left = 0, right = sku.length() - 1;
    while (left < right) {
        if (!Character.isLetterOrDigit(sku.charAt(left))) { left++; continue; }
        if (!Character.isLetterOrDigit(sku.charAt(right))) { right--; continue; }
        if (Character.toLowerCase(sku.charAt(left++)) != Character.toLowerCase(sku.charAt(right--))) return false;
    }
    return true;
}`,
  'matching-vouchers': `int[] matchingVouchers(int[] discounts, int target) {
    Map<Long, Integer> first = new HashMap<>();
    for (int i = 0; i < discounts.length; i++) {
        long value = discounts[i];
        Integer match = first.get(target - value);
        if (match != null) return new int[]{match, i};
        first.putIfAbsent(value, i);
    }
    return new int[0];
}`,
  'sealed-crates': `boolean sealedCrates(String manifest) {
    Deque<Character> expected = new ArrayDeque<>();
    for (char bracket : manifest.toCharArray()) {
        if (bracket == '(') expected.push(')');
        else if (bracket == '[') expected.push(']');
        else if (bracket == '{') expected.push('}');
        else if (expected.isEmpty() || expected.pop() != bracket) return false;
    }
    return expected.isEmpty();
}`,
  'order-dedupe': `String[] dedupeOrders(String[] orders) {
    return new LinkedHashSet<>(Arrays.asList(orders)).toArray(new String[0]);
}`,
  'shelf-lookup': `int shelfLookup(int[] skus, int target) {
    return Math.max(-1, Arrays.binarySearch(skus, target));
}`,
  'closest-stores': `int[] closestStores(int[][] stores) {
    Arrays.sort(stores, Comparator.comparingInt((int[] store) -> store[1]).thenComparingInt(store -> store[0]));
    return Arrays.stream(stores).mapToInt(store -> store[0]).toArray();
}`,
  'restock-queue': `String[] restockQueue(String[] events) {
    Deque<String> waiting = new ArrayDeque<>();
    List<String> complete = new ArrayList<>();
    for (String event : events) {
        if (event != null) waiting.addLast(event);
        else if (!waiting.isEmpty()) complete.add(waiting.removeFirst());
    }
    return complete.toArray(new String[0]);
}`,
  'compatible-count': `int compatibleCount(Object[] catalog) {
    int count = 0;
    for (Object item : catalog) count += item instanceof String ? 1 : compatibleCount((Object[]) item);
    return count;
}`,
  'busiest-window': `int busiestWindow(int[] counts, int width) {
    if (width <= 0 || width > counts.length) return 0;
    int window = 0, best = 0;
    for (int i = 0; i < counts.length; i++) {
        window += counts[i];
        if (i >= width) window -= counts[i - width];
        if (i >= width - 1) best = Math.max(best, window);
    }
    return best;
}`,
  'warehouse-route': `int warehouseRoute(int[][] floor) {
    int rows = floor.length, cols = floor[0].length;
    if (floor[0][0] != 0 || floor[rows - 1][cols - 1] != 0) return -1;
    int[][] directions = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    Deque<int[]> queue = new ArrayDeque<>();
    queue.add(new int[]{0, 0, 0});
    floor[0][0] = 1;
    while (!queue.isEmpty()) {
        int[] cell = queue.removeFirst();
        if (cell[0] == rows - 1 && cell[1] == cols - 1) return cell[2];
        for (int[] step : directions) {
            int row = cell[0] + step[0], col = cell[1] + step[1];
            if (row < 0 || row >= rows || col < 0 || col >= cols || floor[row][col] != 0) continue;
            queue.add(new int[]{row, col, cell[2] + 1});
            floor[row][col] = 1;
        }
    }
    return -1;
}`,
  'reroute-chain': `ListNode rerouteChain(ListNode head) {
    ListNode previous = null;
    while (head != null) {
        ListNode next = head.next;
        head.next = previous;
        previous = head;
        head = next;
    }
    return previous;
}`,
  'branch-coverage': `int branchCoverage(TreeNode root) {
    if (root == null) return 0;
    if (root.left == null) return root.stock + branchCoverage(root.right);
    if (root.right == null) return root.stock + branchCoverage(root.left);
    return root.stock + Math.max(branchCoverage(root.left), branchCoverage(root.right));
}`,
  'java-private-stock': `static class Stock {
    private int quantity;
    Stock(int initial) { quantity = Math.max(0, initial); }
    public void adjust(int change) { quantity = Math.max(0, quantity + change); }
    public int getQuantity() { return quantity; }
}

int adjustStock(int initial, int change) {
    Stock stock = new Stock(initial);
    stock.adjust(change);
    return stock.getQuantity();
}`,
  'java-price-overloads': `int quote(int unitPrice, int qty) {
    return unitPrice * qty;
}

int quote(int unitPrice, int qty, int fee) {
    return quote(unitPrice, qty) + fee;
}

int priceQuote(int unitPrice, int qty, int fee) {
    return fee > 0 ? quote(unitPrice, qty, fee) : quote(unitPrice, qty);
}`,
  'java-delivery-policy': `interface Delivery {
    int quote(int distance);
}

static class Standard implements Delivery {
    public int quote(int distance) { return 200 + 20 * distance; }
}

static class Express implements Delivery {
    public int quote(int distance) { return 500 + 40 * distance; }
}

int deliveryQuote(boolean express, int distance) {
    Delivery delivery = express ? new Express() : new Standard();
    return delivery.quote(distance);
}`,
}
