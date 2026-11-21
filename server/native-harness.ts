import { isDeepStrictEqual } from 'node:util'
import { nativeSignatures, nativeType } from '../content/native.ts'
import type { NativeType } from '../content/native.ts'
import type { CodingProblem, Json, NativeLanguage, RunResult, TestCase } from '../content/types.ts'

export type NativeCase = TestCase & { hidden?: boolean }

function literal(value: Json, type: NativeType, language: NativeLanguage): string {
  const java = language === 'java'
  if (value === null) return java ? 'null' : type === 'events' ? 'nullopt' : 'nullptr'
  if (Array.isArray(value)) {
    const members = value.map((item) => {
      if (type === 'catalog') {
        const entry = Array.isArray(item) ? literal(item, 'catalog', language) : JSON.stringify(item)
        if (java) return entry
        return Array.isArray(item) ? 'CatalogEntry(' + entry + ')' : 'CatalogEntry(string(' + entry + '))'
      }
      if (type === 'matrix') return literal(item, 'ints', language)
      if (type === 'events' && !java && item !== null) return 'string(' + JSON.stringify(item) + ')'
      return literal(item, type, language)
    })
    return (java ? 'new ' : '') + nativeType(type, language) + '{' + members.join(', ') + '}'
  }
  if (typeof value === 'object') {
    if (type === 'chain') return 'new ListNode(' + JSON.stringify(value.sku) + ', ' + literal(value.next, 'chain', language) + ')'
    return 'new TreeNode(' + [value.stock, literal(value.left, 'tree', language), literal(value.right, 'tree', language)].join(', ') + ')'
  }
  return JSON.stringify(value)
}

const javaSupport = String.raw`
import java.util.*;
class ListNode {
    String sku;
    ListNode next;
    ListNode(String sku, ListNode next) { this.sku = sku; this.next = next; }
}
class TreeNode {
    int stock;
    TreeNode left, right;
    TreeNode(int stock, TreeNode left, TreeNode right) {
        this.stock = stock; this.left = left; this.right = right;
    }
}
`

const javaOutput = String.raw`
    static String json(String value) {
        if (value == null) return "null";
        StringBuilder out = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            if (c == '\\' || c == '"') out.append('\\').append(c);
            else if (c < 32) out.append(String.format("\\u%04x", (int)c));
            else out.append(c);
        }
        return out.append('"').toString();
    }
    static String json(int value) { return Integer.toString(value); }
    static String json(boolean value) { return Boolean.toString(value); }
    static String json(int[] values) {
        if (values == null) return "null";
        StringJoiner out = new StringJoiner(",", "[", "]");
        for (int value : values) out.add(json(value));
        return out.toString();
    }
    static String json(String[] values) {
        if (values == null) return "null";
        StringJoiner out = new StringJoiner(",", "[", "]");
        for (String value : values) out.add(json(value));
        return out.toString();
    }
    static String json(ListNode node) {
        StringBuilder out = new StringBuilder();
        Set<ListNode> seen = Collections.newSetFromMap(new IdentityHashMap<>());
        while (node != null) {
            if (!seen.add(node) || seen.size() > 500) throw new IllegalArgumentException("Invalid transfer chain");
            out.append("{\"sku\":").append(json(node.sku)).append(",\"next\":");
            node = node.next;
        }
        out.append("null");
        for (int i = 0; i < seen.size(); i++) out.append('}');
        return out.toString();
    }
`

const cppSupport = String.raw`
#include <algorithm>
#include <array>
#include <cctype>
#include <chrono>
#include <cstdio>
#include <deque>
#include <iostream>
#include <memory>
#include <numeric>
#include <optional>
#include <queue>
#include <set>
#include <stack>
#include <stdexcept>
#include <string>
#include <type_traits>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <vector>
using namespace std;

struct CatalogEntry {
    bool isPart;
    string sku;
    vector<CatalogEntry> children;
    explicit CatalogEntry(string sku) : isPart(true), sku(move(sku)) {}
    explicit CatalogEntry(vector<CatalogEntry> children) : isPart(false), children(move(children)) {}
};
struct ListNode {
    string sku;
    ListNode* next;
    ListNode(string sku, ListNode* next = nullptr) : sku(move(sku)), next(next) {}
};
struct TreeNode {
    int stock;
    TreeNode *left, *right;
    TreeNode(int stock, TreeNode* left = nullptr, TreeNode* right = nullptr)
        : stock(stock), left(left), right(right) {}
};
`

const cppOutput = String.raw`
namespace intern_prep {
string json(const string& value) {
    string out = "\"";
    for (unsigned char c : value) {
        if (c == '\\' || c == '"') { out += '\\'; out += c; }
        else if (c < 32) {
            char buffer[7];
            snprintf(buffer, sizeof(buffer), "\\u%04x", static_cast<unsigned>(c));
            out += buffer;
        } else out += c;
    }
    return out + '"';
}
string json(int value) { return to_string(value); }
string json(bool value) { return value ? "true" : "false"; }
template <typename T>
string json(const vector<T>& values) {
    string out = "[";
    for (const auto& value : values) {
        if (out.size() > 1) out += ',';
        out += json(value);
    }
    return out + ']';
}
string json(ListNode* node) {
    string out;
    unordered_set<ListNode*> seen;
    while (node) {
        if (!seen.insert(node).second || seen.size() > 500) throw invalid_argument("Invalid transfer chain");
        out += "{\"sku\":" + json(node->sku) + ",\"next\":";
        node = node->next;
    }
    return out + "null" + string(seen.size(), '}');
}
}
`

const javaExerciseChecks: Record<string, string> = {
  'java-private-stock': `
        Class<?> stock = Solution.Stock.class;
        if (!java.lang.reflect.Modifier.isPrivate(stock.getDeclaredField("quantity").getModifiers())
            || !java.lang.reflect.Modifier.isStatic(stock.getModifiers())
            || stock.getDeclaredField("quantity").getType() != int.class
            || stock.getMethod("adjust", int.class).getReturnType() != void.class
            || stock.getMethod("getQuantity").getReturnType() != int.class) {
            throw new IllegalStateException("Stock needs a private quantity and public adjust/getQuantity methods.");
        }
        Solution.Stock stockProbe = new Solution.Stock(1);
        stockProbe.adjust(-5);
        stockProbe.adjust(2);
        if (stockProbe.getQuantity() != 2) throw new IllegalStateException("Check repeated adjustments.");
`,
  'java-price-overloads': `
        if (solution.quote(4, 3) != 12 || solution.quote(4, 3, 5) != 17)
            throw new IllegalStateException("Check each quote overload on its own.");
`,
  'java-delivery-policy': `
        if (!Solution.Delivery.class.isInterface()
            || !Solution.Delivery.class.isAssignableFrom(Solution.Standard.class)
            || !Solution.Delivery.class.isAssignableFrom(Solution.Express.class)
            || Solution.Delivery.class.getMethod("quote", int.class).getReturnType() != int.class) {
            throw new IllegalStateException("Both classes need to implement Delivery.quote.");
        }
`,
}

const cppExerciseChecks: Record<string, string> = {
  'cpp-virtual-shipment': `
    static_assert(is_base_of<Shipment, FragileShipment>::value, "FragileShipment must inherit Shipment");
    FragileShipment probe;
    const Shipment& base = probe;
    if (base.quote(2) != 600) { cerr << "Check virtual dispatch through Shipment." << endl; return 1; }
`,
  'cpp-label-overloads': `
    auto prefixOnly = static_cast<string (*)(string)>(&buildLabel);
    auto numbered = static_cast<string (*)(string, int)>(&buildLabel);
    if (prefixOnly("BIN") != "BIN-HOLD" || numbered("BIN", 0) != "BIN-0") {
        cerr << "Check each buildLabel overload on its own." << endl;
        return 1;
    }
`,
  'cpp-abstract-discount': `
    static_assert(is_abstract<Discount>::value, "Discount must be abstract");
    static_assert(is_base_of<Discount, RegularDiscount>::value && is_base_of<Discount, MemberDiscount>::value,
        "Both discount types must inherit Discount");
    RegularDiscount regular;
    MemberDiscount member;
    if (static_cast<const Discount&>(regular).total(55) != 55 || static_cast<const Discount&>(member).total(55) != 50) {
        cerr << "Check each discount through the base type." << endl;
        return 1;
    }
`,
}

export function buildNativeHarness(problem: CodingProblem, language: NativeLanguage, code: string, cases: NativeCase[], marker: string): string {
  const { args, returns } = nativeSignatures[problem.id]
  const java = language === 'java'
  const resultType = nativeType(returns, language)
  const checks = cases.map((test, index) => {
    const argumentsText = args.map(([, type], position) => literal(test.args[position], type, language)).join(', ')
    const call = (java ? 'solution.' : '') + problem.entry + '(' + argumentsText + ')'
    const prefix = JSON.stringify('\n' + marker + ':' + index + ':')
    return java ? `
        {
            long start = System.nanoTime();
            ${resultType} actual = ${call};
            long micros = (System.nanoTime() - start) / 1000;
            System.out.println(${prefix} + micros + ":" + json(actual));
        }
` : `
    {
        auto start = chrono::steady_clock::now();
        ${resultType} actual = ${call};
        auto micros = chrono::duration_cast<chrono::microseconds>(chrono::steady_clock::now() - start).count();
        cout << ${prefix} << micros << ":" << intern_prep::json(actual) << endl;
    }
`
  }).join('')
  return java ? `${javaSupport}
class Solution {
${code}
}
public class Main {
${javaOutput}
    public static void main(String[] args) throws Exception {
        Solution solution = new Solution();
${javaExerciseChecks[problem.id] ?? ''}
${checks}
    }
}
` : `${cppSupport}
${code}
${cppOutput}
int main() {
${cppExerciseChecks[problem.id] ?? ''}
${checks}
}
`
}

export function gradeNativeOutput(stdout: string, cases: NativeCase[], marker: string): RunResult {
  const actual = new Map<number, { runtime: number; value: unknown }>()
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.startsWith(marker + ':')) continue
    const result = line.slice(marker.length + 1).match(/^(\d+):(\d+):(.*)$/)
    if (!result) continue
    try { actual.set(Number(result[1]), { runtime: Number(result[2]) / 1000, value: JSON.parse(result[3]) }) } catch { /* Missing or invalid result. */ }
  }
  return { cases: cases.map(({ args, expected, hidden }, i) => {
    const entry = actual.get(i)
    return {
      passed: !!entry && isDeepStrictEqual(entry.value, expected), hidden, runtime: entry?.runtime ?? 0,
      ...(hidden ? {} : { input: args, expected, actual: entry?.value }),
      error: entry ? undefined : 'The program did not return a result for this case.',
    }
  }) }
}
