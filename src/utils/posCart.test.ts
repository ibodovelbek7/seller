import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  cartTotals,
  lineAmount,
  nextQuantity,
  previousQuantity,
  quantityError,
  SellableProduct,
  setCartQuantity,
} from './posCart';

const piece: SellableProduct = {
  id: '1', name: 'Non', price: 4000, unit: 'piece', step: 1, min: 1, stock: 5, inStock: true,
};
const meat: SellableProduct = {
  id: '2', name: 'Go‘sht', price: 12000, unit: 'kg', step: 0.1, min: 0.5, stock: 3, inStock: true,
};

describe('posCart', () => {
  it('takes five of five in stock and refuses the sixth', () => {
    const five = setCartQuantity([], piece, 5);
    assert.equal(five.error, null);
    assert.equal(five.cart[0].qty, 5);
    const six = setCartQuantity(five.cart, piece, nextQuantity(5, piece));
    assert.match(six.error || '', /faqat 5 dona/);
    assert.equal(six.cart, five.cart);
  });

  it('counts 0.5 kg of 12 000 as 6 000', () => {
    const { cart, error } = setCartQuantity([], meat, 0.5);
    assert.equal(error, null);
    assert.equal(lineAmount(12000, 0.5), 6000);
    assert.deepEqual(cartTotals(cart), { subtotal: 6000, discount: 0, total: 6000 });
  });

  it('follows the step and the minimum without float noise', () => {
    assert.equal(nextQuantity(undefined, meat), 0.5);
    let qty = 0.5;
    for (let i = 0; i < 7; i += 1) qty = nextQuantity(qty, meat);
    assert.equal(qty, 1.2);
    assert.equal(quantityError(meat, qty), null);
    assert.equal(previousQuantity(0.5, meat), 0);
    assert.match(quantityError(meat, 0.4) || '', /eng kami 0.5 kg/);
    assert.match(quantityError(meat, 0.55) || '', /qadami 0.1 kg/);
    assert.match(quantityError(piece, 1.5) || '', /butun son/);
  });

  it('sells a product without stock tracking, but not one switched off or sold out', () => {
    assert.equal(quantityError({ ...piece, stock: null }, 500), null);
    assert.match(quantityError({ ...piece, stock: null, inStock: false }, 1) || '', /sotuvda emas/);
    assert.match(quantityError({ ...piece, stock: 0 }, 1) || '', /tugagan/);
  });
});
