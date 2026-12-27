import { expect, it } from 'vitest';
import { iyelikli, saatte } from '../../src/ek';

it('sayının eki okunuşuna uyar', () => {
  expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 20, 30, 40].map(iyelikli)).toEqual([
    '1’i', '2’si', '3’ü', '4’ü', '5’i', '6’sı', '7’si', '8’i', '9’u', '10’u', '11’i', '20’si', '30’u', '40’ı',
  ]);
});

it('saatin eki son okunan sayıya uyar; tam saatte saatin kendisine', () => {
  expect(['19:12', '19:00', '08:05', '23:59', '10:30', '16:40', '00:00', '13:50'].map(saatte)).toEqual([
    '19:12’de', '19:00’da', '08:05’te', '23:59’da', '10:30’da', '16:40’ta', '00:00’da', '13:50’de',
  ]);
});
