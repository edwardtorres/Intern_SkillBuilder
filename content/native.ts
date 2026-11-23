import type { CodingLanguage, CodingProblem, NativeLanguage } from './types.ts'

const types = {
  bool: ['boolean', 'bool'], int: ['int', 'int'], text: ['String', 'string'],
  ints: ['int[]', 'vector<int>'], strings: ['String[]', 'vector<string>'],
  matrix: ['int[][]', 'vector<vector<int>>'], events: ['String[]', 'vector<optional<string>>'],
  catalog: ['Object[]', 'vector<CatalogEntry>'],
  chain: ['ListNode', 'ListNode*'], tree: ['TreeNode', 'TreeNode*'],
} as const
export type NativeType = keyof typeof types
export interface NativeSignature {
  returns: NativeType
  args: [name: string, type: NativeType][]
}

export const nativeSignatures: Record<string, NativeSignature> = {
  'mirror-sku': { returns: 'bool', args: [['sku', 'text']] },
  'matching-vouchers': { returns: 'ints', args: [['discounts', 'ints'], ['target', 'int']] },
  'sealed-crates': { returns: 'bool', args: [['manifest', 'text']] },
  'order-dedupe': { returns: 'strings', args: [['orders', 'strings']] },
  'shelf-lookup': { returns: 'int', args: [['skus', 'ints'], ['target', 'int']] },
  'closest-stores': { returns: 'ints', args: [['stores', 'matrix']] },
  'restock-queue': { returns: 'strings', args: [['events', 'events']] },
  'compatible-count': { returns: 'int', args: [['catalog', 'catalog']] },
  'busiest-window': { returns: 'int', args: [['counts', 'ints'], ['width', 'int']] },
  'warehouse-route': { returns: 'int', args: [['floor', 'matrix']] },
  'reroute-chain': { returns: 'chain', args: [['head', 'chain']] },
  'branch-coverage': { returns: 'int', args: [['root', 'tree']] },
  'merge-part-bins': { returns: 'ints', args: [['left', 'ints'], ['right', 'ints']] },
  'first-single-sku': { returns: 'text', args: [['arrivals', 'strings']] },
  'undo-picks': { returns: 'strings', args: [['events', 'strings']] },
  'rotate-pickups': { returns: 'strings', args: [['orders', 'strings'], ['steps', 'int']] },
  'shelf-insertion': { returns: 'int', args: [['skus', 'ints'], ['target', 'int']] },
  'transfer-midpoint': { returns: 'text', args: [['head', 'chain']] },
  'branch-level-stock': { returns: 'ints', args: [['root', 'tree']] },
  'longest-quiet-shift': { returns: 'int', args: [['loads', 'ints'], ['budget', 'int']] },
  'java-private-stock': { returns: 'int', args: [['initial', 'int'], ['change', 'int']] },
  'java-price-overloads': { returns: 'int', args: [['unitPrice', 'int'], ['qty', 'int'], ['fee', 'int']] },
  'java-delivery-policy': { returns: 'int', args: [['express', 'bool'], ['distance', 'int']] },
  'cpp-virtual-shipment': { returns: 'int', args: [['fragile', 'bool'], ['units', 'int']] },
  'cpp-label-overloads': { returns: 'text', args: [['prefix', 'text'], ['number', 'int'], ['useNumber', 'bool']] },
  'cpp-abstract-discount': { returns: 'int', args: [['member', 'bool'], ['subtotal', 'int']] },
}

export const nativeLanguageNames = { java: 'Java', cpp: 'C++' }

export function isNativeLanguage(value: unknown): value is NativeLanguage {
  return value === 'java' || value === 'cpp'
}

export function nativeType(type: NativeType, language: NativeLanguage): string {
  return types[type][language === 'java' ? 0 : 1]
}

export function nativeSignature(id: string, entry: string, language: NativeLanguage): string {
  const { returns, args } = nativeSignatures[id]
  const params = args.map(([name, type]) => nativeType(type, language) + ' ' + name).join(', ')
  return nativeType(returns, language) + ' ' + entry + '(' + params + ')'
}

const starterNotes: Record<string, Record<NativeLanguage, string>> = {
  'restock-queue': { java: 'A null event completes the oldest request.', cpp: 'An event without a value (nullopt) completes the oldest request.' },
  'compatible-count': { java: 'Each entry is a String or an Object[].', cpp: 'CatalogEntry has isPart, sku, and children fields.' },
  'reroute-chain': { java: 'ListNode has String sku and ListNode next fields.', cpp: 'ListNode has string sku and ListNode* next fields.' },
  'branch-coverage': { java: 'TreeNode has int stock and TreeNode left and right fields.', cpp: 'TreeNode has int stock and TreeNode* left and right fields.' },
  'transfer-midpoint': { java: 'ListNode has String sku and ListNode next fields.', cpp: 'ListNode has string sku and ListNode* next fields.' },
  'branch-level-stock': { java: 'TreeNode has int stock and TreeNode left and right fields.', cpp: 'TreeNode has int stock and TreeNode* left and right fields.' },
}

export function nativeTemplate(id: string, entry: string, language: NativeLanguage, instructions = '') {
  const signature = nativeSignature(id, entry, language)
  const notes = [starterNotes[id]?.[language], instructions].filter(Boolean).map((line) => '// ' + line + '\n').join('')
  const placeholder = language === 'java' ? 'throw new UnsupportedOperationException("Implement this method");' : 'return {};'
  return { signature, starter: notes + signature + ' {\n    ' + placeholder + '\n}\n' }
}

export function starterFor(problem: CodingProblem, language: CodingLanguage): string {
  return isNativeLanguage(language) ? problem.native?.[language]?.starter ?? '' : problem.starter[language]
}

export function signatureFor(problem: CodingProblem, language: CodingLanguage): string {
  return isNativeLanguage(language) ? problem.native?.[language]?.signature ?? '' : problem.signature[language]
}
