import { describe, expect, it } from 'vitest';
import { createInputGate } from './inputGate';

describe('input gate for pour animations', () => {
  it('rejects every tap while a pour plays and accepts the first one after it', () => {
    const gate = createInputGate();
    expect(gate.isOpen(0)).toBe(true);
    gate.holdFor(1000, 640);
    [1000, 1001, 1300, 1639].forEach(now => expect(gate.isOpen(now)).toBe(false));
    expect(gate.isOpen(1640)).toBe(true);
  });

  it('never shortens a longer hold', () => {
    const gate = createInputGate();
    gate.holdFor(0, 640);
    gate.holdFor(100, 100);
    expect(gate.isOpen(500)).toBe(false);
  });

  it('opens at once when the pour is cleared by undo or restart', () => {
    const gate = createInputGate();
    gate.holdFor(0, 640);
    gate.release();
    expect(gate.isOpen(1)).toBe(true);
  });
});
