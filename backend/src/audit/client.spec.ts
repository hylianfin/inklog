import { networkOf } from './client.js';

describe('networkOf', () => {
  it('keeps the network, and drops the rest of the address', () => {
    expect(networkOf('84.12.7.201')).toBe('84.12.7.0/24');
    expect(networkOf('::ffff:84.12.7.201')).toBe('84.12.7.0/24');
    expect(networkOf('2001:db8:85a3:8d3:1319:8a2e:370:7348')).toBe(
      '2001:db8:85a3::/48',
    );
    expect(networkOf('2001:db8::1')).toBe('2001:db8:0::/48');
    expect(networkOf('::1')).toBe('0:0:0::/48');
  });

  it("has nothing to say about what isn't an address", () => {
    expect(networkOf(undefined)).toBeNull();
    expect(networkOf('nonsense')).toBeNull();
  });
});
