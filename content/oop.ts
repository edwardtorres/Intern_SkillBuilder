import { nativeTemplate } from './native.ts'
import type { CodingProblem, NativeLanguage, TestCase } from './types.ts'

function exercise(
  id: string, title: string, language: NativeLanguage, entry: string, pattern: string,
  prompt: string, visible: TestCase[], constraints: string[], hints: CodingProblem['hints'],
): CodingProblem {
  const implementation = nativeTemplate(id, entry, language, 'Add the requested types and implement this entry point.')
  return {
    id, title, type: 'code', track: 'oop', difficulty: 'Easy', entry, pattern, prompt, visible, constraints, hints,
    nativeOnly: language, native: { [language]: implementation },
    starter: { javascript: '', python: '' }, signature: { javascript: '', python: '' },
  }
}

export const oopProblems = [
  exercise('java-private-stock', 'Encapsulate a Stock Count', 'java', 'adjustStock', 'Java · Access modifiers',
    'Write a static nested **Stock** class with a private integer **quantity**. Its constructor clamps a negative opening quantity to zero. The public **void adjust(int change)** method applies a change and clamps the result to zero. The public **int getQuantity()** method returns the current quantity. In **adjustStock**, create a Stock, apply one change, and return its quantity.',
    [{ args: [7, -2], expected: 5 }, { args: [3, -8], expected: 0 }],
    ['Use the exact class, field, and method names.', 'Inputs are integers from -10,000 to 10,000.'],
    ['Where should the rule against negative stock live?', 'Keep the field private and use the constructor and adjust method for writes.', 'Use the greater of zero and the new quantity after each write.']),
  exercise('java-price-overloads', 'Overload a Quote', 'java', 'priceQuote', 'Java · Overloading',
    'Implement two **quote** methods with integer parameters. **quote(unitPrice, qty)** returns the base price. **quote(unitPrice, qty, fee)** adds the fee to the base price. In **priceQuote**, call the three-argument overload for a positive fee and the two-argument overload otherwise.',
    [{ args: [12, 3, 5], expected: 41 }, { args: [12, 3, 0], expected: 36 }],
    ['Amounts are whole cents. A fee of zero or less is ignored.', 'Both overloads return int.'],
    ['How can the compiler distinguish the two methods?', 'Have the longer overload call the shorter one.', 'Let priceQuote select the overload before calculating the total.']),
  exercise('java-delivery-policy', 'Implement a Delivery Interface', 'java', 'deliveryQuote', 'Java · Interfaces',
    'Define a nested interface **Delivery** with **int quote(int distance)**. Implement it in **Standard** and **Express** classes. Standard charges 200 plus 20 per mile. Express charges 500 plus 40 per mile. In **deliveryQuote**, choose an implementation based on the express flag and call it through a Delivery variable.',
    [{ args: [false, 5], expected: 300 }, { args: [true, 5], expected: 700 }],
    ['Distance is a nonnegative integer. Return cents.', 'Use the exact type and method names.'],
    ['Which operation do both deliveries share?', 'Give that operation a signature in the interface.', 'Assign the selected implementation to a Delivery variable before calling quote.']),
  exercise('cpp-virtual-shipment', 'Dispatch a Shipment Quote', 'cpp', 'shipmentQuote', 'C++ · Virtual functions',
    'Define a **Shipment** class with public virtual **int quote(int units) const** returning 150 per unit. Derive **FragileShipment**, which overrides the quote and adds a 300-cent fee. In **shipmentQuote**, select an object based on the fragile flag and call quote through a Shipment reference or pointer.',
    [{ args: [false, 4], expected: 600 }, { args: [true, 4], expected: 900 }],
    ['Units is a nonnegative integer. Return cents.', 'Use the exact type and method names.'],
    ['What enables a call through a base reference to use the derived implementation?', 'Declare the base method virtual and mark the derived method override.', 'Use the base quote to calculate the per-unit price inside the override.']),
  exercise('cpp-label-overloads', 'Overload a Bin Label', 'cpp', 'binLabel', 'C++ · Overloading',
    'Write **buildLabel(string prefix)** returning prefix followed by **-HOLD**. Overload it as **buildLabel(string prefix, int number)** to return prefix, a hyphen, and the decimal bin number. In **binLabel**, choose the overload using the useNumber flag.',
    [{ args: ['RACK', 12, true], expected: 'RACK-12' }, { args: ['RACK', 12, false], expected: 'RACK-HOLD' }],
    ['Numbers are nonnegative. Both overloads return string.'],
    ['Which arguments distinguish the two labels?', 'Overload the function by parameter count.', 'Use to_string to convert the numeric bin before concatenation.']),
  exercise('cpp-abstract-discount', 'Apply an Abstract Discount', 'cpp', 'discountTotal', 'C++ · Abstract classes',
    'Define an abstract class **Discount** with public pure virtual **int total(int subtotal) const**. Implement **RegularDiscount**, returning the subtotal, and **MemberDiscount**, subtracting 10% rounded down to whole cents. In **discountTotal**, select the implementation using the member flag and call total via the base type.',
    [{ args: [false, 199], expected: 199 }, { args: [true, 199], expected: 180 }],
    ['Subtotal is from zero to 10,000 cents.', 'Round the discount down before subtracting it from the subtotal.'],
    ['How do you require derived classes to implement total?', 'A pure virtual method makes Discount abstract.', 'For a nonnegative integer, dividing by 10 gives the discount rounded down.']),
]
