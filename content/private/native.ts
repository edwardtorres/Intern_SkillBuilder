import type { TestCase } from '../types.ts'
import { codingGrading } from './coding.ts'
import { cppReferences } from './cpp.ts'
import { javaReferences } from './java.ts'

export const nativeReferences = { java: javaReferences, cpp: cppReferences }

const oopHidden: Record<string, TestCase[]> = {
  'java-private-stock': [{ args: [-10, 4], expected: 4 }, { args: [0, 0], expected: 0 }],
  'java-price-overloads': [{ args: [9, 2, -3], expected: 18 }, { args: [5, 0, 7], expected: 7 }],
  'java-delivery-policy': [{ args: [false, 0], expected: 200 }, { args: [true, 13], expected: 1020 }],
  'cpp-virtual-shipment': [{ args: [true, 0], expected: 300 }, { args: [false, 13], expected: 1950 }],
  'cpp-label-overloads': [{ args: ['', 0, true], expected: '-0' }, { args: ['B-1', 100, false], expected: 'B-1-HOLD' }],
  'cpp-abstract-discount': [{ args: [true, 9], expected: 9 }, { args: [true, 1000], expected: 900 }],
}

export function nativeHidden(id: string): TestCase[] {
  return codingGrading[id]?.hidden ?? oopHidden[id] ?? []
}
