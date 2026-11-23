export const cppReferences: Record<string, string> = {
  'merge-part-bins': `vector<int> mergePartBins(vector<int> left, vector<int> right) {
    vector<int> merged(left.size() + right.size());
    merge(left.begin(), left.end(), right.begin(), right.end(), merged.begin());
    return merged;
}`,
  'first-single-sku': `string firstSingleSku(vector<string> arrivals) {
    unordered_map<string, int> counts;
    for (const string& sku : arrivals) ++counts[sku];
    for (const string& sku : arrivals) if (counts[sku] == 1) return sku;
    return "";
}`,
  'undo-picks': `vector<string> undoPicks(vector<string> events) {
    vector<string> picks;
    for (const string& event : events) {
        if (event != "UNDO") picks.push_back(event);
        else if (!picks.empty()) picks.pop_back();
    }
    return picks;
}`,
  'rotate-pickups': `vector<string> rotatePickups(vector<string> orders, int steps) {
    if (!orders.empty()) rotate(orders.begin(), orders.begin() + steps % orders.size(), orders.end());
    return orders;
}`,
  'shelf-insertion': `int shelfInsertion(vector<int> skus, int target) {
    return static_cast<int>(lower_bound(skus.begin(), skus.end(), target) - skus.begin());
}`,
  'transfer-midpoint': `string transferMidpoint(ListNode* head) {
    ListNode *slow = head, *fast = head;
    while (fast && fast->next) {
        slow = slow->next;
        fast = fast->next->next;
    }
    return slow ? slow->sku : "";
}`,
  'branch-level-stock': `vector<int> branchLevelStock(TreeNode* root) {
    if (!root) return {};
    queue<TreeNode*> pending;
    vector<int> totals;
    pending.push(root);
    while (!pending.empty()) {
        long long total = 0;
        for (auto left = pending.size(); left > 0; --left) {
            TreeNode* node = pending.front();
            pending.pop();
            total += node->stock;
            if (node->left) pending.push(node->left);
            if (node->right) pending.push(node->right);
        }
        totals.push_back(static_cast<int>(total));
    }
    return totals;
}`,
  'longest-quiet-shift': `int longestQuietShift(vector<int> loads, int budget) {
    int left = 0, total = 0, best = 0;
    for (int right = 0; right < static_cast<int>(loads.size()); ++right) {
        total += loads[right];
        while (total > budget) total -= loads[left++];
        best = max(best, right - left + 1);
    }
    return best;
}`,
  'mirror-sku': `bool mirrorSku(string sku) {
    string cleaned;
    for (unsigned char c : sku) {
        if (isalnum(c)) cleaned += static_cast<char>(tolower(c));
    }
    return equal(cleaned.begin(), cleaned.end(), cleaned.rbegin());
}`,
  'matching-vouchers': `vector<int> matchingVouchers(vector<int> discounts, int target) {
    unordered_map<long long, int> first;
    for (int i = 0; i < static_cast<int>(discounts.size()); i++) {
        long long value = discounts[i];
        auto match = first.find(target - value);
        if (match != first.end()) return {match->second, i};
        first.emplace(value, i);
    }
    return {};
}`,
  'sealed-crates': `bool sealedCrates(string manifest) {
    stack<char> expected;
    for (char bracket : manifest) {
        if (bracket == '(') expected.push(')');
        else if (bracket == '[') expected.push(']');
        else if (bracket == '{') expected.push('}');
        else {
            if (expected.empty() || expected.top() != bracket) return false;
            expected.pop();
        }
    }
    return expected.empty();
}`,
  'order-dedupe': `vector<string> dedupeOrders(vector<string> orders) {
    unordered_set<string> seen;
    vector<string> unique;
    for (const string& order : orders) {
        if (seen.insert(order).second) unique.push_back(order);
    }
    return unique;
}`,
  'shelf-lookup': `int shelfLookup(vector<int> skus, int target) {
    auto found = lower_bound(skus.begin(), skus.end(), target);
    return found != skus.end() && *found == target ? static_cast<int>(found - skus.begin()) : -1;
}`,
  'closest-stores': `vector<int> closestStores(vector<vector<int>> stores) {
    sort(stores.begin(), stores.end(), [](const vector<int>& a, const vector<int>& b) {
        return a[1] == b[1] ? a[0] < b[0] : a[1] < b[1];
    });
    vector<int> ids;
    for (const auto& store : stores) ids.push_back(store[0]);
    return ids;
}`,
  'restock-queue': `vector<string> restockQueue(vector<optional<string>> events) {
    queue<string> waiting;
    vector<string> complete;
    for (const auto& event : events) {
        if (event) waiting.push(*event);
        else if (!waiting.empty()) {
            complete.push_back(waiting.front());
            waiting.pop();
        }
    }
    return complete;
}`,
  'compatible-count': `int compatibleCount(const vector<CatalogEntry>& catalog) {
    int count = 0;
    for (const CatalogEntry& item : catalog) count += item.isPart ? 1 : compatibleCount(item.children);
    return count;
}`,
  'busiest-window': `int busiestWindow(vector<int> counts, int width) {
    int size = static_cast<int>(counts.size());
    if (width <= 0 || width > size) return 0;
    int window = accumulate(counts.begin(), counts.begin() + width, 0);
    int best = window;
    for (int i = width; i < size; i++) {
        window += counts[i] - counts[i - width];
        best = max(best, window);
    }
    return best;
}`,
  'warehouse-route': `int warehouseRoute(vector<vector<int>> floor) {
    int rows = static_cast<int>(floor.size()), cols = static_cast<int>(floor[0].size());
    if (floor[0][0] != 0 || floor[rows - 1][cols - 1] != 0) return -1;
    const int steps[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    queue<array<int, 3>> pending;
    pending.push({0, 0, 0});
    floor[0][0] = 1;
    while (!pending.empty()) {
        auto [row, col, distance] = pending.front();
        pending.pop();
        if (row == rows - 1 && col == cols - 1) return distance;
        for (const auto& step : steps) {
            int y = row + step[0], x = col + step[1];
            if (y < 0 || y >= rows || x < 0 || x >= cols || floor[y][x] != 0) continue;
            pending.push({y, x, distance + 1});
            floor[y][x] = 1;
        }
    }
    return -1;
}`,
  'reroute-chain': `ListNode* rerouteChain(ListNode* head) {
    ListNode* previous = nullptr;
    while (head) {
        ListNode* next = head->next;
        head->next = previous;
        previous = head;
        head = next;
    }
    return previous;
}`,
  'branch-coverage': `int branchCoverage(TreeNode* root) {
    if (!root) return 0;
    if (!root->left) return root->stock + branchCoverage(root->right);
    if (!root->right) return root->stock + branchCoverage(root->left);
    return root->stock + max(branchCoverage(root->left), branchCoverage(root->right));
}`,
  'cpp-virtual-shipment': `class Shipment {
public:
    virtual ~Shipment() = default;
    virtual int quote(int units) const { return 150 * units; }
};

class FragileShipment : public Shipment {
public:
    int quote(int units) const override { return Shipment::quote(units) + 300; }
};

int shipmentQuote(bool fragile, int units) {
    Shipment standard;
    FragileShipment special;
    const Shipment& selected = fragile ? special : standard;
    return selected.quote(units);
}`,
  'cpp-label-overloads': `string buildLabel(string prefix) {
    return prefix + "-HOLD";
}

string buildLabel(string prefix, int number) {
    return prefix + "-" + to_string(number);
}

string binLabel(string prefix, int number, bool useNumber) {
    return useNumber ? buildLabel(prefix, number) : buildLabel(prefix);
}`,
  'cpp-abstract-discount': `class Discount {
public:
    virtual ~Discount() = default;
    virtual int total(int subtotal) const = 0;
};

class RegularDiscount : public Discount {
public:
    int total(int subtotal) const override { return subtotal; }
};

class MemberDiscount : public Discount {
public:
    int total(int subtotal) const override { return subtotal - subtotal / 10; }
};

int discountTotal(bool member, int subtotal) {
    RegularDiscount regular;
    MemberDiscount reduced;
    const Discount& selected = member ? static_cast<const Discount&>(reduced) : regular;
    return selected.total(subtotal);
}`,
}
